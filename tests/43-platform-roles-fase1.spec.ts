import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
 * 43: Fase 1 do Painel Plataforma (Facil 0.33.0, D-100/D-101).
 *
 * Cobre:
 *  - papéis fixos de operador em `cmp_platform` (owner/admin/support/reader) e
 *    matriz server-side por rota (GETs = qualquer staff; mutações de empresa/
 *    segurança = owner+admin; eliminar empresa e equipe = só owner);
 *  - operador reader/support 403 em mutação; tenant comum 403 em tudo;
 *  - trava D-101: empresa ATIVA → preview e DELETE 409 COMPANY_ACTIVE_PROTECTED
 *    sem apagar nada; empresa suspensa continua eliminando;
 *  - Empresa 360° só metadados (nunca conteúdo de ticket);
 *  - busca global com LIKE escapado;
 *  - equipe: criar operador (senha temporária 1x, nunca em auditoria), trocar
 *    papel/desativar (sessões encerradas), resetar senha; titular e própria
 *    conta protegidos; e-mail duplicado 409;
 *  - migration 0040 idempotente e promoção do titular para platform_owner.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const PLATFORM_COMPANY_ID = "cmp_platform";
const BASE_TS = "2026-01-01T00:00:00.000Z";
const PASSWORD = "OperadorSenha#2026";

const OWNER_EMAIL = "titular@facil.test";
const ADMIN_EMAIL = "gestao@facil.test";
const SUPPORT_EMAIL = "suporte@facil.test";
const READER_EMAIL = "leitor@facil.test";

interface RoleActor extends Actor {
  userId: string;
}

async function seedPlatformUser(
  id: string,
  email: string,
  roleId: string,
  name: string,
): Promise<RoleActor> {
  const hashed = await hashPassword(PASSWORD, 1000);
  await env.DB.prepare(
    `INSERT INTO users
       (id, company_id, name, email, password_hash, password_salt, password_iterations,
        role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 1, ?, ?)`,
  )
    .bind(id, PLATFORM_COMPANY_ID, name, email, hashed.hash, hashed.salt, hashed.iterations, roleId, BASE_TS, BASE_TS)
    .run();
  const api = await login(email, PASSWORD);
  return { api, id, userId: id, email, password: PASSWORD, name };
}

async function seedPlatformTeam(): Promise<{
  owner: RoleActor;
  admin: RoleActor;
  support: RoleActor;
  reader: RoleActor;
}> {
  // Migração 0040 pode ter promovido um e-mail de produção; os e-mails de teste são próprios.
  const owner = await seedPlatformUser("usr_plat_owner", OWNER_EMAIL, "role_platform_owner", "Titular Teste");
  const admin = await seedPlatformUser("usr_plat_admin", ADMIN_EMAIL, "role_platform_admin", "Gestao Teste");
  const support = await seedPlatformUser("usr_plat_support", SUPPORT_EMAIL, "role_platform_support", "Suporte Teste");
  const reader = await seedPlatformUser("usr_plat_reader", READER_EMAIL, "role_platform_reader", "Leitor Teste");
  return { owner, admin, support, reader };
}

