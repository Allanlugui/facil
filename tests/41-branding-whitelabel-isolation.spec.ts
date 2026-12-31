import { env } from "cloudflare:test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BRANDING_DEFAULTS, type BrandingInfo } from "../src/shared/branding";
import { hashPassword } from "../src/worker/util";
import { ADMIN_PASSWORD, Api, assert, login, queryAll, queryOne, type Actor } from "./helpers";

/**
 * 41: white-label — isolamento cross-tenant do slot `logo-mark` ("Logo do
 * menu fechado", 0.31.6) e das demais logos da marca entre empresas clientes.
 *
 * O SaaS é distribuído white-label e a personalização é feita pelo próprio
 * cliente: nenhuma empresa pode ler, herdar ou alterar a marca de outra, e uma
 * empresa sem personalização resolve exatamente os padrões do produto Facil.
 * Usa três empresas de teste próprias (A, B e C) com limpeza completa no
 * afterAll — não toca nos dados fixos da cmp_corpservices.
 */

const TS = "2026-01-01T00:00:00.000Z";

/** 0.33.1 (D-103): URL de mídia assinada (`?exp=&sig=`); compara o caminho base. */
function withoutQuery(url: string): string {
  return url.split("?")[0] ?? url;
}
const TENANTS = [
  { id: "cmp_wl_a", slug: "wl-a", user: "usr_wl_a", email: "admin-wl-a@facil.test", role: "role_wl_a" },
  { id: "cmp_wl_b", slug: "wl-b", user: "usr_wl_b", email: "admin-wl-b@facil.test", role: "role_wl_b" },
  { id: "cmp_wl_c", slug: "wl-c", user: "usr_wl_c", email: "admin-wl-c@facil.test", role: "role_wl_c" },
] as const;

const PNG_A = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x0a, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
]);
const PNG_B = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff, 0x10, 0x20, 0x30, 0x40,
]);
const PNG_C2 = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x77, 0x66, 0x55, 0x44, 0x33, 0x22, 0x11, 0x00, 0x99, 0x88, 0x77, 0x66, 0x55, 0x44,
]);

function formWith(bytes: Uint8Array, filename: string, extra?: Record<string, string>): FormData {
  const form = new FormData();
  form.append("file", new File([bytes], filename, { type: "image/png" }));
  if (extra) {
    for (const [key, value] of Object.entries(extra)) form.append(key, value);
  }
  return form;
}

async function upload(api: Api, slot: string, bytes: Uint8Array, filename: string, extra?: Record<string, string>) {
  return api.postRaw<{ key?: string; url?: string | null; ok?: boolean }>(
    `/api/settings/branding/${slot}`,
    formWith(bytes, filename, extra),
  );
}

