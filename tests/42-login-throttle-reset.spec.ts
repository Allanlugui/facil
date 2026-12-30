import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/worker/util";
import { Api, assert, login, queryOne, resetDatabase, setupAdmin, type Actor } from "./helpers";

/**
 * 42: Desbloqueios e resets auditados de segurança (release 0.32.0).
 *
 * Cobre as rotas de plataforma de `src/worker/routes/platform.ts`:
 *  - `POST /api/platform/security/reset-login-throttle` (só admin, sem apagar auditoria);
 *  - `GET  /api/platform/security/blocked-logins` (quem está bloqueado agora);
 *  - `POST /api/platform/security/reset-user-password` (senha temporária 1x de admin);
 *  - `GET  /api/platform/security/find-admin` (busca de admin por e-mail);
 * e a contagem do bloqueio de login do Facil (10 falhas / 15 min) que passa a
 * respeitar o último evento `login_throttle_reset` gravado na empresa do usuário.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const PLATFORM_COMPANY_ID = "cmp_platform";
const PLATFORM_EMAIL = "plataforma@facil.test";
const PLATFORM_PASSWORD = "PlataformaAdmin#2026";
const PLATFORM_USER_ID = "user_platform_test";

const COMPANY_B_ID = "cmp_teste_b";
const ROLE_B_ID = "role_admin_b";
const USER_A_ID = "user_throttle_a";
const USER_A_EMAIL = "cliente-a@facil.test";
const USER_A_PASSWORD = "ClienteThrottleA#2026";
const USER_B_ID = "user_throttle_b";
const USER_B_EMAIL = "cliente-b@facil.test";
const USER_B_PASSWORD = "ClienteThrottleB#2026";
/** Usuário comum (não-admin) da empresa padrão: perfil de referência `stock_keeper`. */
const USER_C_ID = "user_throttle_c";
const USER_C_EMAIL = "cliente-c@facil.test";
const USER_C_PASSWORD = "ClienteThrottleC#2026";
const ROLE_C_ID = "role_stock";
const BASE_TS = "2026-01-01T00:00:00.000Z";

const RESET_THROTTLE_PATH = "/api/platform/security/reset-login-throttle";
const BLOCKED_LOGINS_PATH = "/api/platform/security/blocked-logins";
const RESET_PASSWORD_PATH = "/api/platform/security/reset-user-password";
const FIND_ADMIN_PATH = "/api/platform/security/find-admin";
const LOGIN_PATH = "/api/auth/login";

/** Remove tudo o que pertence à empresa B de teste. */
async function cleanupCompanyB(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM counters WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id = ?)")
      .bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM roles WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM users WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(COMPANY_B_ID),
  ]);
}

/** Conta as linhas de auditoria de um usuário por módulo e ação. */
async function countAudit(module: string, action: string, companyId: string, entityId: string): Promise<number> {
  const row = await queryOne<{ total: number }>(
    `SELECT COUNT(*) AS total FROM audit_log
      WHERE company_id = ? AND module = ? AND action = ? AND entity_id = ?`,
    [companyId, module, action, entityId],
  );
  return row?.total ?? 0;
}

/** Cria a conta de plataforma fora de banda, como o script oficial. */
async function seedPlatformAdmin(): Promise<Actor> {
  const hashed = await hashPassword(PLATFORM_PASSWORD);
  const ts = "2026-12-27T00:00:00.000Z";
  await env.DB.prepare(
    `INSERT INTO users
       (id, company_id, name, email, password_hash, password_salt, password_iterations,
        role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
     VALUES (?, ?, 'Administrador da Plataforma', ?, ?, ?, ?, 'role_platform_admin', 1, 0, 1, ?, ?)`,
  )
    .bind(PLATFORM_USER_ID, PLATFORM_COMPANY_ID, PLATFORM_EMAIL, hashed.hash, hashed.salt, hashed.iterations, ts, ts)
    .run();
  const api = await login(PLATFORM_EMAIL, PLATFORM_PASSWORD);
  return { api, id: PLATFORM_USER_ID, email: PLATFORM_EMAIL, password: PLATFORM_PASSWORD, name: "Administrador da Plataforma" };
}

/**
 * Semeia a empresa B (admin de código `admin`, como a provisão real faz), o
 * admin A na empresa padrão e o usuário comum C (perfil `stock_keeper`).
 * Custo de hash baixo apenas nestes usuários de teste; o primeiro login bem
 * sucedido re-hasheia automaticamente para o custo padrão.
 */
