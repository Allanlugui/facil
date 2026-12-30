import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ALL_PERMISSION_CODES } from "../src/shared/permissions";
import { hashPassword } from "../src/worker/util";
import { CATALOG_DEFAULT_VALUE, SETTINGS_CATALOG } from "../src/worker/routes/settings";
import {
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
 * 37: estado "dados limpos" da 0.31.0 (só `company.*`/`brand.*` no banco) com
 * o código restaurado da 0.31.2 — `GET /api/settings` projeta o catálogo
 * completo com defaults de runtime SEM gravar, `PATCH` cria as linhas via
 * INSERT quando a chave não existe, e a operação funciona com configurações
 * ausentes/estrutura zerada (empresa mínima).
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const PLATFORM_COMPANY_ID = "cmp_platform";
const PLATFORM_EMAIL = "plataforma@facil.test";
const PLATFORM_PASSWORD = "PlataformaAdmin#2026";
const PLATFORM_USER_ID = "user_platform_test";

interface SettingsRow {
  key: string;
  value: string;
  description: string | null;
  updated_at: string;
  updated_by: string | null;
}

async function cleanCompanySettings(companyId: string): Promise<void> {
  await env.DB.prepare(
    "DELETE FROM settings WHERE company_id = ? AND key NOT LIKE 'company.%' AND key NOT LIKE 'brand.%'",
  )
    .bind(companyId)
    .run();
  await env.DB.prepare("DELETE FROM settings WHERE company_id = ? AND key = 'brand.favicon'")
    .bind(companyId)
    .run();
}

async function snapshotSettings(companyId: string): Promise<SettingsRow[]> {
  return queryAll<SettingsRow>(
    "SELECT key, value, description, updated_at, updated_by FROM settings WHERE company_id = ? ORDER BY key",
    [companyId],
  );
}

async function restoreSettings(companyId: string, rows: SettingsRow[]): Promise<void> {
  await env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(companyId).run();
  if (rows.length === 0) return;
  await env.DB.batch(
    rows.map((row) =>
      env.DB.prepare(
        `INSERT INTO settings (company_id, key, value, description, updated_at, updated_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).bind(companyId, row.key, row.value, row.description, row.updated_at, row.updated_by),
    ),
  );
}

function patchValueFor(definition: (typeof SETTINGS_CATALOG)[number]): string {
  if (definition.type === "boolean") return "true";
  if (definition.type === "enum") return definition.options?.[0] ?? "";
  if (definition.type === "integer") return String(definition.min ?? 1);
  if (definition.secret) return "valor-secreto-teste";
  if (definition.key === "mail.relay_url") return "https://relay.exemplo.test/exec";
  if (definition.key === "company.timezone") return "America/Fortaleza";
  if (definition.key === "company.email") return "empresa@teste.local";
  if (definition.key === "mail.from") return "remetente@teste.local";
  if (definition.key === "captcha.site_key") return "site-key-teste";
  if (definition.key === "brand.primary_color") return "#0f766e";
  return "Valor de teste";
}

async function seedPlatformAdmin(): Promise<Actor> {
  const hashed = await hashPassword(PLATFORM_PASSWORD);
  const ts = "2026-12-27T00:00:00.000Z";
  await env.DB.prepare(
    `INSERT INTO users
       (id, company_id, name, email, password_hash, password_salt, password_iterations,
        role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
     VALUES (?, ?, 'Administrador da Plataforma', ?, ?, ?, ?, 'role_platform_admin', 1, 0, 1, ?, ?)`,
  )
    .bind(
      PLATFORM_USER_ID,
      PLATFORM_COMPANY_ID,
      PLATFORM_EMAIL,
      hashed.hash,
      hashed.salt,
      hashed.iterations,
      ts,
      ts,
    )
    .run();
  const api = await login(PLATFORM_EMAIL, PLATFORM_PASSWORD);
  return {
    api,
    id: PLATFORM_USER_ID,
    email: PLATFORM_EMAIL,
    password: PLATFORM_PASSWORD,
    name: "Administrador da Plataforma",
  };
}

async function cleanupCompanies(): Promise<void> {
  const rows = await queryAll<{ id: string }>(
    "SELECT id FROM companies WHERE id NOT IN (?, ?)",
    [DEFAULT_COMPANY_ID, PLATFORM_COMPANY_ID],
  );
  for (const { id } of rows) {
    try {
      await env.DB.batch([
        env.DB.prepare(
          "DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id = ?)",
        ).bind(id),
        env.DB.prepare(
          "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
        ).bind(id),
        env.DB.prepare("DELETE FROM audit_log WHERE company_id = ?").bind(id),
        env.DB.prepare("DELETE FROM users WHERE company_id = ?").bind(id),
        env.DB.prepare("DELETE FROM roles WHERE company_id = ?").bind(id),
        env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(id),
        env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(id),
      ]);
    } catch {
      // limpeza best-effort
    }
  }
}

describe("37: configurações em estado limpo (projeção de defaults + operação)", () => {
  let admin: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupCompanies();
    admin = await setupAdmin();
    await cleanCompanySettings(DEFAULT_COMPANY_ID);
  });

  afterEach(async () => {
    await env.DB.prepare("DELETE FROM settings WHERE company_id = ? AND key = 'teste.extra'")
      .bind(DEFAULT_COMPANY_ID)
      .run();
    await cleanupCompanies();
    await resetDatabase();
  });

  it("GET /api/settings projeta todo o catálogo com defaults de runtime sem gravar no banco", async () => {
    // Chaves COM linha no banco têm de devolver o valor exato gravado (não o
    // default projetado), inclusive depois do merge do catálogo.
    const ts = "2026-12-30T13:00:00.000Z";
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE settings SET value = ?, description = 'Endereço institucional (documentos)', updated_at = ? WHERE company_id = ? AND key = 'company.address'`,
      ).bind("Rua Teste, 270 – São Paulo/SP", ts, DEFAULT_COMPANY_ID),
      env.DB.prepare(
        `UPDATE settings SET value = ?, description = 'CNPJ da empresa/instituição (documentos)', updated_at = ? WHERE company_id = ? AND key = 'company.cnpj'`,
      ).bind("29.403.100/0003-02", ts, DEFAULT_COMPANY_ID),
      env.DB.prepare(
        `UPDATE settings SET value = ?, description = 'Razão social da empresa/instituição (documentos)', updated_at = ? WHERE company_id = ? AND key = 'company.legal_name'`,
      ).bind("CorpServices Participação e serviços LTDA", ts, DEFAULT_COMPANY_ID),
      env.DB.prepare(
        `UPDATE settings SET value = ?, description = 'E-mail institucional (documentos)', updated_at = ? WHERE company_id = ? AND key = 'company.email'`,
      ).bind("allanlima@corpservices.com.br", ts, DEFAULT_COMPANY_ID),
    ]);
    const before = await snapshotSettings(DEFAULT_COMPANY_ID);
    const storedKeys = new Set(before.map((row) => row.key));

    const response = await admin.api.get<{
      items: Array<{
        key: string;
        value: string;
        hasValue: boolean;
        secret: boolean;
        description: string | null;
        definition: (typeof SETTINGS_CATALOG)[number] | null;
        updatedAt: string;
        updatedBy: string | null;
      }>;
    }>("/api/settings");
    expect(response.status).toBe(200);

    const catalogKeys = SETTINGS_CATALOG.map((item) => item.key);
    const itemKeys = response.body.items.map((item) => item.key);
    expect([...itemKeys].sort()).toEqual([...catalogKeys].sort());
    // 0.31.3: catálogo com 26 chaves — `company.name` saiu do catálogo
    // editável e segue na tabela como dado interno (não aparece no GET).
    expect(itemKeys.length).toBe(26);
    expect(itemKeys).toEqual([...itemKeys].sort()); // ordem BINARY por chave
    expect(response.body.items.every((item) => item.definition !== null)).toBe(true);
    expect(itemKeys).not.toContain("company.name");
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = ? AND key = 'company.name'",
        [DEFAULT_COMPANY_ID],
      ))?.value,
    ).toBe("Empresa Teste");

    for (const item of response.body.items) {
      if (storedKeys.has(item.key)) continue;
      expect(item.value, `default de ${item.key}`).toBe(CATALOG_DEFAULT_VALUE[item.key] ?? "");
      expect(item.hasValue).toBe(false);
      expect(item.updatedAt).toBe("");
      expect(item.updatedBy).toBeNull();
    }

    const byKey = new Map(response.body.items.map((item) => [item.key, item]));
    // Valores reais de chaves existentes no banco passam intactos pelo merge.
    expect(byKey.get("company.address")).toMatchObject({
      value: "Rua Teste, 270 – São Paulo/SP",
      hasValue: true,
      updatedAt: ts,
    });
    expect(byKey.get("company.cnpj")).toMatchObject({
      value: "29.403.100/0003-02",
      hasValue: true,
    });
    expect(byKey.get("company.legal_name")?.value).toBe("CorpServices Participação e serviços LTDA");
    expect(byKey.get("company.email")?.value).toBe("allanlima@corpservices.com.br");
    expect(byKey.get("ui.theme")?.value).toBe("classico");
    expect(byKey.get("company.timezone")?.value).toBe("America/Sao_Paulo");
    expect(byKey.get("stock.allow_negative")?.value).toBe("false");
    expect(byKey.get("stock.low_stock_scope")?.value).toBe("per_location");
    expect(byKey.get("consumption.periodicity")?.value).toBe("weekly");
    expect(byKey.get("inventory.periodicity")?.value).toBe("monthly");
    expect(byKey.get("purchases.require_approval")?.value).toBe("true");
    expect(byKey.get("mail.enabled")?.value).toBe("false");
    expect(byKey.get("mail.provider")?.value).toBe("none");
    expect(byKey.get("attachments.max_bytes")?.value).toBe("20971520");
    expect(byKey.get("captcha.enabled")?.value).toBe("false");
    for (const secretKey of [
      "mail.api_key",
      "mail.gmail_app_password",
      "mail.relay_secret",
      "captcha.secret_key",
    ]) {
      expect(byKey.get(secretKey)?.secret).toBe(true);
      expect(byKey.get(secretKey)?.value).toBe("");
    }

    // Projeção é somente leitura: nenhuma linha foi criada ou alterada.
    const after = await snapshotSettings(DEFAULT_COMPANY_ID);
    expect(after).toEqual(before);
  });

  it("PATCH em lote com todas as chaves do catálogo cria as linhas ausentes (INSERT) e o GET seguinte reflete valores", async () => {
    const backup = await snapshotSettings(DEFAULT_COMPANY_ID);
    try {
      const values: Record<string, string> = {};
      for (const definition of SETTINGS_CATALOG) {
        values[definition.key] = patchValueFor(definition);
      }
      const patched = await admin.api.patch<{ ok: boolean; changes: unknown[] }>("/api/settings", {
        values,
      });
      expect(patched.status, JSON.stringify(patched.body)).toBe(200);
      expect(patched.body.changes.length).toBe(SETTINGS_CATALOG.length);

      // Todas as chaves do catálogo agora têm linha real no banco.
      const stored = await queryAll<{ key: string; value: string }>(
        "SELECT key, value FROM settings WHERE company_id = ? AND key IN (" +
          SETTINGS_CATALOG.map(() => "?").join(",") +
          ")",
        [DEFAULT_COMPANY_ID, ...SETTINGS_CATALOG.map((item) => item.key)],
      );
      expect(stored.length).toBe(SETTINGS_CATALOG.length);

      const after = await admin.api.get<{
        items: Array<{
          key: string;
          value: string;
          hasValue: boolean;
          secret: boolean;
          updatedAt: string;
          updatedBy: string | null;
        }>;
      }>("/api/settings");
      expect(after.status).toBe(200);
      const byKey = new Map(after.body.items.map((item) => [item.key, item]));
      for (const definition of SETTINGS_CATALOG) {
        const item = byKey.get(definition.key);
        assert(item, `chave ${definition.key} ausente no GET`);
        expect(item.hasValue, `${definition.key} deveria ter valor salvo`).toBe(true);
        expect(item.updatedAt.length, `${definition.key} updatedAt`).toBeGreaterThan(0);
        expect(item.updatedBy).toBe(admin.id);
        if (definition.secret) {
          expect(item.value).toBe("");
        } else {
          expect(item.value, `valor salvo de ${definition.key}`).toBe(
            definition.key === "brand.primary_color" ? "#0f766e" : values[definition.key],
          );
        }
      }
    } finally {
      await restoreSettings(DEFAULT_COMPANY_ID, backup);
    }
  });

  it("isolamento: PATCH na empresa A não afeta defaults nem valores da empresa B", async () => {
    // Empresa B mínima criada por SQL direto (settings próprios, sem as chaves do catálogo).
    const ts = "2026-01-01T00:00:00.000Z";
    const hashed = await hashPassword("SenhaEmpresaB#2026");
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
         VALUES ('cmp_b37', 'empresa-b37', 'Empresa B', 'Empresa B', 'active', 'standard', ?, ?)`,
      ).bind(ts, ts),
      env.DB.prepare(
        `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
         VALUES ('role_b37', 'cmp_b37', 'Administrador do sistema', 'admin', 'Acesso total', 1, 1, ?, ?)`,
      ).bind(ts, ts),
      ...ALL_PERMISSION_CODES.map((code) =>
        env.DB.prepare("INSERT INTO role_permissions (role_id, permission_code) VALUES ('role_b37', ?)").bind(code),
      ),
      env.DB.prepare(
        `INSERT INTO users
           (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
            is_active, must_change_password, is_platform_admin, created_at, updated_at)
         VALUES ('user_b37', 'cmp_b37', 'Admin B', 'admin@b37.test', ?, ?, ?, 'role_b37', 1, 0, 0, ?, ?)`,
      ).bind(hashed.hash, hashed.salt, hashed.iterations, ts, ts),
      env.DB.prepare(
        `INSERT INTO settings (company_id, key, value, description, updated_at)
         VALUES
           ('cmp_b37', 'company.name', 'Empresa B', 'Nome', ?),
           ('cmp_b37', 'company.timezone', 'America/Sao_Paulo', 'Fuso', ?),
           ('cmp_b37', 'stock.allow_negative', 'true', 'Permitir negativo', ?)`,
      ).bind(ts, ts, ts),
    ]);

    const apiB = await login("admin@b37.test", "SenhaEmpresaB#2026");
    const beforeB = await queryAll<{ key: string; value: string }>(
      "SELECT key, value FROM settings WHERE company_id = 'cmp_b37' ORDER BY key",
    );

    const patchA = await admin.api.patch("/api/settings", {
      values: { "company.trade_name": "Empresa A Nova", "stock.low_stock_scope": "global" },
    });
    expect(patchA.status).toBe(200);

    const listB = await apiB.get<{ items: Array<{ key: string; value: string; hasValue: boolean }> }>(
      "/api/settings",
    );
    expect(listB.status).toBe(200);
    const byKeyB = new Map(listB.body.items.map((item) => [item.key, item]));
    expect(byKeyB.get("stock.allow_negative")).toMatchObject({ value: "true", hasValue: true });
    expect(byKeyB.get("stock.low_stock_scope")).toMatchObject({
      value: "per_location",
      hasValue: false,
    });
    // `company.name` saiu do catálogo (0.31.3), mas o dado interno da B
    // continua intacto no banco e o PATCH de A não o toca.
    expect(byKeyB.has("company.name")).toBe(false);
    expect(byKeyB.get("company.trade_name")).toMatchObject({ value: "", hasValue: false });
    expect(
      (await queryOne<{ value: string }>(
        "SELECT value FROM settings WHERE company_id = 'cmp_b37' AND key = 'company.name'",
      ))?.value,
    ).toBe("Empresa B");
    expect(byKeyB.get("ui.theme")).toMatchObject({ value: "classico", hasValue: false });

    expect(
      await queryAll<{ key: string; value: string }>(
        "SELECT key, value FROM settings WHERE company_id = 'cmp_b37' ORDER BY key",
      ),
    ).toEqual(beforeB);
  });

  it("operação de uma empresa mínima com settings limpos/estrutura zerada: login, painéis, listas, chamado e e-mail desligado", async () => {
    const platform = await seedPlatformAdmin();
    const slug = `min-${Date.now().toString(36)}`;
    const adminEmail = `${slug}@facil.test`;
    const created = await platform.api.post<{
      company: { id: string };
      temporaryPassword: string | null;
      ids: { companyId: string };
    }>("/api/platform/companies", {
      slug,
      name: "Empresa Minima",
      admin: { name: "Admin Minimo", email: adminEmail },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const companyId = created.body.ids.companyId;
    const temp = created.body.temporaryPassword;
    assert(temp, "senha temporária ausente");

    const api = new Api();
    const logged = await api.post<{ app: { initialSetupRequired: boolean } }>("/api/auth/login", {
      email: adminEmail,
      password: temp,
    });
    expect(logged.status).toBe(200);
    expect(logged.body.app.initialSetupRequired).toBe(true);
    const changed = await api.post("/api/auth/change-password", {
      currentPassword: temp,
      newPassword: "SenhaEmpresaMinima#2026",
    });
    expect(changed.status).toBe(200);

    const me = await api.get<{ user: { permissions: string[] }; app: { initialSetupRequired: boolean } }>(
      "/api/auth/me",
    );
    expect(me.status).toBe(200);
    expect(me.body.user.permissions.length).toBe(ALL_PERMISSION_CODES.length);
    expect(me.body.app.initialSetupRequired).toBe(true);

    // Settings somente company.* (estado limpo): GET projeta o catálogo todo.
    const settings = await api.get<{
      items: Array<{ key: string; value: string; hasValue: boolean }>;
    }>("/api/settings");
    expect(settings.status).toBe(200);
    // 26 chaves do catálogo; `company.name` fica só como dado interno no banco.
    expect(settings.body.items.length).toBe(26);
    const byKey = new Map(settings.body.items.map((item) => [item.key, item]));
    expect(byKey.has("company.name")).toBe(false);
    expect(byKey.get("ui.theme")).toMatchObject({ value: "classico", hasValue: false });
    expect(byKey.get("mail.enabled")).toMatchObject({ value: "false", hasValue: false });
    expect(byKey.get("mail.provider")).toMatchObject({ value: "none", hasValue: false });
    expect(byKey.get("purchases.require_approval")).toMatchObject({ value: "true", hasValue: false });
    const stored = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM settings WHERE company_id = ?",
      [companyId],
    );
    expect(stored?.total).toBe(8); // apenas company.* — GET não gravou nada

    for (const path of [
      "/api/dashboard/summary",
      "/api/dashboard/alerts",
      "/api/tickets",
      "/api/workorders",
      "/api/purchases",
      "/api/catalog/products",
      "/api/stock",
    ]) {
      const response = await api.get(path);
      expect(response.status, path).toBe(200);
    }

    const roles = await api.get<{
      items: Array<{ code: string; permissions: string[] }>;
    }>("/api/users/roles");
    expect(roles.status).toBe(200);
    expect(roles.body.items).toHaveLength(1);
    expect(roles.body.items[0]?.code).toBe("admin");
    expect(roles.body.items[0]?.permissions.length).toBe(ALL_PERMISSION_CODES.length);

    // Criar chamado sem local/categoria cadastrados e com e-mail desligado.
    const ticket = await api.post<{ id: string }>("/api/tickets", {
      title: "Chamado com dados limpos",
    });
    expect(ticket.status, JSON.stringify(ticket.body)).toBe(201);

    // Canal público de suporte também não quebra com e-mail desligado.
    const anon = new Api();
    const support = await anon.post<{ id: string; token: string }>("/api/support/requests", {
      kind: "help",
      name: "Solicitante Teste",
      email: "solicitante@teste.local",
      sector: "Recepção",
      registration: "MAT-1",
      reason: "Teste com e-mail desligado.",
    });
    expect(support.status).toBe(201);
  });
});