async function seedTenant(tenant: (typeof TENANTS)[number]): Promise<Actor> {
  const hashed = await hashPassword(ADMIN_PASSWORD);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'active', 'standard', ?, ?)`,
    ).bind(tenant.id, tenant.slug, `Empresa ${tenant.slug}`, `Empresa ${tenant.slug}`, TS, TS),
    env.DB.prepare(
      `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       SELECT ?, ?, name, 'admin', 'Administrador', 0, 1, ?, ? FROM roles WHERE id = 'role_admin'`,
    ).bind(tenant.role, tenant.id, TS, TS),
    env.DB.prepare(
      `INSERT INTO role_permissions (role_id, permission_code)
       SELECT ?, permission_code FROM role_permissions WHERE role_id = 'role_admin'`,
    ).bind(tenant.role),
    env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
          is_active, must_change_password, created_at, updated_at)
       VALUES (?, ?, 'Admin', ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    ).bind(
      tenant.user,
      tenant.id,
      tenant.email,
      hashed.hash,
      hashed.salt,
      hashed.iterations,
      tenant.role,
      TS,
      TS,
    ),
    env.DB.prepare(
      `INSERT INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'company.name', ?, 'Nome da empresa', ?)`,
    ).bind(tenant.id, `Empresa ${tenant.slug}`, TS),
  ]);
  return {
    api: await login(tenant.email, ADMIN_PASSWORD),
    id: tenant.user,
    email: tenant.email,
    password: ADMIN_PASSWORD,
    name: `Admin ${tenant.slug}`,
  };
}

async function cleanupTenants(): Promise<void> {
  const ids = TENANTS.map((tenant) => tenant.id);
  for (const companyId of ids) {
    const listed = await env.ATTACHMENTS.list({ prefix: `t/${companyId}/branding/` });
    for (const object of listed.objects) {
      await env.ATTACHMENTS.delete(object.key);
    }
  }
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM audit_log WHERE company_id IN (?, ?, ?)`).bind(...ids),
    env.DB.prepare(
      `DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id IN (?, ?, ?))`,
    ).bind(...ids),
    env.DB.prepare(`DELETE FROM settings WHERE company_id IN (?, ?, ?)`).bind(...ids),
    env.DB.prepare(`DELETE FROM users WHERE company_id IN (?, ?, ?)`).bind(...ids),
    env.DB.prepare(
      `DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id IN (?, ?, ?))`,
    ).bind(...ids),
    env.DB.prepare(`DELETE FROM roles WHERE company_id IN (?, ?, ?)`).bind(...ids),
    env.DB.prepare(`DELETE FROM companies WHERE id IN (?, ?, ?)`).bind(...ids),
  ]);
}