async function seedFixtures(): Promise<void> {
  const hashedA = await hashPassword(USER_A_PASSWORD, 1000);
  const hashedB = await hashPassword(USER_B_PASSWORD, 1000);
  const hashedC = await hashPassword(USER_C_PASSWORD, 1000);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, 'teste-b', 'Empresa B', 'Empresa B', 'active', 'standard', ?, ?)`,
    ).bind(COMPANY_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       SELECT ?, ?, name, 'admin', 'Administrador da Empresa B', 0, 1, ?, ? FROM roles WHERE id = 'role_admin'`,
    ).bind(ROLE_B_ID, COMPANY_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO role_permissions (role_id, permission_code)
       SELECT ?, permission_code FROM role_permissions WHERE role_id = 'role_admin'`,
    ).bind(ROLE_B_ID),
    env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
          is_active, must_change_password, created_at, updated_at)
       VALUES (?, ?, 'Cliente A', ?, ?, ?, ?, 'role_admin', 1, 0, ?, ?)`,
    ).bind(USER_A_ID, DEFAULT_COMPANY_ID, USER_A_EMAIL, hashedA.hash, hashedA.salt, hashedA.iterations, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
          is_active, must_change_password, created_at, updated_at)
       VALUES (?, ?, 'Cliente B', ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    ).bind(USER_B_ID, COMPANY_B_ID, USER_B_EMAIL, hashedB.hash, hashedB.salt, hashedB.iterations, ROLE_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
          is_active, must_change_password, created_at, updated_at)
       VALUES (?, ?, 'Cliente C', ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    ).bind(USER_C_ID, DEFAULT_COMPANY_ID, USER_C_EMAIL, hashedC.hash, hashedC.salt, hashedC.iterations, ROLE_C_ID, BASE_TS, BASE_TS),
  ]);
}

/** Faz `total` tentativas de login com senha errada e devolve os status. */
async function failLogins(email: string, total: number): Promise<number[]> {
  const statuses: number[] = [];
  for (let attempt = 0; attempt < total; attempt += 1) {
    const response = await new Api().post<{ error?: { code?: string } }>(LOGIN_PATH, {
      email,
      password: "SenhaErrada#000000",
    });
    statuses.push(response.status);
  }
  return statuses;
}

async function attemptCorrectLogin(email: string, password: string) {
  return new Api().post<{ error?: { code?: string }; user?: { email?: string; mustChangePassword?: boolean } }>(
    LOGIN_PATH,
    { email, password },
  );
}

interface BlockedLoginItem {
  userId: string;
  email: string;
  name: string;
  companyId: string;
  companyName: string;
  companySlug: string;
  roleCode: string | null;
  isAdmin: boolean;
  failCount: number;
  lastAttemptAt: string | null;
}

