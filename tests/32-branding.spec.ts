import { env } from "cloudflare:test";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { BRANDING_DEFAULTS, type BrandingInfo } from "../src/shared/branding";
import { hashPassword } from "../src/worker/util";
import {
  ADMIN_PASSWORD,
  Api,
  assert,
  login,
  queryAll,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * 32: Identidade visual por empresa (Fase F4 — release 0.26.0).
 *
 * Prova que:
 *  - sem personalização, settings/me/branding público devolvem exatamente os
 *    padrões estáticos de `/branding/*` (nada muda para quem não configurou);
 *  - upload de cada slot valida o conteúdo pela assinatura binária, grava o
 *    objeto em `t/{company_id}/branding/{slot}-{hash}.{ext}`, atualiza
 *    `settings` da empresa e audita na mesma operação;
 *  - HTML/SVG disfarçados, formato fora da allowlist do slot, tamanho acima do
 *    limite e slot desconhecido são rejeitados sem efeito colateral;
 *  - empresa B não lê, não sobrescreve e não apaga a marca da empresa A (404),
 *    e o branding público por slug devolve somente a apresentação da empresa;
 *  - slug inexistente responde 404 uniforme (anti-enumeração);
 *  - remover a imagem volta ao padrão e apaga o objeto do tenant.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const COMPANY_B_ID = "cmp_brand_b";
const COMPANY_B_SLUG = "brand-b";
const ROLE_B_ID = "role_brand_b";
const USER_B_ID = "user_brand_b";
const USER_B_EMAIL = "admin-brand-b@facil.test";
const BASE_TS = "2026-01-01T00:00:00.000Z";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const JPG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const ICO_BYTES = new Uint8Array([0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x10, 0x10, 0x00, 0x00]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

interface SlotFixture {
  slot: string;
  bytes: Uint8Array;
  ext: string;
  mime: string;
}

const PNG_HEADER_FORMS: SlotFixture[] = [
  { slot: "logo-light", bytes: PNG_BYTES, ext: "png", mime: "image/png" },
  { slot: "logo-dark", bytes: JPG_BYTES, ext: "jpg", mime: "image/jpeg" },
  { slot: "logo-mark", bytes: PNG_BYTES, ext: "png", mime: "image/png" },
  { slot: "logo-mark-dark", bytes: PNG_BYTES, ext: "png", mime: "image/png" },
  { slot: "login-background", bytes: WEBP_BYTES, ext: "webp", mime: "image/webp" },
  { slot: "home-cover", bytes: PNG_BYTES, ext: "png", mime: "image/png" },
];

function formWith(bytes: Uint8Array | string, filename: string, mime: string): FormData {
  const form = new FormData();
  const blobBytes = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  form.append("file", new File([blobBytes], filename, { type: mime }));
  return form;
}

function uploadSlot(
  api: Api,
  slot: string,
  bytes: Uint8Array | string,
  filename = "imagem.png",
  mime = "image/png",
) {
  return api.postRaw<{ ok?: boolean; slot?: string; key?: string; url?: string | null; error?: { code: string; message: string } }>(
    `/api/settings/branding/${slot}`,
    formWith(bytes, filename, mime),
  );
}

/** Restaura as chaves de marca da empresa padrão para o estado "sem personalização". */
async function resetDefaultBranding(): Promise<void> {
  await env.DB.prepare(
    `UPDATE settings SET value = '', updated_by = NULL
      WHERE company_id IN (?, 'cmp_platform') AND key LIKE 'brand.%'`,
  )
    .bind(DEFAULT_COMPANY_ID)
    .run();
}

async function cleanupBrandingObjects(): Promise<void> {
  for (const companyId of [DEFAULT_COMPANY_ID, COMPANY_B_ID]) {
    const listed = await env.ATTACHMENTS.list({ prefix: `t/${companyId}/branding/` });
    for (const object of listed.objects) {
      await env.ATTACHMENTS.delete(object.key);
    }
  }
}

async function cleanupCompanyB(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM audit_log WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM users WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id = ?)").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM roles WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(COMPANY_B_ID),
  ]);
}