describe("41: white-label — isolamento cross-tenant da logo do menu fechado (logo-mark)", () => {
  let adminA: Actor;
  let adminB: Actor;
  let adminC: Actor;

  beforeAll(async () => {
    await cleanupTenants();
    [adminA, adminB, adminC] = await Promise.all(TENANTS.map((tenant) => seedTenant(tenant)));
  });

  afterAll(async () => {
    await cleanupTenants();
  });

  it("personalizacao independente: A e B tem logoMark/logoLight proprios, em linhas e R2 separados", async () => {
    const markA = await upload(adminA.api, "logo-mark", PNG_A, "a-mark.png");
    assert(markA.status === 201, `A logo-mark: ${markA.status} ${JSON.stringify(markA.body)}`);
    const markDarkA = await upload(adminA.api, "logo-mark-dark", PNG_C2, "a-mark-dark.png");
    assert(markDarkA.status === 201, `A logo-mark-dark: ${markDarkA.status} ${JSON.stringify(markDarkA.body)}`);
    const lightA = await upload(adminA.api, "logo-light", PNG_B, "a-light.png");
    assert(lightA.status === 201, `A logo-light: ${lightA.status} ${JSON.stringify(lightA.body)}`);
    const markB = await upload(adminB.api, "logo-mark", PNG_B, "b-mark.png");
    assert(markB.status === 201, `B logo-mark: ${markB.status} ${JSON.stringify(markB.body)}`);

    expect(markA.body.key).toMatch(new RegExp(`^t/cmp_wl_a/branding/logo-mark-[a-f0-9]{16}\\.png$`));
    expect(markDarkA.body.key).toMatch(
      new RegExp(`^t/cmp_wl_a/branding/logo-mark-dark-[a-f0-9]{16}\\.png$`),
    );
    expect(lightA.body.key).toMatch(new RegExp(`^t/cmp_wl_a/branding/logo-light-[a-f0-9]{16}\\.png$`));
    expect(markB.body.key).toMatch(new RegExp(`^t/cmp_wl_b/branding/logo-mark-[a-f0-9]{16}\\.png$`));
    expect(markDarkA.body.key).not.toBe(markA.body.key);

    const settingsA = await adminA.api.get<{ branding: BrandingInfo }>("/api/settings");
    const settingsB = await adminB.api.get<{ branding: BrandingInfo }>("/api/settings");
    const meA = await adminA.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    expect(withoutQuery(settingsA.body.branding.logoMark)).toBe(markA.body.url);
    expect(withoutQuery(settingsA.body.branding.logoMarkDark)).toBe(markDarkA.body.url);
    expect(withoutQuery(settingsA.body.branding.logoLight)).toBe(lightA.body.url);
    expect(withoutQuery(meA.body.app.branding.logoMarkDark)).toBe(markDarkA.body.url);
    expect(withoutQuery(settingsB.body.branding.logoMark)).toBe(markB.body.url);
    expect(withoutQuery(settingsB.body.branding.logoMark)).not.toBe(
      withoutQuery(settingsA.body.branding.logoMark),
    );
    // B não subiu logo-mark-dark nem logo-light: padrão do produto, nunca herda A.
    expect(settingsB.body.branding.logoMarkDark).toBe(BRANDING_DEFAULTS.logoMarkDark);
    expect(settingsB.body.branding.logoLight).toBe(BRANDING_DEFAULTS.logoLight);
    expect(JSON.stringify(settingsB.body)).not.toContain("cmp_wl_a");

    const rows = await queryAll<{ company_id: string; value: string }>(
      "SELECT company_id, value FROM settings WHERE key = 'brand.logo_mark' AND company_id IN ('cmp_wl_a','cmp_wl_b') ORDER BY company_id",
    );
    expect(rows).toEqual([
      { company_id: "cmp_wl_a", value: markA.body.key },
      { company_id: "cmp_wl_b", value: markB.body.key },
    ]);
    const darkRows = await queryAll<{ company_id: string; value: string }>(
      "SELECT company_id, value FROM settings WHERE key = 'brand.logo_mark_dark' AND company_id IN ('cmp_wl_a','cmp_wl_b') ORDER BY company_id",
    );
    expect(darkRows).toEqual([{ company_id: "cmp_wl_a", value: markDarkA.body.key }]);

    const objects = await env.ATTACHMENTS.list({ prefix: "t/" });
    const keys = objects.objects.map((object) => object.key);
    expect(keys).toContain(markA.body.key);
    expect(keys).toContain(markDarkA.body.key);
    expect(keys).toContain(lightA.body.key);
    expect(keys).toContain(markB.body.key);

    // D-103: mídia de A só para sessão de A (ou URL assinada); anônimo 401,
    // B 404. Os bytes servidos são sempre os do dono da sessão.
    expect((await new Api().fetchRaw("GET", markA.body.url ?? "")).status).toBe(401);
    expect((await adminB.api.fetchRaw("GET", markA.body.url ?? "")).status).toBe(404);
    const fetchA = await adminA.api.fetchRaw("GET", markA.body.url ?? "");
    expect(fetchA.status).toBe(200);
    expect(new Uint8Array(await fetchA.arrayBuffer())).toEqual(PNG_A);
    const fetchADark = await adminA.api.fetchRaw("GET", markDarkA.body.url ?? "");
    expect(fetchADark.status).toBe(200);
    expect(new Uint8Array(await fetchADark.arrayBuffer())).toEqual(PNG_C2);
    const fetchB = await adminB.api.fetchRaw("GET", markB.body.url ?? "");
    expect(fetchB.status).toBe(200);
    expect(new Uint8Array(await fetchB.arrayBuffer())).toEqual(PNG_B);
    // URL assinada do payload autenticado funciona sem cookie/Bearer (app).
    const signedA = meA.body.app.branding.logoLight;
    expect(signedA).toMatch(/\?exp=\d+&sig=[a-f0-9]{64}$/);
    const fetchSigned = await new Api().fetchRaw("GET", signedA);
    expect(fetchSigned.status).toBe(200);
    expect(new Uint8Array(await fetchSigned.arrayBuffer())).toEqual(PNG_B);

    // D-103: endpoint público por slug (link `/acesso/<slug>`) isola os
    // tenants — A só vê assinaturas de A; B só as de B (TTL curto).
    const anon = new Api();
    const publicA = await anon.get<{ logoLight: string; logoMark?: string; displayName: string }>(
      "/api/branding/public?slug=wl-a",
    );
    expect(publicA.status).toBe(200);
    expect(publicA.body.logoLight).toContain("/branding-asset/cmp_wl_a/");
    expect(publicA.body.logoLight).not.toContain("cmp_wl_b");
    // O endpoint público do login personalizado é allowlist de apresentação
    // (logoLight/logoDark/loginBackground/homeCover) — não expõe logoMark.
    expect(publicA.body.logoMark).toBeUndefined();
    const publicB = await anon.get<{ logoLight: string; displayName: string }>(
      "/api/branding/public?slug=wl-b",
    );
    expect(publicB.status).toBe(200);
    expect(publicB.body.displayName).toContain("wl-b");
    expect(publicB.body.logoLight).toBe(BRANDING_DEFAULTS.logoLight);
    expect(publicB.body.logoLight).not.toContain("cmp_wl_a");
    const publicAssetA = await anon.fetchRaw("GET", publicA.body.logoLight);
    expect(publicAssetA.status).toBe(200);
    expect(new Uint8Array(await publicAssetA.arrayBuffer())).toEqual(PNG_B);
  });

  it("empresa sem personalizacao (C) resolve os padroes do produto e nunca ve marca de A/B", async () => {
    const settingsC = await adminC.api.get<{ branding: BrandingInfo }>("/api/settings");
    const meC = await adminC.api.get<{ app: { branding: BrandingInfo } }>("/api/auth/me");
    for (const branding of [settingsC.body.branding, meC.body.app.branding]) {
      expect(branding.logoLight).toBe(BRANDING_DEFAULTS.logoLight);
      expect(branding.logoDark).toBe(BRANDING_DEFAULTS.logoDark);
      expect(branding.logoMark).toBe(BRANDING_DEFAULTS.logoMark);
      expect(branding.logoMark).toBe("/branding/logo-mark.webp");
      expect(branding.logoMarkDark).toBe(BRANDING_DEFAULTS.logoMarkDark);
      expect(branding.logoMarkDark).toBe("/branding/logo-mark-dark.webp");
    }
    const raw = JSON.stringify(settingsC.body);
    expect(raw).not.toContain("cmp_wl_a");
    expect(raw).not.toContain("cmp_wl_b");
    expect(raw).not.toContain("cmp_corpservices");
  });

  it("escrita/delete cruzada: B so altera a propria empresa (inclusive com parametro forjado para A)", async () => {
    const beforeA = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = 'cmp_wl_a' AND key = 'brand.logo_mark'",
    );
    assert(beforeA?.value, "A deve ter brand.logo_mark antes do teste");
    const keyA = beforeA.value;
    const fileA = keyA.split("/").pop() ?? "";

    // B apaga a própria logo-mark: a de A continua intacta e servindo 200.
    const deleteB = await adminB.api.delete("/api/settings/branding/logo-mark");
    expect(deleteB.status).toBe(200);
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = 'cmp_wl_b' AND key = 'brand.logo_mark'",
      ))?.value,
    ).toBe("");
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = 'cmp_wl_a' AND key = 'brand.logo_mark'",
      ))?.value,
    ).toBe(keyA);
    // Sessão de A serve a própria mídia; B e anônimo não.
    expect((await new Api().fetchRaw("GET", `/branding-asset/cmp_wl_a/${fileA}`)).status).toBe(401);
    expect((await adminB.api.fetchRaw("GET", `/branding-asset/cmp_wl_a/${fileA}`)).status).toBe(404);
    const assetA = await adminA.api.fetchRaw("GET", `/branding-asset/cmp_wl_a/${fileA}`);
    expect(assetA.status).toBe(200);

    // B tenta subir/alterar com parâmetros forjados apontando para A (query e body).
    const forged = await adminB.api.postRaw<{ key?: string }>(
      "/api/settings/branding/logo-mark?companyId=cmp_wl_a&company_id=cmp_wl_a",
      formWith(PNG_C2, "forged.png", { companyId: "cmp_wl_a", company_id: "cmp_wl_a" }),
    );
    expect([201, 400]).toContain(forged.status);
    // Em qualquer caso: a marca de A permanece exatamente igual; se gravou, gravou em B.
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = 'cmp_wl_a' AND key = 'brand.logo_mark'",
      ))?.value,
    ).toBe(keyA);
    if (forged.status === 201) {
      const keyB = forged.body.key ?? "";
      expect(keyB).toMatch(new RegExp(`^t/cmp_wl_b/branding/logo-mark-[a-f0-9]{16}\\.png$`));
      expect(keyB).not.toBe(keyA);
      expect(
        (await queryOne<{ value: string }>(
          "SELECT value FROM settings WHERE company_id = 'cmp_wl_b' AND key = 'brand.logo_mark'",
        ))?.value,
      ).toBe(keyB);
    }

    // B tenta apagar com parâmetro forjado apontando para A: A continua intacta.
    const forgedDelete = await adminB.api.delete(
      "/api/settings/branding/logo-mark?companyId=cmp_wl_a&company_id=cmp_wl_a",
    );
    expect([200, 404]).toContain(forgedDelete.status);
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = 'cmp_wl_a' AND key = 'brand.logo_mark'",
      ))?.value,
    ).toBe(keyA);
    const assetAStill = await adminA.api.fetchRaw("GET", `/branding-asset/cmp_wl_a/${fileA}`);
    expect(assetAStill.status).toBe(200);

    // Mesma prova para a variante escura do menu fechado (0.31.7).
    const beforeDarkA = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = 'cmp_wl_a' AND key = 'brand.logo_mark_dark'",
    );
    assert(beforeDarkA?.value, "A deve ter brand.logo_mark_dark antes do teste");
    const keyDarkA = beforeDarkA.value;
    const forgedDark = await adminB.api.postRaw<{ key?: string }>(
      "/api/settings/branding/logo-mark-dark?companyId=cmp_wl_a&company_id=cmp_wl_a",
      formWith(PNG_C2, "forged-dark.png", { companyId: "cmp_wl_a", company_id: "cmp_wl_a" }),
    );
    expect([201, 400]).toContain(forgedDark.status);
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = 'cmp_wl_a' AND key = 'brand.logo_mark_dark'",
      ))?.value,
    ).toBe(keyDarkA);
    if (forgedDark.status === 201) {
      expect(forgedDark.body.key).toMatch(
        new RegExp(`^t/cmp_wl_b/branding/logo-mark-dark-[a-f0-9]{16}\\.png$`),
      );
    }
    const forgedDarkDelete = await adminB.api.delete(
      "/api/settings/branding/logo-mark-dark?companyId=cmp_wl_a&company_id=cmp_wl_a",
    );
    expect([200, 404]).toContain(forgedDarkDelete.status);
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = 'cmp_wl_a' AND key = 'brand.logo_mark_dark'",
      ))?.value,
    ).toBe(keyDarkA);
    const darkAssetA = await adminA.api.fetchRaw(
      "GET",
      `/branding-asset/cmp_wl_a/${keyDarkA.split("/").pop() ?? ""}`,
    );
    expect(darkAssetA.status).toBe(200);

    // A continua resolvendo a própria logoMark; C segue no padrão do produto.
    const settingsA = await adminA.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(withoutQuery(settingsA.body.branding.logoMark)).toBe(`/branding-asset/cmp_wl_a/${fileA}`);
    expect(withoutQuery(settingsA.body.branding.logoMarkDark)).toBe(
      `/branding-asset/cmp_wl_a/${keyDarkA.split("/").pop() ?? ""}`,
    );
    const settingsC = await adminC.api.get<{ branding: BrandingInfo }>("/api/settings");
    expect(settingsC.body.branding.logoMark).toBe(BRANDING_DEFAULTS.logoMark);
    expect(settingsC.body.branding.logoMarkDark).toBe(BRANDING_DEFAULTS.logoMarkDark);
  });
});
