import { env } from "cloudflare:test";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { BRANDING_DEFAULTS, type BrandingInfo } from "../src/shared/branding";
import { signBrandingAsset } from "../src/worker/branding";
import { hashPassword } from "../src/worker/util";
import {
  ADMIN_PASSWORD,
  Api,
  assert,
  login,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * 44: D-103 (release 0.33.1) — regra do titular:
 *
 *   "Se for acessado o link SEM complemento ele vai para a plataforma Facil e
 *    faz login com as credenciais normalmente e acessa o sistema dele; e se
 *    acessar COM o complemento, teria a identidade visual já na página de login."
 *
 * Link genérico (`/`, `/login`) = produto Facil sempre; link personalizado
 * (`/acesso/<slug>`) = marca do cliente na tela de login, carregada pelo
 * endpoint allowlist `/api/branding/public` com URLs de mídia assinadas de
 * TTL curto. Prova com tenants semeados com marca customizada:
 *  (a) `setup-status` anônimo devolve só defaults do produto (sem marca de tenant);
 *  (b) `/api/branding/public`: ativa → allowlist com URLs assinadas (~30 min),
 *      `Cache-Control: no-store`; inexistente/inativa/inválida → 404 uniforme;
 *  (c) `/branding-asset`: anônimo sem assinatura 401; assinatura adulterada/
 *      expirada/trocada 401; sessão de outro tenant 404; sessão do mesmo
 *      tenant (cookie ou Bearer) 200; assinatura curta válida sem auth 200;
 *      cache `private, max-age=31536000, immutable`;
 *  (d) `/api/auth/me` continua com a marca do tenant autenticado (TTL ~30 dias);
 *  (e) isolamento: pública/assinada de B nunca contém dados de A (e vice-versa).
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const OTHER_COMPANY_ID = "cmp_anon_b";
const OTHER_SLUG = "anon-b";
const OTHER_ROLE_ID = "role_anon_b";
const OTHER_USER_ID = "user_anon_b";
const OTHER_EMAIL = "admin-anon-b@facil.test";
const INACTIVE_COMPANY_ID = "cmp_anon_off";
const INACTIVE_SLUG = "anon-off";
const TS = "2026-01-01T00:00:00.000Z";
/** Mesmo valor dummy injetado em `vitest.config.ts`. */
const TEST_SECRET = "test-branding-asset-url-secret-0.33.1";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

interface PublicBranding {
  slug: string;
  displayName: string;
  primaryColor: string;
  logoLight: string;
  logoDark: string;
  loginBackground: string;
  homeCover: string;
  homeCoverMobile: string;
}

interface MeResponse {
  app: { branding: BrandingInfo; companyName: string | null };
}

function formWith(bytes: Uint8Array, filename: string, mime: string): FormData {
  const form = new FormData();
  form.append("file", new File([bytes], filename, { type: mime }));
  return form;
}

async function uploadSlot(api: Api, slot: string, bytes: Uint8Array, filename: string, mime: string) {
  return api.postRaw<{ key?: string; url?: string | null; error?: { code: string } }>(
    `/api/settings/branding/${slot}`,
    formWith(bytes, filename, mime),
  );
}

function expOf(url: string): number {
  return Number(/[?&]exp=(\d+)/.exec(url)?.[1] ?? 0);
}

function withoutQuery(url: string): string {
  return url.split("?")[0] ?? url;
}

async function cleanupR2(): Promise<void> {
  const prefixes = [`t/${DEFAULT_COMPANY_ID}/branding/`, `t/${OTHER_COMPANY_ID}/branding/`];
  for (const prefix of prefixes) {
    const listed = await env.ATTACHMENTS.list({ prefix });
    for (const object of listed.objects) await env.ATTACHMENTS.delete(object.key);
  }
}

async function cleanupTenants(): Promise<void> {
  const ids = [OTHER_COMPANY_ID, INACTIVE_COMPANY_ID];
  await env.DB.batch([
    env.DB.prepare("DELETE FROM audit_log WHERE company_id IN (?, ?)").bind(...ids),
    env.DB.prepare(
      "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id IN (?, ?))",
    ).bind(...ids),
    env.DB.prepare("DELETE FROM settings WHERE company_id IN (?, ?)").bind(...ids),
    env.DB.prepare("DELETE FROM users WHERE company_id IN (?, ?)").bind(...ids),
    env.DB.prepare(
      "DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id IN (?, ?))",
    ).bind(...ids),
    env.DB.prepare("DELETE FROM roles WHERE company_id IN (?, ?)").bind(...ids),
    env.DB.prepare("DELETE FROM companies WHERE id IN (?, ?)").bind(...ids),
  ]);
}

async function resetDefaultBranding(): Promise<void> {
  await env.DB.prepare(
    `UPDATE settings SET value = '', updated_by = NULL
      WHERE company_id = ? AND key LIKE 'brand.%'`,
  )
    .bind(DEFAULT_COMPANY_ID)
    .run();
}

async function seedOtherTenant(): Promise<Actor> {
  const hashed = await hashPassword(ADMIN_PASSWORD);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, ?, 'Empresa Anon B', 'Empresa Anon B', 'active', 'standard', ?, ?)`,
    ).bind(OTHER_COMPANY_ID, OTHER_SLUG, TS, TS),
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, ?, 'Empresa Inativa', 'Empresa Inativa', 'suspended', 'standard', ?, ?)`,
    ).bind(INACTIVE_COMPANY_ID, INACTIVE_SLUG, TS, TS),
    env.DB.prepare(
      `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       SELECT ?, ?, name, 'admin_b', 'Administrador B', 0, 1, ?, ? FROM roles WHERE id = 'role_admin'`,
    ).bind(OTHER_ROLE_ID, OTHER_COMPANY_ID, TS, TS),
    env.DB.prepare(
      `INSERT INTO role_permissions (role_id, permission_code)
       SELECT ?, permission_code FROM role_permissions WHERE role_id = 'role_admin'`,
    ).bind(OTHER_ROLE_ID),
    env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
          is_active, must_change_password, created_at, updated_at)
       VALUES (?, ?, 'Administrador B', ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    ).bind(
      OTHER_USER_ID,
      OTHER_COMPANY_ID,
      OTHER_EMAIL,
      hashed.hash,
      hashed.salt,
      hashed.iterations,
      OTHER_ROLE_ID,
      TS,
      TS,
    ),
    env.DB.prepare(
      `INSERT INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'company.name', 'Empresa Anon B', 'Nome da empresa', ?)`,
    ).bind(OTHER_COMPANY_ID, TS),
  ]);
  return {
    api: await login(OTHER_EMAIL, ADMIN_PASSWORD),
    id: OTHER_USER_ID,
    email: OTHER_EMAIL,
    password: ADMIN_PASSWORD,
    name: "Administrador B",
  };
}