let slugCounter = 0;
function uniqueSlug(prefix: string): string {
  slugCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${slugCounter}`;
}

/** Cria empresa cliente pelo endpoint real (e devolve id/slug). */
async function createCompany(
  actor: RoleActor,
  prefix: string,
  adminEmail?: string,
): Promise<{ id: string; slug: string }> {
  const slug = uniqueSlug(prefix);
  const created = await actor.api.post<{ company: { id: string; slug: string } }>(
    "/api/platform/companies",
    {
      slug,
      name: `Empresa ${slug}`,
      admin: { name: "Admin Cliente", email: adminEmail ?? `${slug}@facil.test` },
    },
  );
  assert(created.status === 201, `empresa ${slug}: ${created.status} ${JSON.stringify(created.body)}`);
  return created.body.company;
}

async function cleanupExtraCompanies(): Promise<void> {
  const rows = await queryAll<{ id: string }>(
    "SELECT id FROM companies WHERE id NOT IN (?, ?)",
    [DEFAULT_COMPANY_ID, PLATFORM_COMPANY_ID],
  );
  for (const { id } of rows) {
    // Ordem suficiente para os dados criados neste spec (empresa provisionada + ticket).
    const tables = [
      "audit_log",
      "tickets",
      "ticket_comments",
      "notifications",
      "sessions",
      "role_permissions",
      "users",
      "roles",
      "settings",
      "counters",
      "product_categories",
      "products",
      "uoms",
      "surveys",
    ];
    for (const table of tables) {
      try {
        await env.DB.prepare(`DELETE FROM ${table} WHERE company_id = ?`).bind(id).run();
      } catch {
        // tabela pode não existir / FK ainda ativa
      }
    }
    try {
      await env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(id).run();
    } catch {
      // best-effort
    }
  }
}

describe("43: Fase 1 — papéis da plataforma, equipe, 360°, busca e trava D-101", () => {
  let team: { owner: RoleActor; admin: RoleActor; support: RoleActor; reader: RoleActor };
  let tenantAdmin: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupExtraCompanies();
    team = await seedPlatformTeam();
    tenantAdmin = await setupAdmin();
  });

  afterEach(async () => {
    try {
      await resetDatabase();
    } catch {
      // best-effort
    }
    await cleanupExtraCompanies();
  });

  it("migration 0040: papéis fixos existem em cmp_platform e são idempotentes", async () => {
    const roles = await queryAll<{ code: string; id: string }>(
      "SELECT code, id FROM roles WHERE company_id = ? ORDER BY code",
      [PLATFORM_COMPANY_ID],
    );
    expect(roles.map((r) => r.code)).toEqual([
      "platform_admin",
      "platform_owner",
      "platform_reader",
      "platform_support",
    ]);

    // Reaplicar os INSERTs da migration (OR IGNORE) não duplica nem falha.
    await env.DB.batch([
      env.DB.prepare(
        `INSERT OR IGNORE INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
         VALUES ('role_platform_owner', 'cmp_platform', 'Titular da Plataforma', 'platform_owner', 'x', 1, 1, ?, ?)`,
      ).bind(BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT OR IGNORE INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
         VALUES ('role_platform_support', 'cmp_platform', 'Suporte da Plataforma', 'platform_support', 'x', 1, 1, ?, ?)`,
      ).bind(BASE_TS, BASE_TS),
    ]);
    const count = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM roles WHERE company_id = ? AND code IN ('platform_owner','platform_admin','platform_support','platform_reader')",
      [PLATFORM_COMPANY_ID],
    );
    expect(count?.total).toBe(4);
  });

  it("papéis: owner+admin mutam; support/reader recebem 403; tenant comum 403 em tudo", async () => {
    const company = await createCompany(team.owner, "papeis");
    const id = company.id;

    // GETs de plataforma: qualquer staff (inclusive reader) lê.
    for (const actor of [team.owner, team.admin, team.support, team.reader]) {
      expect((await actor.api.get("/api/platform/companies")).status).toBe(200);
      expect((await actor.api.get("/api/platform/overview")).status).toBe(200);
      expect((await actor.api.get("/api/platform/search?q=empresa")).status).toBe(200);
      expect((await actor.api.get(`/api/platform/companies/${id}/detail`)).status).toBe(200);
      expect((await actor.api.get("/api/platform/audit")).status).toBe(200);
      expect((await actor.api.get("/api/platform/security/blocked-logins")).status).toBe(200);
    }

    // Mutações de empresa/segurança: support e reader → 403 + auditoria de negação.
    const mutations: Array<{ method: string; path: string; body: unknown }> = [
      {
        method: "POST",
        path: "/api/platform/companies",
        body: {
          slug: uniqueSlug("negado"),
          name: "Negado",
          admin: { name: "Admin", email: `${uniqueSlug("neg")}@facil.test` },
        },
      },
      { method: "PATCH", path: `/api/platform/companies/${id}/status`, body: { status: "suspended", reason: "Teste" } },
      { method: "GET", path: `/api/platform/companies/${id}/export?reason=Teste`, body: undefined },
      { method: "POST", path: "/api/platform/security/reset-login-throttle", body: { email: "x@facil.test" } },
      { method: "POST", path: "/api/platform/security/reset-user-password", body: { email: "x@facil.test" } },
    ];
    for (const actor of [team.support, team.reader]) {
      for (const mutation of mutations) {
        const response = await actor.api.request(mutation.method, mutation.path, { body: mutation.body });
        expect(response.status).toBe(403);
      }
      // Eliminar empresa: só owner (support/reader também 403).
      const del = await actor.api.request("DELETE", `/api/platform/companies/${id}`, {
        body: { confirmSlug: company.slug, expectedTotalRows: 0, confirmPhrase: "ELIMINAR", reason: "Teste" },
      });
      expect(del.status).toBe(403);
      // Equipe: só owner.
      expect((await actor.api.get("/api/platform/operators")).status).toBe(403);
    }

    const denials = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM audit_log WHERE company_id = ? AND action = 'platform_role_denied'",
      [PLATFORM_COMPANY_ID],
    );
    expect(denials?.total).toBeGreaterThanOrEqual(12);

    // Admin muta (empresa + segurança), mas NÃO elimina nem gerencia equipe.
    const adminStatus = await team.admin.api.patch(`/api/platform/companies/${id}/status`, {
      status: "suspended",
      reason: "Suspensão pela gestão",
    });
    expect(adminStatus.status).toBe(200);
    expect((await team.admin.api.get("/api/platform/operators")).status).toBe(403);
    const adminDelete = await team.admin.api.request("DELETE", `/api/platform/companies/${id}`, {
      body: { confirmSlug: company.slug, expectedTotalRows: 0, confirmPhrase: "ELIMINAR", reason: "Teste" },
    });
    expect(adminDelete.status).toBe(403);

    // Tenant comum: 403 em tudo de plataforma (e a empresa dele segue intacta).
    for (const path of [
      "/api/platform/companies",
      "/api/platform/overview",
      "/api/platform/search?q=abc",
      `/api/platform/companies/${id}/detail`,
      "/api/platform/operators",
      "/api/platform/audit",
    ]) {
      expect((await tenantAdmin.api.get(path)).status).toBe(403);
    }
    expect((await tenantAdmin.api.post("/api/platform/companies", {})).status).toBe(403);
    expect((await new Api().get("/api/platform/overview")).status).toBe(401);
  });

  it("trava D-101: empresa ativa → preview e DELETE 409 COMPANY_ACTIVE_PROTECTED com dados intactos; suspensa elimina", async () => {
    const company = await createCompany(team.owner, "d101");

    const previewActive = await team.owner.api.get(`/api/platform/companies/${company.id}/deletion-preview`);
    expect(previewActive.status).toBe(409);
    const previewBody = previewActive.body as { error?: { code?: string; message?: string } };
    expect(previewBody.error?.code).toBe("COMPANY_ACTIVE_PROTECTED");
    expect(previewBody.error?.message).toBe(
      "Empresa ativa em uso não pode ser removida. Suspenda a empresa, exporte os dados e conclua a janela de desligamento antes de eliminar.",
    );

    const delActive = await team.owner.api.request("DELETE", `/api/platform/companies/${company.id}`, {
      body: { confirmSlug: company.slug, expectedTotalRows: 0, confirmPhrase: "ELIMINAR", reason: "Tentativa em ativa" },
    });
    expect(delActive.status).toBe(409);
    expect((delActive.body as { error?: { code?: string } }).error?.code).toBe("COMPANY_ACTIVE_PROTECTED");
    const still = await queryOne<{ status: string }>("SELECT status FROM companies WHERE id = ?", [company.id]);
    expect(still?.status).toBe("active");
    const users = await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM users WHERE company_id = ?", [
      company.id,
    ]);
    expect((users?.total ?? 0) > 0).toBe(true);

    // Suspender → exportar (motivo obrigatório) → eliminar.
    const suspend = await team.owner.api.patch(`/api/platform/companies/${company.id}/status`, {
      status: "suspended",
      reason: "Desligamento do cliente",
    });
    expect(suspend.status).toBe(200);
    const noReasonExport = await team.owner.api.get(`/api/platform/companies/${company.id}/export`);
    expect(noReasonExport.status).toBe(400);
    const exportOk = await team.owner.api.fetchRaw(
      "GET",
      `/api/platform/companies/${company.id}/export?reason=Desligamento`,
    );
    expect(exportOk.status).toBe(200);

    const preview = await team.owner.api.get<{ totalRows: number }>(
      `/api/platform/companies/${company.id}/deletion-preview`,
    );
    expect(preview.status).toBe(200);
    const delSuspended = await team.owner.api.request<{ deleted: boolean }>(
      "DELETE",
      `/api/platform/companies/${company.id}`,
      {
        body: {
          confirmSlug: company.slug,
          expectedTotalRows: preview.body.totalRows,
          confirmPhrase: "ELIMINAR",
          reason: "Cliente desligado e dados exportados",
        },
      },
    );
    expect(delSuspended.status).toBe(200);
    expect(delSuspended.body.deleted).toBe(true);
  });

  it("Empresa 360° devolve só metadados (sem conteúdo de ticket) e busca escapa curingas", async () => {
    const company = await createCompany(team.owner, "meta");
    // Cliente real: usa a senha temporária? O provisionamento devolve temporaryPassword.
    const slug = company.slug;
    const created = await team.owner.api.post<{ temporaryPassword?: string }>("/api/platform/companies", {
      slug: uniqueSlug("copia"),
      name: "Empresa Sem Ticket",
      admin: { name: "Admin", email: `${uniqueSlug("copia")}@facil.test` },
    });
    expect(created.status).toBe(201);

    // Semeia ticket direto no banco da empresa: o 360° NÃO pode devolver o título.
    const ticketId = `tkt_${Date.now()}`;
    const requester = await queryOne<{ id: string }>(
      "SELECT id FROM users WHERE company_id = ? LIMIT 1",
      [company.id],
    );
    assert(requester, "usuário da empresa deve existir");
    await env.DB.prepare(
      `INSERT INTO tickets (id, company_id, code, title, description, requester_id, created_at, updated_at)
       VALUES (?, ?, 'TCK-2026-999999', 'SEGREDO DO CLIENTE', 'descrição interna', ?, ?, ?)`,
    )
      .bind(ticketId, company.id, requester.id, BASE_TS, BASE_TS)
      .run();

    const detail = await team.reader.api.get<Record<string, unknown>>(`/api/platform/companies/${company.id}/detail`);
    expect(detail.status).toBe(200);
    const raw = JSON.stringify(detail.body);
    expect(raw).not.toContain("SEGREDO DO CLIENTE");
    expect(raw).not.toContain("descrição interna");
    const data = detail.body as {
      company: { id: string; slug: string; timezone: string };
      users: { total: number; active: number; admins: number };
      lastLoginAt: string | null;
      blockedNow: unknown[];
      storage: { attachmentsCount: number; bytes: number };
      lifecycle: unknown[];
      lgpd: unknown[];
    };
    expect(data.company.id).toBe(company.id);
    expect(data.company.timezone).toBeTruthy();
    expect(data.users.total).toBeGreaterThanOrEqual(1);
    expect(data.users.admins).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(data.blockedNow)).toBe(true);
    expect(data.storage).toEqual({ attachmentsCount: 0, bytes: 0 });
    expect(Array.isArray(data.lifecycle)).toBe(true);
    expect(Array.isArray(data.lgpd)).toBe(true);

    // 360 recusa cmp_platform (400) e inexistente (404).
    expect((await team.owner.api.get(`/api/platform/companies/${PLATFORM_COMPANY_ID}/detail`)).status).toBe(400);
    expect((await team.owner.api.get("/api/platform/companies/cmp_inexistente/detail")).status).toBe(404);

    // Busca: termo curto 400; curingas escapados (%%% não traz tudo).
    expect((await team.owner.api.get("/api/platform/search?q=a")).status).toBe(400);
    const wildcard = await team.owner.api.get<{ companies: unknown[]; users: unknown[] }>(
      "/api/platform/search?q=%%%",
    );
    expect(wildcard.status).toBe(200);
    expect(wildcard.body.companies.length).toBe(0);
    const found = await team.owner.api.get<{ companies: Array<{ id: string }> }>(
      `/api/platform/search?q=${encodeURIComponent(slug)}`,
    );
    expect(found.status).toBe(200);
    expect(found.body.companies.some((item) => item.id === company.id)).toBe(true);
  });

  it("equipe: só owner cria/edita/reseta; senha temporária 1x fora da auditoria; protege titular e própria conta", async () => {
    expect((await team.admin.api.post("/api/platform/operators", { name: "X", email: "x@facil.test", roleCode: "support" })).status).toBe(403);

    const created = await team.owner.api.post<{
      operator: { id: string; email: string; roleCode: string; isActive: boolean };
      temporaryPassword: string;
    }>("/api/platform/operators", {
      name: "Novo Suporte",
      email: "novo.suporte@facil.test",
      roleCode: "support",
    });
    expect(created.status).toBe(201);
    expect(created.body.operator.roleCode).toBe("platform_support");
    expect(created.body.temporaryPassword).toMatch(/^Pl-/);
    const tempPassword = created.body.temporaryPassword;
    const newId = created.body.operator.id;

    // Senha temporária nunca aparece em auditoria.
    const auditRaw = await queryAll<{ after_json: string | null; reason: string | null; entity_id: string | null }>(
      "SELECT after_json, reason, entity_id FROM audit_log WHERE company_id = ?",
      [PLATFORM_COMPANY_ID],
    );
    expect(JSON.stringify(auditRaw)).not.toContain(tempPassword);

    // E-mail duplicado → 409.
    const dup = await team.owner.api.post("/api/platform/operators", {
      name: "Duplicado",
      email: "novo.suporte@facil.test",
      roleCode: "reader",
    });
    expect(dup.status).toBe(409);

    // O operador criado entra no Facil com a senha temporária (mustChangePassword).
    const loginNovo = await new Api().post<{ token?: string; user?: { mustChangePassword?: boolean; roleCode?: string } }>(
      "/api/auth/login",
      { email: "novo.suporte@facil.test", password: tempPassword, mobile: true },
    );
    expect(loginNovo.status).toBe(200);
    expect(loginNovo.body.user?.mustChangePassword).toBe(true);
    expect(loginNovo.body.user?.roleCode).toBe("platform_support");

    // Troca a papel para reader, desativa e reativa; desativar encerra sessões.
    const patch = await team.owner.api.patch<{ operator: { roleCode: string; isActive: boolean } }>(
      `/api/platform/operators/${newId}`,
      { roleCode: "reader", isActive: false },
    );
    expect(patch.status).toBe(200);
    expect(patch.body.operator.roleCode).toBe("platform_reader");
    expect(patch.body.operator.isActive).toBe(false);

    // Reset de senha: nova temporária 1x, sessões encerradas.
    const reset = await team.owner.api.post<{ ok: boolean; temporaryPassword: string }>(
      `/api/platform/operators/${newId}/reset-password`,
    );
    expect(reset.status).toBe(200);
    expect(reset.body.temporaryPassword).toMatch(/^Pl-/);
    expect(reset.body.temporaryPassword).not.toBe(tempPassword);

    // Titular e própria conta protegidos.
    expect((await team.owner.api.patch("/api/platform/operators/usr_plat_owner", { roleCode: "reader" })).status).toBe(403);
    expect((await team.owner.api.patch("/api/platform/operators/usr_plat_owner", { isActive: false })).status).toBe(403);
    expect((await team.owner.api.post("/api/platform/operators/usr_plat_owner/reset-password")).status).toBe(403);
    expect((await team.owner.api.patch(`/api/platform/operators/${team.owner.userId}`, { isActive: false })).status).toBe(403);

    // Lista de operadores: só owner; nunca expõe hash.
    const list = await team.owner.api.get<{ items: Array<Record<string, unknown>> }>("/api/platform/operators");
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body)).not.toContain("password_hash");
    expect(list.body.items.some((item) => item.email === OWNER_EMAIL && item.roleCode === "platform_owner")).toBe(true);
  });

  it("overview agrega contagens da plataforma", async () => {
    const company = await createCompany(team.owner, "kpi");
    const overview = await team.reader.api.get<{
      companiesTotal: number;
      companiesActive: number;
      companiesSuspended: number;
      companiesNew30d: number;
      usersTotal: number;
      usersActive: number;
      blockedNow: number;
      storageBytesTotal: number;
    }>("/api/platform/overview");
    expect(overview.status).toBe(200);
    expect(overview.body.companiesTotal).toBeGreaterThanOrEqual(1);
    expect(overview.body.companiesActive).toBeGreaterThanOrEqual(1);
    expect(overview.body.companiesNew30d).toBeGreaterThanOrEqual(1);
    expect(overview.body.usersTotal).toBeGreaterThanOrEqual(2);
    expect(overview.body.blockedNow).toBe(0);
    expect(overview.body.storageBytesTotal).toBeGreaterThanOrEqual(0);
    await team.owner.api.patch(`/api/platform/companies/${company.id}/status`, {
      status: "suspended",
      reason: "KPI suspensa",
    });
    const after = await team.reader.api.get<{ companiesSuspended: number }>("/api/platform/overview");
    expect(after.body.companiesSuspended).toBeGreaterThanOrEqual(1);
  });
});
