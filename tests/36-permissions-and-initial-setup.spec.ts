import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ALL_PERMISSION_CODES } from "../src/shared/permissions";
import { hashPassword } from "../src/worker/util";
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
 * 36: release 0.31.0 — reconciliação legal.* (migration 0039), perfil
 * Administrador 100% editável, provisão mínima de empresas e assistente de
 * primeira configuração (`setup.completed_at`, uma vez por empresa).
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const PLATFORM_COMPANY_ID = "cmp_platform";
const PLATFORM_EMAIL = "plataforma@facil.test";
const PLATFORM_PASSWORD = "PlataformaAdmin#2026";
const PLATFORM_USER_ID = "user_platform_test";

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

async function cleanupExtraCompanies(): Promise<void> {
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
          "DELETE FROM user_location_scopes WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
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

interface ProvisionedB {
  companyId: string;
  adminEmail: string;
  adminUserId: string;
  api: Api;
}

const B_PASSWORD = "SenhaGama#2026";

async function provisionB(platform: Actor, slug: string, adminEmail: string): Promise<ProvisionedB> {
  const created = await platform.api.post<{
    created: boolean;
    company: { id: string };
    temporaryPassword: string | null;
    ids: { companyId: string; adminUserId: string | null };
  }>("/api/platform/companies", {
    slug,
    name: "Empresa Gama",
    admin: { name: "Admin Gama", email: adminEmail },
  });
  assert(created.status === 201, `provisionar: ${created.status} ${JSON.stringify(created.body)}`);
  const temp = created.body.temporaryPassword;
  assert(temp, "senha temporaria ausente");
  const api = new Api();
  const logged = await api.post<{ app: { initialSetupRequired?: boolean } }>("/api/auth/login", {
    email: adminEmail,
    password: temp,
  });
  assert(logged.status === 200, "login admin provisionado falhou");
  expect(logged.body.app.initialSetupRequired).toBe(true);
  const changed = await api.post("/api/auth/change-password", {
    currentPassword: temp,
    newPassword: B_PASSWORD,
  });
  assert(changed.status === 200, "troca de senha falhou");
  return {
    companyId: created.body.company.id,
    adminEmail,
    adminUserId: created.body.ids.adminUserId ?? "",
    api,
  };
}

describe("36: permissões legal.*, admin editável, provisão mínima e configuração inicial", () => {
  let adminA: Actor;
  let platform: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupExtraCompanies();
    adminA = await setupAdmin();
    platform = await seedPlatformAdmin();
  });

  afterEach(async () => {
    await cleanupExtraCompanies();
    await resetDatabase();
  });

  it("0039 reconcilia legal.view/legal.manage (71 permissões) e um perfil não-admin recebe e usa as permissões", async () => {
    const total = await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM permissions");
    expect(total?.total).toBe(ALL_PERMISSION_CODES.length);
    expect(ALL_PERMISSION_CODES.length).toBe(71);
    const legalRows = await queryAll<{ code: string; description: string }>(
      "SELECT code, description FROM permissions WHERE code LIKE 'legal.%' ORDER BY code",
    );
    expect(legalRows.map((row) => row.code)).toEqual(["legal.manage", "legal.view"]);
    expect(legalRows.every((row) => row.description.includes("legais"))).toBe(true);

    // Admin cria um perfil comum e concede legal.view/legal.manage (antes era
    // impossível: as linhas não existiam em `permissions` e a FK recusava).
    const role = await adminA.api.post<{ id: string }>("/api/users/roles", {
      name: "Operador Legal",
      code: "legal_user",
    });
    expect(role.status).toBe(201);
    const granted = await adminA.api.put(`/api/users/roles/${role.body.id}/permissions`, {
      permissions: ["legal.view", "legal.manage"],
    });
    expect(granted.status, JSON.stringify(granted.body)).toBe(200);
    const stored = await queryAll<{ permission_code: string }>(
      "SELECT permission_code FROM role_permissions WHERE role_id = ? ORDER BY permission_code",
      [role.body.id],
    );
    expect(stored.map((row) => row.permission_code)).toEqual(["legal.manage", "legal.view"]);

    const user = await adminA.api.post<{ id: string }>("/api/users/users", {
      name: "Operador Legal",
      email: "legal@facil.test",
      roleId: role.body.id,
      password: "AcessoRestrito#2026",
      mustChangePassword: false,
    });
    expect(user.status, JSON.stringify(user.body)).toBe(201);
    const api = await login("legal@facil.test", "AcessoRestrito#2026");
    const me = await api.get<{ user: { permissions: string[] } }>("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.permissions).toEqual(
      expect.arrayContaining(["legal.view", "legal.manage"]),
    );

    const catalog = await api.get<{ items: unknown[] }>("/api/legal/bases/catalog");
    expect(catalog.status).toBe(200);
    const operations = await api.get("/api/legal/operations");
    expect(operations.status).toBe(200);
  });

  it("perfil Administrador: 100% das permissões, PUT editável (200) com guarda de users.permissions (400)", async () => {
    const roles = await adminA.api.get<{
      items: Array<{ id: string; code: string; permissions: string[]; name: string }>;
    }>("/api/users/roles");
    expect(roles.status).toBe(200);
    const adminRole = roles.body.items.find((role) => role.code === "admin");
    assert(adminRole, "role admin ausente");
    expect(adminRole.permissions.length).toBe(ALL_PERMISSION_CODES.length);

    // Remove uma permissão operacional: 200 e persiste.
    const withoutStockAdjust = adminRole.permissions.filter((code) => code !== "stock.adjust");
    const removed = await adminA.api.put(`/api/users/roles/${adminRole.id}/permissions`, {
      permissions: withoutStockAdjust,
    });
    expect(removed.status, JSON.stringify(removed.body)).toBe(200);
    const afterRemove = await queryAll<{ permission_code: string }>(
      "SELECT permission_code FROM role_permissions WHERE role_id = ?",
      [adminRole.id],
    );
    expect(afterRemove.length).toBe(ALL_PERMISSION_CODES.length - 1);
    expect(afterRemove.some((row) => row.permission_code === "stock.adjust")).toBe(false);

    // Tentar remover users.permissions -> 400 e a permissão continua salva.
    const withoutPermissionsManage = withoutStockAdjust.filter((code) => code !== "users.permissions");
    const blocked = await adminA.api.put<{ error?: { code?: string; message?: string } }>(
      `/api/users/roles/${adminRole.id}/permissions`,
      { permissions: withoutPermissionsManage },
    );
    expect(blocked.status).toBe(400);
    expect(blocked.body.error?.code).toBe("BAD_REQUEST");
    const keep = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM role_permissions WHERE role_id = ? AND permission_code = 'users.permissions'",
      [adminRole.id],
    );
    expect(keep?.total).toBe(1);

    // Nome/descrição do Admin editáveis; desativar ou trocar o código -> 400.
    const renamed = await adminA.api.patch(`/api/users/roles/${adminRole.id}`, {
      name: "Administrador Geral",
      description: "Acesso total",
    });
    expect(renamed.status).toBe(200);
    const deactivate = await adminA.api.patch(`/api/users/roles/${adminRole.id}`, { isActive: false });
    expect(deactivate.status).toBe(400);
    const changeCode = await adminA.api.patch(`/api/users/roles/${adminRole.id}`, { code: "outro" });
    expect(changeCode.status).toBe(400);
  });

  it("provisão mínima + assistente de primeira configuração único por empresa", async () => {
    const slug = `gama-${Date.now().toString(36)}`;
    const adminEmail = `${slug}@facil.test`;
    const company = await provisionB(platform, slug, adminEmail);

    // /me do admin da empresa nova: assistente pendente.
    const meBefore = await company.api.get<{ app: { initialSetupRequired: boolean; companyName: string } }>(
      "/api/auth/me",
    );
    expect(meBefore.status).toBe(200);
    expect(meBefore.body.app.initialSetupRequired).toBe(true);
    expect(meBefore.body.app.companyName).toBe("Empresa Gama");

    // Empresa nasce mínima: 1 perfil admin com 71 permissões, zero seed de
    // estrutura/categorias/referência e settings apenas company.*.
    const roles = await queryAll<{ id: string; code: string; name: string }>(
      "SELECT id, code, name FROM roles WHERE company_id = ?",
      [company.companyId],
    );
    expect(roles).toHaveLength(1);
    expect(roles[0]).toMatchObject({ code: "admin", name: "Administrador do sistema" });
    const roleId = roles[0]?.id as string;
    const perms = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM role_permissions WHERE role_id = ?",
      [roleId],
    );
    expect(perms?.total).toBe(ALL_PERMISSION_CODES.length);
    for (const table of [
      "units",
      "locations",
      "location_types",
      "ticket_categories",
      "product_categories",
      "asset_categories",
      "uoms",
      "payment_methods",
      "legal_bases",
    ]) {
      const count = await queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM ${table} WHERE company_id = ?`,
        [company.companyId],
      );
      expect(count?.total, `${table} deveria nascer vazia`).toBe(0);
    }
    const settingsKeys = await queryAll<{ key: string }>(
      "SELECT key FROM settings WHERE company_id = ? ORDER BY key",
      [company.companyId],
    );
    expect(settingsKeys.map((row) => row.key).every((key) => key.startsWith("company."))).toBe(true);
    expect(settingsKeys.length).toBe(8);

    // Usuário comum sem settings.manage recebe 403 ao tentar concluir.
    const basicRole = await company.api.post<{ id: string }>("/api/users/roles", {
      name: "Basico",
      code: "basico",
    });
    expect(basicRole.status).toBe(201);
    const basicPerms = await company.api.put(`/api/users/roles/${basicRole.body.id}/permissions`, {
      permissions: ["dashboard.view"],
    });
    expect(basicPerms.status).toBe(200);
    const basicUser = await company.api.post("/api/users/users", {
      name: "Usuario Basico",
      email: `basico-${slug}@facil.test`,
      roleId: basicRole.body.id,
      password: "SenhaBasica#2026",
      mustChangePassword: false,
    });
    expect(basicUser.status, JSON.stringify(basicUser.body)).toBe(201);
    const basicApi = await login(`basico-${slug}@facil.test`, "SenhaBasica#2026");
    const denied = await basicApi.post("/api/settings/complete-initial-setup", {});
    expect(denied.status).toBe(403);

    // Admin conclui: 200, grava setup.completed_at, /me passa a false.
    const completed = await company.api.post<{ ok: boolean; initialSetupCompleted: boolean }>(
      "/api/settings/complete-initial-setup",
      {},
    );
    expect(completed.status).toBe(200);
    expect(completed.body).toEqual({ ok: true, initialSetupCompleted: true });
    const flagRow = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'setup.completed_at'",
      [company.companyId],
    );
    expect(flagRow?.value).toBeTruthy();
    const meAfter = await company.api.get<{ app: { initialSetupRequired: boolean } }>("/api/auth/me");
    expect(meAfter.body.app.initialSetupRequired).toBe(false);

    // Idempotente e imutável: segunda chamada não reescreve a data.
    await env.DB.prepare(
      "UPDATE settings SET value = '2026-01-01T00:00:00.000Z' WHERE company_id = ? AND key = 'setup.completed_at'",
    )
      .bind(company.companyId)
      .run();
    const again = await company.api.post("/api/settings/complete-initial-setup", {});
    expect(again.status).toBe(200);
    const kept = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'setup.completed_at'",
      [company.companyId],
    );
    expect(kept?.value).toBe("2026-01-01T00:00:00.000Z");

    // Isolamento: concluir na empresa nova não altera a empresa padrão.
    const meA = await adminA.api.get<{ app: { initialSetupRequired: boolean } }>("/api/auth/me");
    expect(meA.status).toBe(200);
    expect(meA.body.app.initialSetupRequired).toBe(true);
  });
});