async function seedCompanyB(): Promise<Actor> {
  const hashed = await hashPassword(ADMIN_PASSWORD);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, ?, 'Empresa B', 'Empresa B', 'active', 'standard', ?, ?)`,
    ).bind(COMPANY_B_ID, COMPANY_B_SLUG, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       SELECT ?, ?, name, 'admin_b', 'Administrador da Empresa B', 0, 1, ?, ? FROM roles WHERE id = 'role_admin'`,
    ).bind(ROLE_B_ID, COMPANY_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO role_permissions (role_id, permission_code)
       SELECT ?, permission_code FROM role_permissions WHERE role_id = 'role_admin'`,
    ).bind(ROLE_B_ID),
    env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
          is_active, must_change_password, created_at, updated_at)
       VALUES (?, ?, 'Administrador B', ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    ).bind(
      USER_B_ID,
      COMPANY_B_ID,
      USER_B_EMAIL,
      hashed.hash,
      hashed.salt,
      hashed.iterations,
      ROLE_B_ID,
      BASE_TS,
      BASE_TS,
    ),
    env.DB.prepare(
      `INSERT INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'company.name', 'Empresa B', 'Nome exibido no topo da aplicação', ?)`,
    ).bind(COMPANY_B_ID, BASE_TS),
  ]);
  return {
    api: await login(USER_B_EMAIL, ADMIN_PASSWORD),
    id: USER_B_ID,
    email: USER_B_EMAIL,
    password: ADMIN_PASSWORD,
    name: "Administrador B",
  };
}

const DEFAULT_BRANDING_FIELDS: BrandingInfo = {
  displayName: null,
  primaryColor: BRANDING_DEFAULTS.primaryColor,
  logoLight: BRANDING_DEFAULTS.logoLight,
  logoDark: BRANDING_DEFAULTS.logoDark,
  logoMark: BRANDING_DEFAULTS.logoMark,
  logoMarkDark: BRANDING_DEFAULTS.logoMarkDark,
  loginBackground: BRANDING_DEFAULTS.loginBackground,
  homeCover: BRANDING_DEFAULTS.homeCover,
  homeCoverMobile: BRANDING_DEFAULTS.homeCoverMobile,
};

/** 0.33.1 (D-103): URLs de mídia vêm assinadas (`?exp=&sig=`); compara o caminho base. */
function withoutQuery(url: string): string {
  return url.split("?")[0] ?? url;
}

function withoutQueryBranding(branding: BrandingInfo): BrandingInfo {
  return {
    ...branding,
    logoLight: withoutQuery(branding.logoLight),
    logoDark: withoutQuery(branding.logoDark),
    logoMark: withoutQuery(branding.logoMark),
    logoMarkDark: withoutQuery(branding.logoMarkDark),
    loginBackground: withoutQuery(branding.loginBackground),
    homeCover: withoutQuery(branding.homeCover),
    homeCoverMobile: withoutQuery(branding.homeCoverMobile),
  };
}

const SIGNED_SUFFIX = /\?exp=\d+&sig=[a-f0-9]{64}$/;

describe("32: identidade visual por empresa (F4)", () => {
  beforeEach(async () => {
    await resetDatabase();
    await cleanupCompanyB();
    await cleanupBrandingObjects();
    await resetDefaultBranding();
  });

  afterEach(async () => {
    await cleanupCompanyB();
    await cleanupBrandingObjects();
    await resetDefaultBranding();
  });

  afterAll(async () => {
    await cleanupCompanyB();
    await cleanupBrandingObjects();
    await resetDefaultBranding();
  });

  it("sem personalização devolve exatamente os padrões estáticos (settings, me e público por slug)", async () => {
    await setupAdmin();
    const adminApi = await login("admin@facil.test", ADMIN_PASSWORD);

    const settings = await adminApi.get<{ branding: BrandingInfo }>("/api/settings");
    expect(settings.status).toBe(200);
    expect(settings.body.branding).toEqual({ ...DEFAULT_BRANDING_FIELDS, displayName: "Empresa Teste" });

    const me = await adminApi.get<{ app: { branding: BrandingInfo; companyName: string | null } }>("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.app.branding).toEqual({ ...DEFAULT_BRANDING_FIELDS, displayName: "Empresa Teste" });

    // 0.33.1 (D-103): o endpoint público por slug continua para o link
    // personalizado `/acesso/<slug>` — allowlist somente-apresentação.
    const anon = new Api();
    const publicBranding = await anon.get<{
      slug: string;
      displayName: string;
      primaryColor: string;
      logoLight: string;
      logoDark: string;
      loginBackground: string;
      homeCover: string;
      homeCoverMobile: string;
    }>("/api/branding/public?slug=corpservices");
    expect(publicBranding.status).toBe(200);
    expect(publicBranding.headers.get("cache-control")).toContain("no-store");
    expect(publicBranding.body).toEqual({
      slug: "corpservices",
      displayName: "Empresa Teste",
      primaryColor: DEFAULT_BRANDING_FIELDS.primaryColor,
      logoLight: DEFAULT_BRANDING_FIELDS.logoLight,
      logoDark: DEFAULT_BRANDING_FIELDS.logoDark,
      loginBackground: DEFAULT_BRANDING_FIELDS.loginBackground,
      homeCover: DEFAULT_BRANDING_FIELDS.homeCover,
      homeCoverMobile: DEFAULT_BRANDING_FIELDS.homeCoverMobile,
    });

    const rows = await queryAll<{ key: string; value: string }>(
      "SELECT key, value FROM settings WHERE company_id = ? AND key LIKE 'brand.%' ORDER BY key",
      [DEFAULT_COMPANY_ID],
    );
    expect(rows.length).toBe(7);
    expect(rows.every((row) => row.value === "")).toBe(true);
  });

  it("upload em cada slot grava t/{company}/branding, atualiza settings e audita", async () => {
    const admin = await setupAdmin();

    for (const fixture of PNG_HEADER_FORMS) {
      const response = await uploadSlot(admin.api, fixture.slot, fixture.bytes, `arquivo.${fixture.ext}`, fixture.mime);
      assert(response.status === 201, `${fixture.slot}: ${response.status} ${JSON.stringify(response.body)}`);
      const key = response.body.key ?? "";
      const expectedKey = new RegExp(`^t/${DEFAULT_COMPANY_ID}/branding/${fixture.slot}-[a-f0-9]{16}\\.${fixture.ext}$`);
      expect(key).toMatch(expectedKey);
      expect(response.body.url).toBe(
        `/branding-asset/${DEFAULT_COMPANY_ID}/${key.slice(`t/${DEFAULT_COMPANY_ID}/branding/`.length)}`,
      );

      const setting = await queryOne<{ value: string; updated_by: string | null }>(
        "SELECT value, updated_by FROM settings WHERE company_id = ? AND key = ?",
        [DEFAULT_COMPANY_ID, `brand.${fixture.slot.replace(/-/g, "_")}`],
      );
      expect(setting?.value).toBe(key);
      expect(setting?.updated_by).toBe(admin.id);

      const stored = await env.ATTACHMENTS.get(key);
      expect(stored).not.toBeNull();
      expect(new Uint8Array(await stored!.arrayBuffer())).toEqual(fixture.bytes);

      // D-103: anônimo -> 401 (antes de qualquer lookup no R2); sessão do
      // mesmo tenant -> 200 com cache privado.
      const anonAsset = await new Api().fetchRaw(
        "GET",
        `/branding-asset/${DEFAULT_COMPANY_ID}/${key.split("/").pop()}`,
      );
      expect(anonAsset.status).toBe(401);
      const asset = await admin.api.fetchRaw(
        "GET",
        `/branding-asset/${DEFAULT_COMPANY_ID}/${key.split("/").pop()}`,
      );
      expect(asset.status).toBe(200);
      expect(asset.headers.get("content-type")).toBe(fixture.mime);
      expect(asset.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
      expect(new Uint8Array(await asset.arrayBuffer())).toEqual(fixture.bytes);

      const audit = await queryOne<{ total: number }>(
        "SELECT COUNT(*) AS total FROM audit_log WHERE company_id = ? AND action = 'settings.branding.upload' AND entity_id = ?",
        [DEFAULT_COMPANY_ID, fixture.slot],
      );
      expect(audit?.total).toBe(1);
    }

    // A marca resolvida aponta para as URLs versionadas do próprio Worker,
    // assinadas no payload autenticado (D-103: `?exp=&sig=`).
    const settings = await admin.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(settings.body.branding.logoLight).toMatch(
      new RegExp(`^/branding-asset/${DEFAULT_COMPANY_ID}/logo-light-[a-f0-9]{16}\\.png\\?exp=\\d+&sig=[a-f0-9]{64}$`),
    );
    expect(settings.body.branding.logoDark).toMatch(
      new RegExp(`^/branding-asset/${DEFAULT_COMPANY_ID}/logo-dark-[a-f0-9]{16}\\.jpg\\?exp=\\d+&sig=[a-f0-9]{64}$`),
    );
    // 0.31.6: slot próprio da logo do menu fechado; 0.31.7: variante escura.
    expect(settings.body.branding.logoMark).toMatch(
      new RegExp(`^/branding-asset/${DEFAULT_COMPANY_ID}/logo-mark-[a-f0-9]{16}\\.png\\?exp=\\d+&sig=[a-f0-9]{64}$`),
    );
    expect(settings.body.branding.logoMarkDark).toMatch(
      new RegExp(`^/branding-asset/${DEFAULT_COMPANY_ID}/logo-mark-dark-[a-f0-9]{16}\\.png\\?exp=\\d+&sig=[a-f0-9]{64}$`),
    );
    expect(settings.body.branding.logoMarkDark).not.toBe(settings.body.branding.logoMark);
    // Favicon não é mais personalizável por empresa (0.28.0): campo ausente.
    expect("favicon" in settings.body.branding).toBe(false);
    expect(settings.body.branding.loginBackground).toMatch(
      new RegExp(`^/branding-asset/${DEFAULT_COMPANY_ID}/login-background-[a-f0-9]{16}\\.webp\\?exp=\\d+&sig=[a-f0-9]{64}$`),
    );
    // Capa personalizada também vale no mobile (sem a variante antiga).
    expect(settings.body.branding.homeCoverMobile).toBe(settings.body.branding.homeCover);

    const me = await admin.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(withoutQueryBranding(me.body.app.branding)).toEqual(withoutQueryBranding(settings.body.branding));
    expect(me.body.app.branding.logoLight).toMatch(SIGNED_SUFFIX);

    // O endpoint público por slug (link personalizado) devolve a marca com
    // URLs assinadas de TTL curto (D-103).
    const publicBranding = await new Api().get<{
      logoLight: string;
      primaryColor: string;
      displayName: string;
    }>("/api/branding/public?slug=corpservices");
    expect(publicBranding.status).toBe(200);
    const hashLight = /logo-light-([a-f0-9]{16})/.exec(settings.body.branding.logoLight)?.[1] ?? "";
    expect(hashLight).not.toBe("");
    expect(withoutQuery(publicBranding.body.logoLight)).toBe(
      `/branding-asset/${DEFAULT_COMPANY_ID}/logo-light-${hashLight}.png`,
    );
    expect(publicBranding.body.logoLight).toMatch(/\?exp=\d+&sig=[a-f0-9]{64}$/);
    const publicExp = Number(/exp=(\d+)/.exec(publicBranding.body.logoLight)?.[1] ?? 0);
    const publicTtl = publicExp - Math.floor(Date.now() / 1000);
    expect(publicTtl).toBeGreaterThan(1500);
    expect(publicTtl).toBeLessThanOrEqual(1805);
  });

  it("rejeita HTML/SVG disfarçados, formato fora do slot e slot desconhecido sem gravar nada", async () => {
    const admin = await setupAdmin();

    const html = await uploadSlot(admin.api, "logo-light", "<!doctype html><script>alert(1)</script>", "logo.png", "image/png");
    expect(html.status).toBe(400);

    const svg = await uploadSlot(
      admin.api,
      "home-cover",
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      "capa.png",
      "image/png",
    );
    expect(svg.status).toBe(400);

    // ICO não é aceito em nenhum slot (o favicon é sempre o do produto).
    const icoOnLogo = await uploadSlot(admin.api, "logo-light", ICO_BYTES, "logo.ico", "image/x-icon");
    expect(icoOnLogo.status).toBe(400);

    // O slot favicon saiu da personalização por empresa (release 0.28.0).
    const faviconSlot = await uploadSlot(admin.api, "favicon", ICO_BYTES, "favicon.ico", "image/x-icon");
    expect(faviconSlot.status).toBe(404);

    const unknownSlot = await uploadSlot(admin.api, "avatar", PNG_BYTES, "a.png", "image/png");
    expect(unknownSlot.status).toBe(404);

    const rows = await queryAll<{ key: string; value: string }>(
      "SELECT key, value FROM settings WHERE company_id = ? AND key LIKE 'brand.%'",
      [DEFAULT_COMPANY_ID],
    );
    expect(rows.every((row) => row.value === "")).toBe(true);
    const objects = await env.ATTACHMENTS.list({ prefix: `t/${DEFAULT_COMPANY_ID}/branding/` });
    expect(objects.objects.length).toBe(0);
    const audits = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM audit_log WHERE company_id = ? AND action LIKE 'settings.branding.%'",
      [DEFAULT_COMPANY_ID],
    );
    expect(audits?.total).toBe(0);
  });

  it("rejeita imagem acima do limite do slot (413) sem gravar", async () => {
    const admin = await setupAdmin();
    const oversized = new Uint8Array(1024 * 1024 + 1);
    oversized.set(PNG_BYTES, 0);

    const response = await uploadSlot(admin.api, "logo-light", oversized, "grande.png", "image/png");
    expect(response.status).toBe(413);
    expect(response.body.error?.code).toBe("PAYLOAD_TOO_LARGE");

    const setting = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.logo_light'",
      [DEFAULT_COMPANY_ID],
    );
    expect(setting?.value).toBe("");
    const objects = await env.ATTACHMENTS.list({ prefix: `t/${DEFAULT_COMPANY_ID}/branding/` });
    expect(objects.objects.length).toBe(0);
  });

  it("valor antigo de brand.favicon é ignorado (favicon é sempre o do produto)", async () => {
    const admin = await setupAdmin();
    // Simula uma personalização de favicon gravada antes da 0.28.0.
    await env.DB.prepare(
      `UPDATE settings SET value = ? WHERE company_id = ? AND key = 'brand.favicon'`,
    )
      .bind(`t/${DEFAULT_COMPANY_ID}/branding/favicon-0123456789abcdef.ico`, DEFAULT_COMPANY_ID)
      .run();

    const settings = await admin.api.get<{
      items: Array<{ key: string }>;
      branding: BrandingInfo;
    }>("/api/settings");
    expect(settings.status).toBe(200);
    expect("favicon" in settings.body.branding).toBe(false);
    expect(settings.body.items.some((item) => item.key === "brand.favicon")).toBe(false);

    const publicBranding = await new Api().get<Record<string, unknown>>(
      "/api/branding/public?slug=corpservices",
    );
    expect(publicBranding.status).toBe(200);
    expect("favicon" in publicBranding.body).toBe(false);
    // Mesmo com sessão do próprio tenant, a rota não serve favicon
    // personalizado (fora do padrão de nome): 404.
    const asset = await admin.api.fetchRaw(
      "GET",
      `/branding-asset/${DEFAULT_COMPANY_ID}/favicon-0123456789abcdef.ico`,
    );
    expect(asset.status).toBe(404);
  });

  it("isola tenants: B não lê, não sobrescreve e não apaga a marca de A (404)", async () => {
    const adminA = await setupAdmin();
    const adminB = await seedCompanyB();

    const patchA = await adminA.api.patch("/api/settings", {
      values: { "brand.display_name": "Marca A", "brand.primary_color": "#112233" },
    });
    assert(patchA.status === 200, `patch A: ${patchA.status} ${JSON.stringify(patchA.body)}`);
    const uploadA = await uploadSlot(adminA.api, "logo-light", PNG_BYTES, "a.png", "image/png");
    assert(uploadA.status === 201, `upload A: ${uploadA.status} ${JSON.stringify(uploadA.body)}`);
    const keyA = uploadA.body.key ?? "";
    const fileA = keyA.split("/").pop() ?? "";

    // B enxerga somente o próprio estado (sem personalização).
    const settingsB = await adminB.api.get<{ items: Array<{ key: string; value: string }>; branding: BrandingInfo }>(
      "/api/settings",
    );
    expect(settingsB.status).toBe(200);
    expect(settingsB.body.branding.logoLight).toBe(BRANDING_DEFAULTS.logoLight);
    expect(settingsB.body.branding.displayName).toBe("Empresa B");
    expect(JSON.stringify(settingsB.body)).not.toContain(keyA);

    // B não consegue apagar o slot de A (não tem imagem própria -> 404).
    const deleteB = await adminB.api.delete(`/api/settings/branding/logo-light`);
    expect(deleteB.status).toBe(404);

    const settingA = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.logo_light'",
      [DEFAULT_COMPANY_ID],
    );
    expect(settingA?.value).toBe(keyA);
    expect(await env.ATTACHMENTS.get(keyA)).not.toBeNull();

    // Upload de B grava só no prefixo de B e não toca a marca de A.
    const uploadB = await uploadSlot(adminB.api, "logo-light", JPG_BYTES, "b.jpg", "image/jpeg");
    expect(uploadB.status).toBe(201);
    expect(uploadB.body.key).toMatch(new RegExp(`^t/${COMPANY_B_ID}/branding/logo-light-[a-f0-9]{16}\\.jpg$`));
    const settingStillA = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.logo_light'",
      [DEFAULT_COMPANY_ID],
    );
    expect(settingStillA?.value).toBe(keyA);

    // D-103 (0.33.1): o endpoint público por slug (link personalizado) devolve
    // SOMENTE a apresentação da própria empresa, com URLs assinadas curtas —
    // nunca a marca de outro tenant.
    const anon = new Api();
    const publicA = await anon.get<{
      displayName: string;
      primaryColor: string;
      logoLight: string;
      slug: string;
    }>("/api/branding/public?slug=corpservices");
    expect(publicA.status).toBe(200);
    expect(publicA.body.displayName).toBe("Marca A");
    expect(publicA.body.primaryColor).toBe("#112233");
    expect(withoutQuery(publicA.body.logoLight)).toBe(`/branding-asset/${DEFAULT_COMPANY_ID}/${fileA}`);
    expect(publicA.body.logoLight).toMatch(/\?exp=\d+&sig=[a-f0-9]{64}$/);

    const publicB = await anon.get<Record<string, unknown> & { logoLight: string; displayName: string }>(
      `/api/branding/public?slug=${COMPANY_B_SLUG}`,
    );
    expect(publicB.status).toBe(200);
    expect(publicB.body.displayName).toBe("Empresa B");
    expect(publicB.body.logoLight).toMatch(
      new RegExp(`^/branding-asset/${COMPANY_B_ID}/logo-light-[a-f0-9]{16}\\.jpg\\?exp=\\d+&sig=[a-f0-9]{64}$`),
    );
    expect(publicB.body.logoLight).not.toContain(DEFAULT_COMPANY_ID);
    // Allowlist: só campos de apresentação.
    expect(Object.keys(publicB.body).sort()).toEqual([
      "displayName",
      "homeCover",
      "homeCoverMobile",
      "loginBackground",
      "logoDark",
      "logoLight",
      "primaryColor",
      "slug",
    ]);

    // A URL assinada curta do endpoint público carrega a mídia do próprio
    // tenant sem sessão (é o que a página `/acesso/<slug>` usa no login).
    const publicAssetA = await anon.fetchRaw("GET", publicA.body.logoLight);
    expect(publicAssetA.status).toBe(200);
    expect(new Uint8Array(await publicAssetA.arrayBuffer())).toEqual(PNG_BYTES);

    // A vê a própria marca; B vê a própria, nunca a de A.
    const meA = await adminA.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(meA.body.app.branding.displayName).toBe("Marca A");
    expect(meA.body.app.branding.primaryColor).toBe("#112233");
    expect(withoutQuery(meA.body.app.branding.logoLight)).toBe(
      `/branding-asset/${DEFAULT_COMPANY_ID}/${fileA}`,
    );
    const meB = await adminB.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(meB.body.app.branding.displayName).toBe("Empresa B");
    expect(meB.body.app.branding.primaryColor).toBe(BRANDING_DEFAULTS.primaryColor);
    expect(meB.body.app.branding.logoLight).toMatch(
      new RegExp(`^/branding-asset/${COMPANY_B_ID}/logo-light-[a-f0-9]{16}\\.jpg\\?exp=\\d+&sig=[a-f0-9]{64}$`),
    );
    expect(meB.body.app.branding.logoLight).not.toContain(DEFAULT_COMPANY_ID);

    // Isolamento da mídia (D-103): asset de A -> anônimo 401, B 404, A 200.
    const assetOfA = `/branding-asset/${DEFAULT_COMPANY_ID}/${fileA}`;
    expect((await anon.fetchRaw("GET", assetOfA)).status).toBe(401);
    expect((await adminB.api.fetchRaw("GET", assetOfA)).status).toBe(404);
    expect((await adminA.api.fetchRaw("GET", assetOfA)).status).toBe(200);

    // PATCH de B não altera a marca de A.
    const patchB = await adminB.api.patch("/api/settings", {
      values: { "brand.display_name": "Marca B" },
    });
    expect(patchB.status).toBe(200);
    const meAAfter = await adminA.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(meAAfter.body.app.branding.displayName).toBe("Marca A");
    const publicAAfter = await anon.get<{ displayName: string }>(
      "/api/branding/public?slug=corpservices",
    );
    expect(publicAAfter.body.displayName).toBe("Marca A");
  });

  it("slug inexistente e slug inválido respondem o mesmo 404 (anti-enumeração)", async () => {
    const anon = new Api();
    const missing = await anon.get<{ error: { code: string; message: string } }>(
      "/api/branding/public?slug=empresa-que-nao-existe",
    );
    const invalid = await anon.get<{ error: { code: string; message: string } }>(
      "/api/branding/public?slug=%21%21",
    );
    const empty = await anon.get<{ error: { code: string; message: string } }>("/api/branding/public");
    for (const response of [missing, invalid, empty]) {
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
      expect(response.body.error.message).toBe("Empresa não encontrada.");
    }
  });

  it("PATCH valida cor #rrggbb e nome de exibição", async () => {
    const admin = await setupAdmin();

    const badColor = await admin.api.patch("/api/settings", {
      values: { "brand.primary_color": "vermelho" },
    });
    expect(badColor.status).toBe(400);

    const longName = await admin.api.patch("/api/settings", {
      values: { "brand.display_name": "x".repeat(81) },
    });
    expect(longName.status).toBe(400);

    const good = await admin.api.patch("/api/settings", {
      values: { "brand.display_name": "CorpServiços", "brand.primary_color": "#AA3300" },
    });
    expect(good.status).toBe(200);

    const meAfter = await admin.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(meAfter.body.app.branding.displayName).toBe("CorpServiços");
    expect(meAfter.body.app.branding.primaryColor).toBe("#aa3300");
    const publicAfter = await new Api().get<{ displayName: string; primaryColor: string }>(
      "/api/branding/public?slug=corpservices",
    );
    expect(publicAfter.body.displayName).toBe("CorpServiços");
    expect(publicAfter.body.primaryColor).toBe("#aa3300");

    // Cor vazia volta ao padrão.
    const clearColor = await admin.api.patch("/api/settings", { values: { "brand.primary_color": "" } });
    expect(clearColor.status).toBe(200);
    const meCleared = await admin.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(meCleared.body.app.branding.primaryColor).toBe(BRANDING_DEFAULTS.primaryColor);
    const publicCleared = await new Api().get<{ primaryColor: string }>(
      "/api/branding/public?slug=corpservices",
    );
    expect(publicCleared.body.primaryColor).toBe(BRANDING_DEFAULTS.primaryColor);
  });

  it("remover a imagem volta ao padrão e apaga o objeto do tenant", async () => {
    const admin = await setupAdmin();
    const upload = await uploadSlot(admin.api, "home-cover", PNG_BYTES, "capa.png", "image/png");
    expect(upload.status).toBe(201);
    const key = upload.body.key ?? "";
    const file = key.split("/").pop() ?? "";
    expect(await env.ATTACHMENTS.get(key)).not.toBeNull();

    const removed = await admin.api.delete("/api/settings/branding/home-cover");
    expect(removed.status).toBe(200);

    const setting = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.home_cover'",
      [DEFAULT_COMPANY_ID],
    );
    expect(setting?.value).toBe("");
    expect(await env.ATTACHMENTS.get(key)).toBeNull();
    const asset = await admin.api.fetchRaw("GET", `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);
    expect(asset.status).toBe(404);

    const settings = await admin.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(settings.body.branding.homeCover).toBe(BRANDING_DEFAULTS.homeCover);
    expect(settings.body.branding.homeCoverMobile).toBe(BRANDING_DEFAULTS.homeCoverMobile);

    // Remover de novo (já vazio) responde 404.
    const again = await admin.api.delete("/api/settings/branding/home-cover");
    expect(again.status).toBe(404);
  });

  it("logo-mark (logo do menu fechado): grava, resolve, isola por empresa e remove", async () => {
    const adminA = await setupAdmin();
    const adminB = await seedCompanyB();

    // ICO não é aceito: é um arquivo de logomarca comum (PNG/JPG/WebP).
    const ico = await uploadSlot(adminA.api, "logo-mark", ICO_BYTES, "marca.ico", "image/x-icon");
    expect(ico.status).toBe(400);

    const upload = await uploadSlot(adminA.api, "logo-mark", PNG_BYTES, "fechada.png", "image/png");
    assert(upload.status === 201, `upload logo-mark: ${upload.status} ${JSON.stringify(upload.body)}`);
    const key = upload.body.key ?? "";
    expect(key).toMatch(
      new RegExp(`^t/${DEFAULT_COMPANY_ID}/branding/logo-mark-[a-f0-9]{16}\\.png$`),
    );
    const file = key.split("/").pop() ?? "";

    const setting = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.logo_mark'",
      [DEFAULT_COMPANY_ID],
    );
    expect(setting?.value).toBe(key);

    // Resolve em /api/settings e /api/auth/me; fora do catálogo textual (26 chaves).
    const settings = await adminA.api.get<{
      items: Array<{ key: string }>;
      branding: BrandingInfo;
    }>("/api/settings");
    expect(withoutQuery(settings.body.branding.logoMark)).toBe(`/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);
    expect(settings.body.branding.logoMark).toMatch(SIGNED_SUFFIX);
    expect(settings.body.items.some((item) => item.key === "brand.logo_mark")).toBe(false);
    const me = await adminA.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(withoutQuery(me.body.app.branding.logoMark)).toBe(`/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);

    // D-103: a mídia do tenant exige sessão do próprio tenant (ou URL assinada).
    const anonAsset = await new Api().fetchRaw("GET", `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);
    expect(anonAsset.status).toBe(401);
    const asset = await adminA.api.fetchRaw("GET", `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);
    expect(asset.status).toBe(200);

    // Outra empresa não vê nem apaga a marca de A.
    const settingsB = await adminB.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(settingsB.body.branding.logoMark).toBe(BRANDING_DEFAULTS.logoMark);
    expect(JSON.stringify(settingsB.body)).not.toContain(key);
    const deleteB = await adminB.api.delete("/api/settings/branding/logo-mark");
    expect(deleteB.status).toBe(404);

    // Remover em A volta ao padrão e apaga o objeto.
    const removed = await adminA.api.delete("/api/settings/branding/logo-mark");
    expect(removed.status).toBe(200);
    expect((await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.logo_mark'",
      [DEFAULT_COMPANY_ID],
    ))?.value).toBe("");
    expect(await env.ATTACHMENTS.get(key)).toBeNull();
    const assetGone = await adminA.api.fetchRaw("GET", `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);
    expect(assetGone.status).toBe(404);
    const after = await adminA.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(after.body.branding.logoMark).toBe(BRANDING_DEFAULTS.logoMark);
  });

  it("logo-mark-dark (logo do menu fechado tema escuro): upload, rota pública sem confundir padrão, isolação e remoção", async () => {
    const adminA = await setupAdmin();
    const adminB = await seedCompanyB();

    const ico = await uploadSlot(adminA.api, "logo-mark-dark", ICO_BYTES, "marca.ico", "image/x-icon");
    expect(ico.status).toBe(400);

    const upload = await uploadSlot(adminA.api, "logo-mark-dark", JPG_BYTES, "fechada-escura.jpg", "image/jpeg");
    assert(upload.status === 201, `upload logo-mark-dark: ${upload.status} ${JSON.stringify(upload.body)}`);
    const key = upload.body.key ?? "";
    expect(key).toMatch(
      new RegExp(`^t/${DEFAULT_COMPANY_ID}/branding/logo-mark-dark-[a-f0-9]{16}\\.jpg$`),
    );
    const file = key.split("/").pop() ?? "";
    expect(file.startsWith("logo-mark-dark-")).toBe(true);

    const setting = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.logo_mark_dark'",
      [DEFAULT_COMPANY_ID],
    );
    expect(setting?.value).toBe(key);

    const settings = await adminA.api.get<{
      items: Array<{ key: string }>;
      branding: BrandingInfo;
    }>("/api/settings");
    expect(withoutQuery(settings.body.branding.logoMarkDark)).toBe(
      `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`,
    );
    expect(settings.body.branding.logoMarkDark).toMatch(SIGNED_SUFFIX);
    // O slot claro segue no padrão (arquivos distintos e regex sem ambiguidade).
    expect(settings.body.branding.logoMark).toBe(BRANDING_DEFAULTS.logoMark);
    expect(settings.body.items.some((item) => item.key === "brand.logo_mark_dark")).toBe(false);
    const me = await adminA.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(withoutQuery(me.body.app.branding.logoMarkDark)).toBe(`/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);

    expect((await new Api().fetchRaw("GET", `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`)).status).toBe(401);
    const asset = await adminA.api.fetchRaw("GET", `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);
    expect(asset.status).toBe(200);
    expect(asset.headers.get("content-type")).toBe("image/jpeg");

    const settingsB = await adminB.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(settingsB.body.branding.logoMarkDark).toBe(BRANDING_DEFAULTS.logoMarkDark);
    expect(JSON.stringify(settingsB.body)).not.toContain(key);
    const deleteB = await adminB.api.delete("/api/settings/branding/logo-mark-dark");
    expect(deleteB.status).toBe(404);

    const removed = await adminA.api.delete("/api/settings/branding/logo-mark-dark");
    expect(removed.status).toBe(200);
    expect((await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'brand.logo_mark_dark'",
      [DEFAULT_COMPANY_ID],
    ))?.value).toBe("");
    expect(await env.ATTACHMENTS.get(key)).toBeNull();
    const assetGone = await adminA.api.fetchRaw("GET", `/branding-asset/${DEFAULT_COMPANY_ID}/${file}`);
    expect(assetGone.status).toBe(404);
    const after = await adminA.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(after.body.branding.logoMarkDark).toBe(BRANDING_DEFAULTS.logoMarkDark);
  });
});