describe("44: D-103 — link genérico só Facil; /acesso/<slug> com a marca do cliente", () => {
  beforeEach(async () => {
    await resetDatabase();
    await cleanupTenants();
    await cleanupR2();
    await resetDefaultBranding();
  });

  afterEach(async () => {
    await cleanupTenants();
    await cleanupR2();
    await resetDefaultBranding();
  });

  afterAll(async () => {
    await cleanupTenants();
    await cleanupR2();
    await resetDefaultBranding();
  });

  it("genérico nunca vaza marca de tenant; link personalizado recebe a marca com URLs assinadas curtas", async () => {
    const adminA = await setupAdmin();
    const adminB = await seedOtherTenant();

    // Tenant A (empresa padrão) com marca totalmente customizada.
    const patchA = await adminA.api.patch("/api/settings", {
      values: { "brand.display_name": "Marca Secreta SA", "brand.primary_color": "#aa3300" },
    });
    assert(patchA.status === 200, `patch A: ${patchA.status}`);
    const logoA = await uploadSlot(adminA.api, "logo-light", PNG_BYTES, "a.png", "image/png");
    assert(logoA.status === 201, `logo A: ${logoA.status} ${JSON.stringify(logoA.body)}`);
    const bgA = await uploadSlot(adminA.api, "login-background", WEBP_BYTES, "bg.webp", "image/webp");
    assert(bgA.status === 201, `bg A: ${bgA.status} ${JSON.stringify(bgA.body)}`);
    const fileLogoA = (logoA.body.key ?? "").split("/").pop() ?? "";
    const fileBgA = (bgA.body.key ?? "").split("/").pop() ?? "";

    // Tenant B também com marca própria.
    const patchB = await adminB.api.patch("/api/settings", {
      values: { "brand.display_name": "Marca B SA", "brand.primary_color": "#112233" },
    });
    assert(patchB.status === 200, `patch B: ${patchB.status}`);
    const logoB = await uploadSlot(adminB.api, "logo-light", PNG_BYTES, "b.png", "image/png");
    assert(logoB.status === 201, `logo B: ${logoB.status}`);
    const fileLogoB = (logoB.body.key ?? "").split("/").pop() ?? "";

    const anon = new Api();

    // (a) setup-status anônimo: SÓ identidade do produto Facil.
    const setup = await anon.get<{
      needsSetup: boolean;
      companyName: string | null;
      theme: string;
      branding: BrandingInfo;
    }>("/api/auth/setup-status");
    expect(setup.status).toBe(200);
    expect(setup.body.needsSetup).toBe(false);
    expect(setup.body.companyName).toBeNull();
    expect(setup.body.theme).toBe("classico");
    expect(setup.body.branding).toEqual({
      displayName: null,
      primaryColor: BRANDING_DEFAULTS.primaryColor,
      logoLight: BRANDING_DEFAULTS.logoLight,
      logoDark: BRANDING_DEFAULTS.logoDark,
      logoMark: BRANDING_DEFAULTS.logoMark,
      logoMarkDark: BRANDING_DEFAULTS.logoMarkDark,
      loginBackground: BRANDING_DEFAULTS.loginBackground,
      homeCover: BRANDING_DEFAULTS.homeCover,
      homeCoverMobile: BRANDING_DEFAULTS.homeCoverMobile,
    });
    const rawSetup = JSON.stringify(setup.body);
    expect(rawSetup).not.toContain("Marca Secreta");
    expect(rawSetup).not.toContain("Empresa Teste");
    expect(rawSetup).not.toContain("Marca B");
    expect(rawSetup).not.toContain("#aa3300");
    expect(rawSetup).not.toContain("#112233");
    expect(rawSetup).not.toContain("/branding-asset/");

    // (b) /api/branding/public (link personalizado): allowlist com URLs
    // assinadas de TTL curto (~30 min) e no-store.
    const publicA = await anon.get<PublicBranding>("/api/branding/public?slug=corpservices");
    expect(publicA.status).toBe(200);
    expect(publicA.headers.get("cache-control")).toContain("no-store");
    expect(Object.keys(publicA.body).sort()).toEqual([
      "displayName",
      "homeCover",
      "homeCoverMobile",
      "loginBackground",
      "logoDark",
      "logoLight",
      "primaryColor",
      "slug",
    ]);
    expect(publicA.body.displayName).toBe("Marca Secreta SA");
    expect(publicA.body.primaryColor).toBe("#aa3300");
    expect(withoutQuery(publicA.body.logoLight)).toBe(
      `/branding-asset/${DEFAULT_COMPANY_ID}/${fileLogoA}`,
    );
    expect(withoutQuery(publicA.body.loginBackground)).toBe(
      `/branding-asset/${DEFAULT_COMPANY_ID}/${fileBgA}`,
    );
    expect(publicA.body.logoLight).toMatch(/\?exp=\d+&sig=[a-f0-9]{64}$/);
    const nowSeconds = Math.floor(Date.now() / 1000);
    const shortTtl = expOf(publicA.body.logoLight) - nowSeconds;
    expect(shortTtl).toBeGreaterThan(1500);
    expect(shortTtl).toBeLessThanOrEqual(1805);
    expect(publicA.body.logoLight).not.toContain("Marca B");

    // B pública: só a marca de B, nunca a de A.
    const publicB = await anon.get<PublicBranding>(`/api/branding/public?slug=${OTHER_SLUG}`);
    expect(publicB.status).toBe(200);
    expect(publicB.body.displayName).toBe("Marca B SA");
    expect(publicB.body.primaryColor).toBe("#112233");
    expect(withoutQuery(publicB.body.logoLight)).toBe(
      `/branding-asset/${OTHER_COMPANY_ID}/${fileLogoB}`,
    );
    expect(JSON.stringify(publicB.body)).not.toContain(DEFAULT_COMPANY_ID);
    expect(JSON.stringify(publicB.body)).not.toContain("Marca Secreta");

    // Inexistente / inativa / inválida / vazia -> 404 uniforme.
    for (const slug of ["nao-existe", INACTIVE_SLUG, "!!", ""]) {
      const res = await anon.get<{ error: { code: string; message: string } }>(
        `/api/branding/public?slug=${encodeURIComponent(slug)}`,
      );
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
      expect(res.body.error.message).toBe("Empresa não encontrada.");
    }
    const noSlug = await anon.get<{ error: { code: string; message: string } }>(
      "/api/branding/public",
    );
    expect(noSlug.status).toBe(404);
    expect(noSlug.body.error.message).toBe("Empresa não encontrada.");

    // (c) Assets: assinatura curta válida carrega sem sessão (link
    // personalizado); sem assinatura/sessão -> 401.
    const assetLogoA = `/branding-asset/${DEFAULT_COMPANY_ID}/${fileLogoA}`;
    expect((await anon.fetchRaw("GET", assetLogoA)).status).toBe(401);
    expect(
      (
        await anon.fetchRaw(
          "GET",
          `/branding-asset/${DEFAULT_COMPANY_ID}/logo-light-0123456789abcdef.png`,
        )
      ).status,
    ).toBe(401);

    const signedA = await anon.fetchRaw("GET", publicA.body.logoLight);
    expect(signedA.status).toBe(200);
    expect(signedA.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(new Uint8Array(await signedA.arrayBuffer())).toEqual(PNG_BYTES);
    const signedBg = await anon.fetchRaw("GET", publicA.body.loginBackground);
    expect(signedBg.status).toBe(200);
    expect(new Uint8Array(await signedBg.arrayBuffer())).toEqual(WEBP_BYTES);

    // Assinatura adulterada -> 401.
    const tampered = publicA.body.logoLight.replace(/sig=([a-f0-9])/, (_m, ch: string) =>
      `sig=${ch === "0" ? "1" : "0"}`,
    );
    expect((await anon.fetchRaw("GET", tampered)).status).toBe(401);

    // Assinatura válida, porém expirada -> 401.
    const pastExp = nowSeconds - 60;
    const pastSig = await signBrandingAsset(TEST_SECRET, DEFAULT_COMPANY_ID, fileLogoA, pastExp);
    expect(
      (await anon.fetchRaw("GET", `${assetLogoA}?exp=${pastExp}&sig=${pastSig}`)).status,
    ).toBe(401);

    // Assinatura de outro arquivo reaproveitada -> 401.
    const validExp = expOf(publicA.body.logoLight);
    const swappedSig = await signBrandingAsset(
      TEST_SECRET,
      DEFAULT_COMPANY_ID,
      "logo-dark-0123456789abcdef.png",
      validExp,
    );
    expect(
      (await anon.fetchRaw("GET", `${assetLogoA}?exp=${validExp}&sig=${swappedSig}`)).status,
    ).toBe(401);

    // Sessão de outro tenant sem assinatura -> 404; sessão do dono -> 200.
    expect((await adminB.api.fetchRaw("GET", assetLogoA)).status).toBe(404);
    const own = await adminA.api.fetchRaw("GET", assetLogoA);
    expect(own.status).toBe(200);
    expect(new Uint8Array(await own.arrayBuffer())).toEqual(PNG_BYTES);

    // Bearer (app) do próprio tenant -> 200; Bearer de B no asset de A -> 404.
    const mobileLogin = await new Api().post<{ token?: string }>("/api/auth/login", {
      email: adminA.email,
      password: adminA.password,
      mobile: true,
    });
    expect(mobileLogin.status).toBe(200);
    const bearerToken = mobileLogin.body.token ?? "";
    assert(bearerToken.length > 0, "login mobile deve devolver token");
    const bearerRes = await new Api().request("GET", assetLogoA, {
      headers: { authorization: `Bearer ${bearerToken}` },
    });
    expect(bearerRes.status).toBe(200);

    const mobileLoginB = await new Api().post<{ token?: string }>("/api/auth/login", {
      email: adminB.email,
      password: adminB.password,
      mobile: true,
    });
    const bearerB = mobileLoginB.body.token ?? "";
    assert(bearerB.length > 0, "login mobile de B deve devolver token");
    const bearerCross = await new Api().request("GET", assetLogoA, {
      headers: { authorization: `Bearer ${bearerB}` },
    });
    expect(bearerCross.status).toBe(404);

    // (d) /me continua com a marca do tenant autenticado, assinada com TTL
    // longo (~30 dias) — é o payload que o app usa nos <Image>.
    const meA = await adminA.api.get<MeResponse>("/api/auth/me");
    expect(meA.body.app.branding.displayName).toBe("Marca Secreta SA");
    expect(meA.body.app.branding.primaryColor).toBe("#aa3300");
    expect(withoutQuery(meA.body.app.branding.logoLight)).toBe(assetLogoA);
    const longTtl = expOf(meA.body.app.branding.logoLight) - nowSeconds;
    expect(longTtl).toBeGreaterThan(29 * 24 * 60 * 60);
    const meB = await adminB.api.get<MeResponse>("/api/auth/me");
    expect(meB.body.app.branding.displayName).toBe("Marca B SA");
    expect(meB.body.app.branding.primaryColor).toBe("#112233");
    expect(JSON.stringify(meB.body)).not.toContain(DEFAULT_COMPANY_ID);
    expect(JSON.stringify(meA.body)).not.toContain(OTHER_COMPANY_ID);
  });

  it("empresa sem personalização: pública devolve defaults do produto e o autenticado mantém o nome do próprio tenant", async () => {
    await setupAdmin();
    const adminA = await login("admin@facil.test", ADMIN_PASSWORD);
    const adminB = await seedOtherTenant();

    const publicB = await new Api().get<PublicBranding>(`/api/branding/public?slug=${OTHER_SLUG}`);
    expect(publicB.status).toBe(200);
    expect(publicB.body.displayName).toBe("Empresa Anon B");
    expect(publicB.body.primaryColor).toBe(BRANDING_DEFAULTS.primaryColor);
    expect(publicB.body.logoLight).toBe(BRANDING_DEFAULTS.logoLight);
    expect(publicB.body.loginBackground).toBe(BRANDING_DEFAULTS.loginBackground);
    expect(JSON.stringify(publicB.body)).not.toContain(DEFAULT_COMPANY_ID);
    expect(JSON.stringify(publicB.body)).not.toContain("Empresa Teste");

    const meB = await adminB.api.get<MeResponse>("/api/auth/me");
    const raw = JSON.stringify(meB.body);
    expect(raw).not.toContain(DEFAULT_COMPANY_ID);
    expect(raw).not.toContain("Empresa Teste");
    expect(meB.body.app.branding.logoLight).toBe(BRANDING_DEFAULTS.logoLight);
    expect(meB.body.app.branding.loginBackground).toBe(BRANDING_DEFAULTS.loginBackground);
    expect(meB.body.app.companyName).toBe("Empresa Anon B");

    const row = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'company.name'",
      [OTHER_COMPANY_ID],
    );
    expect(row?.value).toBe("Empresa Anon B");

    const meA = await adminA.get<MeResponse>("/api/auth/me");
    expect(meA.body.app.branding.logoLight).toBe(BRANDING_DEFAULTS.logoLight);
    expect(meA.body.app.branding.primaryColor).toBe(BRANDING_DEFAULTS.primaryColor);
  });
});