describe("42: desbloqueios e resets auditados de segurança (0.32.0)", () => {
  let adminA: Actor;
  let platform: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupCompanyB();
    adminA = await setupAdmin();
    await seedFixtures();
    platform = await seedPlatformAdmin();
  });

  afterEach(async () => {
    await resetDatabase();
    await cleanupCompanyB();
  });

  /* ------------------------------------------------------------------------ */
  /* reset-login-throttle                                                     */
  /* ------------------------------------------------------------------------ */

  it("anonimo recebe 401 e admin de tenant recebe 403, sem desbloquear", async () => {
    const failures = await failLogins(USER_A_EMAIL, 10);
    expect(failures.every((status) => status === 401)).toBe(true);

    const anon = await new Api().post<{ error?: { code?: string } }>(RESET_THROTTLE_PATH, {
      email: USER_A_EMAIL,
      reason: "Tentativa anônima",
    });
    expect(anon.status).toBe(401);

    const tenant = await adminA.api.post<{ error?: { code?: string } }>(RESET_THROTTLE_PATH, {
      email: USER_A_EMAIL,
      reason: "Tentativa de tenant",
    });
    expect(tenant.status).toBe(403);

    expect(await countAudit("auth", "login_throttle_reset", DEFAULT_COMPANY_ID, USER_A_EMAIL)).toBe(0);
    expect(await countAudit("platform", "login.throttle.reset", PLATFORM_COMPANY_ID, USER_A_ID)).toBe(0);
    const blocked = await attemptCorrectLogin(USER_A_EMAIL, USER_A_PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body?.error?.code).toBe("TOO_MANY_ATTEMPTS");
  });

  it("e-mail inexistente responde 404 sem gravar auditoria", async () => {
    const before = await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM audit_log");
    const missing = await platform.api.post<{ error?: { code?: string; message?: string } }>(RESET_THROTTLE_PATH, {
      email: "nao-existe@facil.test",
    });
    expect(missing.status).toBe(404);
    const after = await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM audit_log");
    expect(after?.total).toBe(before?.total);
  });

  it("usuário não-admin: zerar tempo é 403, nada é gravado e continua bloqueado", async () => {
    expect((await failLogins(USER_C_EMAIL, 10)).every((status) => status === 401)).toBe(true);
    expect((await attemptCorrectLogin(USER_C_EMAIL, USER_C_PASSWORD)).status).toBe(429);

    const denied = await platform.api.post<{ error?: { code?: string; message?: string } }>(RESET_THROTTLE_PATH, {
      email: USER_C_EMAIL,
      reason: "Não-admin",
    });
    expect(denied.status).toBe(403);
    expect(denied.body?.error?.message).toContain("restrito");
    expect(await countAudit("auth", "login_throttle_reset", DEFAULT_COMPANY_ID, USER_C_EMAIL)).toBe(0);
    expect(await countAudit("platform", "login.throttle.reset", PLATFORM_COMPANY_ID, USER_C_ID)).toBe(0);
    expect((await attemptCorrectLogin(USER_C_EMAIL, USER_C_PASSWORD)).status).toBe(429);
  });

  it("fluxo real: 10 falhas → 429 com senha correta → reset 200 → login entra → auditoria preservada → volta a bloquear após 10 falhas novas", async () => {
    const failures = await failLogins(USER_A_EMAIL, 10);
    expect(failures.every((status) => status === 401)).toBe(true);

    const blocked = await attemptCorrectLogin(USER_A_EMAIL, USER_A_PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body?.error?.code).toBe("TOO_MANY_ATTEMPTS");

    const failedBefore = await countAudit("auth", "login_failed", DEFAULT_COMPANY_ID, USER_A_EMAIL);
    expect(failedBefore).toBe(10);

    const reset = await platform.api.post<{ ok: boolean; email: string; resetAt: string }>(RESET_THROTTLE_PATH, {
      email: USER_A_EMAIL,
      reason: "Solicitação do cliente via suporte",
    });
    expect(reset.status).toBe(200);
    expect(reset.body.ok).toBe(true);
    expect(reset.body.email).toBe(USER_A_EMAIL);
    expect(typeof reset.body.resetAt).toBe("string");

    // Auditoria preservada: as 10 falhas antigas continuam no histórico.
    expect(await countAudit("auth", "login_failed", DEFAULT_COMPANY_ID, USER_A_EMAIL)).toBe(failedBefore);
    expect(await countAudit("auth", "login_throttle_reset", DEFAULT_COMPANY_ID, USER_A_EMAIL)).toBe(1);
    const resetRow = await queryOne<{ actor_id: string; actor_name: string; result: string; reason: string | null }>(
      `SELECT actor_id, actor_name, result, reason FROM audit_log
        WHERE company_id = ? AND action = 'login_throttle_reset' AND entity_id = ?`,
      [DEFAULT_COMPANY_ID, USER_A_EMAIL],
    );
    expect(resetRow?.actor_id).toBe(PLATFORM_USER_ID);
    expect(resetRow?.actor_name).toBe("Administrador da Plataforma");
    expect(resetRow?.result).toBe("success");
    expect(resetRow?.reason).toBe("Solicitação do cliente via suporte");

    // Resumo na empresa de plataforma para a Auditoria do painel.
    const summaryRow = await queryOne<{ after_json: string; actor_id: string }>(
      `SELECT after_json, actor_id FROM audit_log
        WHERE company_id = ? AND module = 'platform' AND action = 'login.throttle.reset' AND entity_id = ?`,
      [PLATFORM_COMPANY_ID, USER_A_ID],
    );
    assert(summaryRow, "resumo login.throttle.reset ausente em cmp_platform");
    expect(summaryRow.actor_id).toBe(PLATFORM_USER_ID);
    expect(JSON.parse(summaryRow.after_json)).toEqual({
      email: USER_A_EMAIL,
      targetCompanyId: DEFAULT_COMPANY_ID,
      reason: "Solicitação do cliente via suporte",
    });

    // Login com senha correta entra imediatamente após o reset.
    const allowed = await attemptCorrectLogin(USER_A_EMAIL, USER_A_PASSWORD);
    expect(allowed.status).toBe(200);
    expect(allowed.body?.user?.email).toBe(USER_A_EMAIL);

    // A proteção continua valendo: 10 falhas novas voltam a bloquear.
    const newFailures = await failLogins(USER_A_EMAIL, 10);
    expect(newFailures.every((status) => status === 401)).toBe(true);
    const blockedAgain = await attemptCorrectLogin(USER_A_EMAIL, USER_A_PASSWORD);
    expect(blockedAgain.status).toBe(429);
    expect(blockedAgain.body?.error?.code).toBe("TOO_MANY_ATTEMPTS");
    // As 20 falhas seguem gravadas (nada apagado) e o reset continua único.
    expect(await countAudit("auth", "login_failed", DEFAULT_COMPANY_ID, USER_A_EMAIL)).toBe(20);
  });

  it("isolamento entre empresas: reset de um e-mail não altera o contador de outro", async () => {
    expect((await failLogins(USER_B_EMAIL, 10)).every((status) => status === 401)).toBe(true);

    const resetA = await platform.api.post<{ ok: boolean }>(RESET_THROTTLE_PATH, { email: USER_A_EMAIL });
    expect(resetA.status).toBe(200);

    // B continua bloqueado; A (que nunca falhou) entra normalmente.
    const blockedB = await attemptCorrectLogin(USER_B_EMAIL, USER_B_PASSWORD);
    expect(blockedB.status).toBe(429);
    const loginA = await attemptCorrectLogin(USER_A_EMAIL, USER_A_PASSWORD);
    expect(loginA.status).toBe(200);

    // Reset de B destrava B.
    const resetB = await platform.api.post<{ ok: boolean; email: string }>(RESET_THROTTLE_PATH, { email: USER_B_EMAIL });
    expect(resetB.status).toBe(200);
    expect(resetB.body.email).toBe(USER_B_EMAIL);
    const loginB = await attemptCorrectLogin(USER_B_EMAIL, USER_B_PASSWORD);
    expect(loginB.status).toBe(200);

    expect(await countAudit("auth", "login_throttle_reset", COMPANY_B_ID, USER_B_EMAIL)).toBe(1);
    expect(await countAudit("auth", "login_throttle_reset", COMPANY_B_ID, USER_A_EMAIL)).toBe(0);
    expect(await countAudit("auth", "login_throttle_reset", DEFAULT_COMPANY_ID, USER_A_EMAIL)).toBe(1);
  });

  /* ------------------------------------------------------------------------ */
  /* blocked-logins                                                           */
  /* ------------------------------------------------------------------------ */

  it("blocked-logins lista admin e não-admin bloqueados com empresa/perfil e ignora quem tem poucas falhas", async () => {
    expect((await failLogins(USER_A_EMAIL, 10)).every((status) => status === 401)).toBe(true);
    expect((await failLogins(USER_C_EMAIL, 10)).every((status) => status === 401)).toBe(true);
    expect((await failLogins(USER_B_EMAIL, 2)).every((status) => status === 401)).toBe(true);

    const listed = await platform.api.get<{
      items: BlockedLoginItem[];
      windowMinutes: number;
      generatedAt: string;
    }>(BLOCKED_LOGINS_PATH);
    expect(listed.status).toBe(200);
    expect(listed.body.windowMinutes).toBe(15);
    expect(typeof listed.body.generatedAt).toBe("string");
    expect(listed.body.items).toHaveLength(2);

    const byEmail = new Map(listed.body.items.map((item) => [item.email, item]));
    const a = byEmail.get(USER_A_EMAIL);
    const c = byEmail.get(USER_C_EMAIL);
    assert(a, "admin A deveria estar na lista de bloqueados");
    assert(c, "não-admin C deveria estar na lista de bloqueados");
    expect(a.isAdmin).toBe(true);
    expect(a.roleCode).toBe("admin");
    expect(a.companyId).toBe(DEFAULT_COMPANY_ID);
    expect(a.companyName.length).toBeGreaterThan(0);
    expect(a.failCount).toBe(10);
    expect(a.lastAttemptAt).toBeTruthy();
    expect(a.userId).toBe(USER_A_ID);
    expect(c.isAdmin).toBe(false);
    expect(c.roleCode).toBe("stock_keeper");
    expect(c.failCount).toBe(10);
    expect(byEmail.has(USER_B_EMAIL)).toBe(false);
    expect(listed.body.items.some((item) => item.email === PLATFORM_EMAIL)).toBe(false);
    // Ordenado por última tentativa (desc).
    const times = listed.body.items.map((item) => item.lastAttemptAt ?? "");
    expect([...times].sort().reverse()).toEqual(times);

    // Após reset do admin, só o não-admin continua na lista.
    const reset = await platform.api.post<{ ok: boolean }>(RESET_THROTTLE_PATH, { email: USER_A_EMAIL });
    expect(reset.status).toBe(200);
    const afterReset = await platform.api.get<{ items: BlockedLoginItem[] }>(BLOCKED_LOGINS_PATH);
    expect(afterReset.status).toBe(200);
    expect(afterReset.body.items.map((item) => item.email)).toEqual([USER_C_EMAIL]);

    // Anônimo e tenant não leem a lista.
    expect((await new Api().get(BLOCKED_LOGINS_PATH)).status).toBe(401);
    expect((await adminA.api.get(BLOCKED_LOGINS_PATH)).status).toBe(403);
  });

  /* ------------------------------------------------------------------------ */
  /* reset-user-password                                                      */
  /* ------------------------------------------------------------------------ */

  it("reset-user-password: anonimo 401, admin de tenant 403 e não-admin 403 sem alterar a senha", async () => {
    const anon = await new Api().post(RESET_PASSWORD_PATH, { email: USER_A_EMAIL });
    expect(anon.status).toBe(401);
    const tenant = await adminA.api.post(RESET_PASSWORD_PATH, { email: USER_A_EMAIL });
    expect(tenant.status).toBe(403);

    const nonAdmin = await platform.api.post<{ error?: { message?: string } }>(RESET_PASSWORD_PATH, {
      email: USER_C_EMAIL,
    });
    expect(nonAdmin.status).toBe(403);
    expect(nonAdmin.body?.error?.message).toContain("restrita a administradores");
    // A senha antiga do não-admin continua funcionando (nada foi alterado).
    expect((await attemptCorrectLogin(USER_C_EMAIL, USER_C_PASSWORD)).status).toBe(200);
    expect(await countAudit("users", "user.reset_password", DEFAULT_COMPANY_ID, USER_C_ID)).toBe(0);
    expect(await countAudit("platform", "user.password.reset", PLATFORM_COMPANY_ID, USER_C_ID)).toBe(0);

    const missing = await platform.api.post(RESET_PASSWORD_PATH, { email: "nao-existe@facil.test" });
    expect(missing.status).toBe(404);
  });

  it("reset-user-password: admin bloqueado ganha senha temporária Fl-... que entra na hora exigindo troca, revoga sessões e não vai para auditoria", async () => {
    // Sessão ativa antes do reset (para provar a revogação).
    const previous = await login(USER_A_EMAIL, USER_A_PASSWORD);
    expect((await previous.get("/api/auth/me")).status).toBe(200);

    expect((await failLogins(USER_A_EMAIL, 10)).every((status) => status === 401)).toBe(true);
    expect((await attemptCorrectLogin(USER_A_EMAIL, USER_A_PASSWORD)).status).toBe(429);

    const reset = await platform.api.post<{
      ok: boolean;
      email: string;
      temporaryPassword: string;
      throttleReset: boolean;
    }>(RESET_PASSWORD_PATH, { email: USER_A_EMAIL, reason: "Cliente esqueceu a senha" });
    expect(reset.status).toBe(200);
    expect(reset.body.ok).toBe(true);
    expect(reset.body.email).toBe(USER_A_EMAIL);
    expect(reset.body.throttleReset).toBe(true);
    // randomToken(9) → 12 caracteres base64url (mesmo formato da rota interna).
    expect(reset.body.temporaryPassword).toMatch(/^Fl-[A-Za-z0-9_-]{12}$/);
    const temporary = reset.body.temporaryPassword;

    // Sessões antigas revogadas.
    expect((await previous.get("/api/auth/me")).status).toBe(401);
    const remainingSessions = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM sessions WHERE user_id = ?",
      [USER_A_ID],
    );
    expect(remainingSessions?.total).toBe(0);

    // A senha temporária funciona de imediato (bloqueio já não conta) e exige troca.
    const withTemp = await attemptCorrectLogin(USER_A_EMAIL, temporary);
    expect(withTemp.status).toBe(200);
    expect(withTemp.body?.user?.mustChangePassword).toBe(true);
    // A senha antiga não funciona mais.
    expect((await attemptCorrectLogin(USER_A_EMAIL, USER_A_PASSWORD)).status).toBe(401);

    // Nada da senha temporária foi para a auditoria.
    const leaked = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM audit_log
        WHERE instr(COALESCE(before_json, ''), ?) > 0 OR instr(COALESCE(after_json, ''), ?) > 0
           OR instr(COALESCE(reason, ''), ?) > 0 OR instr(COALESCE(entity_id, ''), ?) > 0
           OR instr(COALESCE(actor_name, ''), ?) > 0 OR instr(COALESCE(user_agent, ''), ?) > 0`,
      [temporary, temporary, temporary, temporary, temporary, temporary],
    );
    expect(leaked?.total).toBe(0);

    // Trilha de auditoria esperada: marco de janela + reset de senha na empresa + resumo na plataforma.
    expect(await countAudit("auth", "login_throttle_reset", DEFAULT_COMPANY_ID, USER_A_EMAIL)).toBe(1);
    expect(await countAudit("users", "user.reset_password", DEFAULT_COMPANY_ID, USER_A_ID)).toBe(1);
    expect(await countAudit("platform", "user.password.reset", PLATFORM_COMPANY_ID, USER_A_ID)).toBe(1);

    // Isolamento: o reset do admin de A não altera a senha do admin de B.
    expect((await attemptCorrectLogin(USER_B_EMAIL, USER_B_PASSWORD)).status).toBe(200);
  });

  /* ------------------------------------------------------------------------ */
  /* find-admin                                                               */
  /* ------------------------------------------------------------------------ */

  it("find-admin acha só administradores de empresas clientes, mesmo sem bloqueio, e escapa curingas do LIKE", async () => {
    const partial = await platform.api.get<{
      items: Array<{ id: string; email: string; name: string; isActive: boolean; companyName: string; companySlug: string; roleCode: string }>;
    }>(`${FIND_ADMIN_PATH}?email=cliente-a`);
    expect(partial.status).toBe(200);
    expect(partial.body.items).toHaveLength(1);
    expect(partial.body.items[0]?.email).toBe(USER_A_EMAIL);
    expect(partial.body.items[0]?.id).toBe(USER_A_ID);
    expect(partial.body.items[0]?.isActive).toBe(true);
    expect(partial.body.items[0]?.roleCode).toBe("admin");
    expect(partial.body.items[0]?.companySlug).toBeTruthy();

    // Não-admin não aparece na busca de administradores.
    const nonAdmin = await platform.api.get<{ items: unknown[] }>(`${FIND_ADMIN_PATH}?email=cliente-c`);
    expect(nonAdmin.status).toBe(200);
    expect(nonAdmin.body.items).toHaveLength(0);

    // Admin de outra empresa cliente aparece (sem nunca ter falhado).
    const otherCompany = await platform.api.get<{ items: Array<{ email: string; companySlug: string }> }>(
      `${FIND_ADMIN_PATH}?email=cliente-b`,
    );
    expect(otherCompany.status).toBe(200);
    expect(otherCompany.body.items).toHaveLength(1);
    expect(otherCompany.body.items[0]?.email).toBe(USER_B_EMAIL);
    expect(otherCompany.body.items[0]?.companySlug).toBe("teste-b");

    // A conta de plataforma (perfil platform_admin, empresa cmp_platform) nunca aparece.
    const platformSearch = await platform.api.get<{ items: unknown[] }>(`${FIND_ADMIN_PATH}?email=plataforma`);
    expect(platformSearch.status).toBe(200);
    expect(platformSearch.body.items).toHaveLength(0);

    // Curingas do LIKE são escapados (busca literal, não tudo).
    const wildcard = await platform.api.get<{ items: unknown[] }>(`${FIND_ADMIN_PATH}?email=%25%25%25`);
    expect(wildcard.status).toBe(200);
    expect(wildcard.body.items).toHaveLength(0);

    // Termo curto/sem parâmetro → 400; anônimo/tenant → 401/403.
    expect((await platform.api.get(`${FIND_ADMIN_PATH}?email=ab`)).status).toBe(400);
    expect((await platform.api.get(FIND_ADMIN_PATH)).status).toBe(400);
    expect((await new Api().get(`${FIND_ADMIN_PATH}?email=cliente-a`)).status).toBe(401);
    expect((await adminA.api.get(`${FIND_ADMIN_PATH}?email=cliente-a`)).status).toBe(403);
  });
});
