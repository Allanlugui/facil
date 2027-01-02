import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
 * 33: Ciclo de vida da empresa cliente (Fase F6, release 0.28.0).
 *
 * Cobre as duas rotinas de plataforma do desligamento LGPD:
 *  - `PATCH /api/platform/companies/:id/status`: suspende/reativa a empresa,
 *    bloqueia login e invalida sessoes sem apagar dado algum;
 *  - `GET /api/platform/companies/:id/export`: exporta em ZIP tudo o que
 *    pertence a empresa (tabelas com company_id, tabelas-filhas, anexos D1/R2
 *    e demais objetos R2 do tenant), excluindo sessoes, credenciais e segredos,
 *    sem vazar nada de outra empresa e com auditoria `company.export`.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const COMPANY_B_ID = "cmp_teste_b";
const ROLE_B_ID = "role_admin_b";
const USER_B_ID = "user_admin_b";
const USER_B_EMAIL = "admin-b@facil.test";
const BASE_TS = "2026-01-01T00:00:00.000Z";

const PLATFORM_COMPANY_ID = "cmp_platform";
const PLATFORM_EMAIL = "plataforma@facil.test";
const PLATFORM_PASSWORD = "PlataformaAdmin#2026";
const PLATFORM_USER_ID = "user_platform_test";

/** Tabelas com `company_id` (45) e filhas sem a coluna (16) — schema 0037/0038/0044. */
const COMPANY_TABLES = [
  "asset_categories",
  "asset_spec_fields",
  "asset_spec_values",
  "assets",
  "attachments",
  "audit_log",
  "consents",
  "consumption_records",
  "cost_centers",
  "counters",
  "data_processing_operations",
  "data_protection_officers",
  "data_subject_requests",
  "data_subjects",
  "departments",
  "email_outbox",
  "integration_outbox",
  "inventories",
  "legal_bases",
  "location_types",
  "locations",
  "movements",
  "payment_methods",
  "product_categories",
  "products",
  "purchase_awards",
  "purchase_orders",
  "purchase_quotes",
  "purchase_receipts",
  "purchase_requests",
  "roles",
  "security_incidents",
  "security_measures",
  "settings",
  "stock",
  "suppliers",
  "support_articles",
  "support_requests",
  "ticket_categories",
  "ticket_intake_events",
  "tickets",
  "units",
  "uoms",
  "users",
  "work_orders",
] as const;

const CHILD_TABLES = [
  "asset_movements",
  "consumption_items",
  "department_managers",
  "inventory_counts",
  "inventory_items",
  "notifications",
  "purchase_order_items",
  "purchase_quote_items",
  "purchase_receipt_items",
  "purchase_request_items",
  "role_permissions",
  "support_messages",
  "ticket_comments",
  "user_location_scopes",
  "work_order_checklist_items",
  "work_order_events",
] as const;

/** Remove tudo o que pertence a empresa B (usado antes/depois de cada caso). */
async function cleanupCompanyB(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM counters WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id = ?)")
      .bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM roles WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM uoms WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM location_types WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM ticket_categories WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM product_categories WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM asset_spec_values WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM asset_spec_fields WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM asset_categories WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM legal_bases WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM payment_methods WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(COMPANY_B_ID),
  ]);
}

/** Remove chaves/objetos criados pelos casos (settings sensiveis e R2). */
async function cleanupFixtures(): Promise<void> {
  await env.DB.prepare(
    "DELETE FROM settings WHERE company_id = ? AND key IN ('mail.relay_secret', 'mail.gmail_app_password')",
  )
    .bind(DEFAULT_COMPANY_ID)
    .run();
  let cursor: string | undefined;
  for (;;) {
    const page = await env.ATTACHMENTS.list(cursor ? { prefix: "t/", cursor } : { prefix: "t/" });
    for (const object of page.objects) await env.ATTACHMENTS.delete(object.key);
    if (!page.truncated) break;
    cursor = page.cursor;
  }
}

/** Semeia a empresa B com perfil equivalente ao admin e devolve sessao logada. */
async function seedCompanyB(): Promise<Actor> {
  const hashed = await hashPassword(ADMIN_PASSWORD);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, 'teste-b', 'Empresa B', 'Empresa B', 'active', 'standard', ?, ?)`,
    ).bind(COMPANY_B_ID, BASE_TS, BASE_TS),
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
       VALUES (?, 'company.name', 'Empresa B', 'Nome exibido no topo da aplicacao', ?)`,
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

async function createTicket(actor: Actor, title: string): Promise<{ id: string; code: string }> {
  const created = await actor.api.post<{ id: string; code: string }>("/api/tickets", { title });
  assert(created.status === 201, `ticket "${title}": ${created.status} ${JSON.stringify(created.body)}`);
  return created.body;
}

/** Upload de anexo D1 (500 bytes) num ticket; devolve o id do anexo. */
async function uploadD1Attachment(actor: Actor, ticketId: string, fill: number): Promise<{ id: string; bytes: Uint8Array }> {
  const bytes = new Uint8Array(500).fill(fill);
  const form = new FormData();
  form.set("file", new File([bytes], `evidencia-${fill}.png`, { type: "image/png" }));
  form.set("entityType", "ticket");
  form.set("entityId", ticketId);
  const uploaded = await actor.api.postRaw<{ id: string }>("/api/attachments", form);
  assert(uploaded.status === 201, `anexo D1: ${uploaded.status} ${JSON.stringify(uploaded.body)}`);
  return { id: uploaded.body.id, bytes };
}

/**
 * Le um ZIP "stored" gerado por `src/worker/zip.ts` (sem compressao, sem data
 * descriptor) e devolve nome -> bytes. Implementacao minima via diretorio
 * central, independente do codigo de producao.
 */
function readZip(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const eocd = bytes.length - 22;
  assert(view.getUint32(eocd, true) === 0x06054b50, "assinatura do fim do diretorio central");
  const total = view.getUint16(eocd + 10, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  const entries = new Map<string, Uint8Array>();
  let pos = centralOffset;
  for (let i = 0; i < total; i += 1) {
    assert(view.getUint32(pos, true) === 0x02014b50, "assinatura do diretorio central");
    const size = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    assert(view.getUint32(localOffset, true) === 0x04034b50, "assinatura do cabecalho local");
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    entries.set(name, bytes.slice(dataStart, dataStart + size));
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function parseJsonEntry(entries: Map<string, Uint8Array>, name: string): unknown {
  const entry = entries.get(name);
  assert(entry, `entrada ${name} ausente no ZIP`);
  return JSON.parse(new TextDecoder().decode(entry));
}

describe("33: ciclo de vida da empresa — suspensao e exportacao (Fase F6)", () => {
  let adminA: Actor;
  let adminB: Actor;
  let platform: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupCompanyB();
    await cleanupFixtures();
    adminA = await setupAdmin();
    adminB = await seedCompanyB();
    platform = await seedPlatformAdmin();
  });

  afterEach(async () => {
    await env.DB.prepare(`UPDATE companies SET status = 'active' WHERE id = ?`).bind(COMPANY_B_ID).run();
    await resetDatabase();
    await cleanupCompanyB();
    await cleanupFixtures();
  });

  /* ------------------------------------------------------------------------ */
  /* Suspensao / reativacao                                                   */
  /* ------------------------------------------------------------------------ */

  it("suspender bloqueia login e sessoes da empresa sem tocar nos dados; reativar restaura o acesso", async () => {
    const ticketB = await createTicket(adminB, "Chamado B antes da suspensao");
    await createTicket(adminB, "Segundo chamado B");
    const before = {
      tickets: await queryOne<{ total: number }>(
        "SELECT COUNT(*) AS total FROM tickets WHERE company_id = ?",
        [COMPANY_B_ID],
      ),
      settings: await queryOne<{ total: number }>(
        "SELECT COUNT(*) AS total FROM settings WHERE company_id = ?",
        [COMPANY_B_ID],
      ),
      sessions: await queryOne<{ total: number }>(
        "SELECT COUNT(*) AS total FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
        [COMPANY_B_ID],
      ),
    };
    expect(before.tickets?.total).toBe(2);
    expect(before.sessions?.total).toBeGreaterThanOrEqual(1);

    // A empresa B opera normalmente antes da suspensao.
    expect((await adminB.api.get("/api/tickets")).status).toBe(200);

    // Somente a conta de plataforma pode suspender; anonimo 401, tenant 403.
    const anon = await new Api().patch(`/api/platform/companies/${COMPANY_B_ID}/status`, {
      status: "suspended",
      reason: "Teste de suspensão",
    });
    expect(anon.status).toBe(401);
    const tenantTry = await adminA.api.patch(`/api/platform/companies/${COMPANY_B_ID}/status`, {
      status: "suspended",
      reason: "Teste de suspensão",
    });
    expect(tenantTry.status).toBe(403);

    const suspended = await platform.api.patch<{
      company: { id: string; slug: string; name: string; status: string };
    }>(`/api/platform/companies/${COMPANY_B_ID}/status`, { status: "suspended", reason: "Teste de suspensão" });
    expect(suspended.status).toBe(200);
    expect(suspended.body.company).toEqual({
      id: COMPANY_B_ID,
      slug: "teste-b",
      name: "Empresa B",
      status: "suspended",
    });

    // Banco: status suspenso, sessoes da empresa invalidadas, dados intactos.
    expect(
      (await queryOne<{ status: string }>("SELECT status FROM companies WHERE id = ?", [COMPANY_B_ID]))
        ?.status,
    ).toBe("suspended");
    expect(
      (
        await queryOne<{ total: number }>(
          "SELECT COUNT(*) AS total FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
          [COMPANY_B_ID],
        )
      )?.total,
    ).toBe(0);
    expect(
      (await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM tickets WHERE company_id = ?", [
        COMPANY_B_ID,
      ]))?.total,
    ).toBe(2);
    expect(
      (await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM settings WHERE company_id = ?", [
        COMPANY_B_ID,
      ]))?.total,
    ).toBe(before.settings?.total);

    // Sessao existente (cookie ainda guardado pelo cliente) e negada.
    const oldSession = await adminB.api.get("/api/tickets");
    expect(oldSession.status).toBe(401);

    // Login com senha correta: 403 empresa suspensa; senha errada continua 401.
    const freshApi = new Api();
    const wrongPassword = await freshApi.post<{ error?: { code?: string } }>("/api/auth/login", {
      email: USER_B_EMAIL,
      password: "SenhaErrada#2026",
    });
    expect(wrongPassword.status).toBe(401);
    const blockedLogin = await freshApi.post<{ error?: { code?: string; message?: string } }>(
      "/api/auth/login",
      { email: USER_B_EMAIL, password: ADMIN_PASSWORD },
    );
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.error?.code).toBe("FORBIDDEN");
    expect(blockedLogin.body.error?.message).toMatch(/suspenso/i);

    const suspendedAudit = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM audit_log
        WHERE module = 'auth' AND action = 'login_company_suspended' AND entity_id = ?`,
      [USER_B_EMAIL],
    );
    expect(suspendedAudit?.total).toBe(1);

    // Nenhuma sessao foi criada na tentativa bloqueada.
    expect(
      (
        await queryOne<{ total: number }>(
          "SELECT COUNT(*) AS total FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
          [COMPANY_B_ID],
        )
      )?.total,
    ).toBe(0);

    // A empresa de plataforma nao pode ser suspensa; empresa inexistente 404.
    const platformTry = await platform.api.patch(`/api/platform/companies/${PLATFORM_COMPANY_ID}/status`, {
      status: "suspended",
      reason: "Teste de suspensão",
    });
    expect(platformTry.status).toBe(400);
    const missing = await platform.api.patch("/api/platform/companies/cmp_inexistente/status", {
      status: "suspended",
      reason: "Teste de suspensão",
    });
    expect(missing.status).toBe(404);

    // Reativar devolve o acesso; a sessao antiga continua invalida (foi apagada).
    const resumed = await platform.api.patch<{ company: { status: string } }>(
      `/api/platform/companies/${COMPANY_B_ID}/status`,
      { status: "active", reason: "Teste de reativação" },
    );
    expect(resumed.status).toBe(200);
    expect(resumed.body.company.status).toBe("active");
    expect((await adminB.api.get("/api/tickets")).status).toBe(401);

    const reopened = new Api();
    const loginOk = await reopened.post<{ user: { email: string } }>("/api/auth/login", {
      email: USER_B_EMAIL,
      password: ADMIN_PASSWORD,
    });
    expect(loginOk.status).toBe(200);
    expect(loginOk.body.user.email).toBe(USER_B_EMAIL);

    const list = await reopened.get<{ items: Array<{ id: string }>; total: number }>("/api/tickets");
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(2);
    expect(list.body.items.map((item) => item.id)).toContain(ticketB.id);

    // Trilha de auditoria na empresa de plataforma: suspensao e reativacao.
    const auditRows = await queryAll<{ action: string; entity_id: string; actor_id: string }>(
      `SELECT action, entity_id, actor_id FROM audit_log
        WHERE company_id = ? AND module = 'platform' AND action IN ('company.suspend', 'company.resume')
        ORDER BY created_at`,
      [PLATFORM_COMPANY_ID],
    );
    expect(auditRows.map((row) => row.action)).toEqual(["company.suspend", "company.resume"]);
    expect(auditRows.every((row) => row.entity_id === COMPANY_B_ID && row.actor_id === PLATFORM_USER_ID)).toBe(
      true,
    );
  });

  /* ------------------------------------------------------------------------ */
  /* Exportacao completa em ZIP                                               */
  /* ------------------------------------------------------------------------ */

  it("exporta a empresa completa em ZIP com contagens, anexos, exclusoes e isolamento entre tenants", async () => {
    // Dados da empresa A (padrao): ticket, anexo D1 e anexo R2 via suporte.
    const ticketA = await createTicket(adminA, "Chamado da Empresa A para exportar");
    const attachmentA = await uploadD1Attachment(adminA, ticketA.id, 7);

    const anon = new Api();
    const support = await anon.post<{ id: string; token: string }>("/api/support/requests", {
      kind: "help",
      name: "Maria Souza",
      email: "maria@exemplo.test",
      sector: "Recepção",
      registration: "MAT-1234",
      reason: "Preciso de ajuda com a impressora do setor.",
    });
    expect(support.status).toBe(201);
    const messageForm = new FormData();
    messageForm.append(
      "files",
      new File([new Uint8Array(700).fill(80)], "print.png", { type: "image/png" }),
    );
    const sent = await anon.postRaw<{ id: string }>(
      `/api/support/track/${support.body.token}/messages`,
      messageForm,
    );
    expect(sent.status).toBe(201);
    const supportAttachment = await queryOne<{ id: string; r2_key: string }>(
      "SELECT id, r2_key FROM attachments WHERE entity_type = 'support_message' AND entity_id = ?",
      [sent.body.id],
    );
    assert(supportAttachment?.r2_key, "anexo R2 do suporte ausente");

    // Segredo e chave comum em settings da empresa A.
    await env.DB.prepare(
      `INSERT INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'mail.relay_secret', 'segredo-da-empresa-a', 'Segredo de teste', ?)
       ON CONFLICT(company_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
      .bind(DEFAULT_COMPANY_ID, BASE_TS)
      .run();

    // Objeto R2 avulso da empresa A (branding) para cobrir os "demais objetos".
    const brandKeyA = `t/${DEFAULT_COMPANY_ID}/branding/logo-light-test.png`;
    await env.ATTACHMENTS.put(brandKeyA, new Uint8Array([1, 2, 3, 4]));

    // Dados da empresa B: ticket e objeto R2 proprio (branding).
    const ticketB = await createTicket(adminB, "Chamado da Empresa B para exportar");
    const brandKeyB = `t/${COMPANY_B_ID}/branding/logo-light-test.png`;
    await env.ATTACHMENTS.put(brandKeyB, new Uint8Array([5, 6, 7, 8]));

    // Usuario de tenant nao exporta; anonimo 401; plataforma nao exporta a si.
    // (A negativa do tenant grava auditoria na empresa dele, por isso as
    // contagens do banco sao lidas DEPOIS destas chamadas.)
    expect((await adminA.api.get(`/api/platform/companies/${DEFAULT_COMPANY_ID}/export?reason=Teste`)).status).toBe(403);
    expect((await new Api().get(`/api/platform/companies/${DEFAULT_COMPANY_ID}/export?reason=Teste`)).status).toBe(401);
    expect(
      (await platform.api.get(`/api/platform/companies/${PLATFORM_COMPANY_ID}/export?reason=Teste`)).status,
    ).toBe(400);
    expect((await platform.api.get("/api/platform/companies/cmp_inexistente/export?reason=Teste")).status).toBe(404);

    // Contagens reais do banco para conferir contra o manifest.
    const dbCounts = new Map<string, number>();
    for (const table of COMPANY_TABLES) {
      const row = await queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM ${table} WHERE company_id = ?`,
        [DEFAULT_COMPANY_ID],
      );
      dbCounts.set(table, row?.total ?? 0);
    }

    // Exportacao da empresa A.
    const exportA = await platform.api.fetchRaw("GET", `/api/platform/companies/${DEFAULT_COMPANY_ID}/export?reason=Teste`);
    expect(exportA.status).toBe(200);
    expect(exportA.headers.get("content-type")).toBe("application/zip");
    expect(exportA.headers.get("content-disposition")).toMatch(
      /^attachment; filename="facil-export-corpservices-\d{4}-\d{2}-\d{2}\.zip"$/,
    );
    expect(exportA.headers.get("cache-control")).toBe("private, no-store");
    const zipA = readZip(new Uint8Array(await exportA.arrayBuffer()));

    // Manifest confere com o banco e cobre todas as tabelas do tenant.
    const manifestA = parseJsonEntry(zipA, "manifest.json") as {
      product: string;
      company: { id: string; slug: string; tradeName: string; status: string; plan: string };
      tableCounts: Record<string, number>;
      attachmentFiles: number;
      r2Objects: number;
      excluded: { tables: string[]; fields: string[] };
    };
    expect(manifestA.product).toBe("Facil");
    expect(manifestA.company.id).toBe(DEFAULT_COMPANY_ID);
    expect(manifestA.company.slug).toBe("corpservices");
    expect(Object.keys(manifestA.tableCounts).sort()).toEqual(
      [...COMPANY_TABLES, ...CHILD_TABLES].sort(),
    );
    for (const table of COMPANY_TABLES) {
      expect(manifestA.tableCounts[table], `contagem de ${table}`).toBe(dbCounts.get(table));
    }
    expect(manifestA.tableCounts.tickets).toBe(1);
    expect(manifestA.tableCounts.users).toBe(1);
    expect(manifestA.tableCounts.attachments).toBe(2);
    expect(manifestA.excluded.tables).toEqual(
      expect.arrayContaining(["sessions", "permissions", "companies", "d1_migrations"]),
    );

    // Cada tabela vira data/<tabela>.json com tantas linhas quanto o manifest.
    for (const [table, count] of Object.entries(manifestA.tableCounts)) {
      const rows = parseJsonEntry(zipA, `data/${table}.json`) as unknown[];
      expect(rows.length, `linhas de data/${table}.json`).toBe(count);
    }
    expect(zipA.has("data/sessions.json")).toBe(false);

    // Credenciais de usuario nunca saem na exportacao.
    const usersA = parseJsonEntry(zipA, "data/users.json") as Array<Record<string, unknown>>;
    expect(usersA.length).toBe(1);
    for (const key of ["password_hash", "password_salt", "password_iterations"]) {
      expect(key in usersA[0], `campo sensivel ${key} nao pode sair`).toBe(false);
    }

    // Settings secretas saem redigidas; as comuns mantem o valor.
    const settingsA = parseJsonEntry(zipA, "data/settings.json") as Array<{
      key: string;
      value: string;
      redacted?: boolean;
    }>;
    const secretRow = settingsA.find((row) => row.key === "mail.relay_secret");
    expect(secretRow).toMatchObject({ value: "", redacted: true });
    const nameRow = settingsA.find((row) => row.key === "company.name");
    expect(nameRow?.value).toBe("Empresa Teste");
    expect(JSON.stringify(settingsA)).not.toContain("segredo-da-empresa-a");

    // Anexos: metadado sem binario; binario D1 presente e intacto; R2 do suporte presente.
    const attachmentsA = parseJsonEntry(zipA, "data/attachments.json") as Array<Record<string, unknown>>;
    expect(attachmentsA.every((row) => !("content" in row))).toBe(true);
    const binaryName = [...zipA.keys()].find((name) => name.startsWith(`attachments/${attachmentA.id}-`));
    assert(binaryName, "binario do anexo D1 ausente no ZIP");
    expect([...(zipA.get(binaryName) ?? [])]).toEqual([...attachmentA.bytes]);
    expect(zipA.has(`r2/${supportAttachment.r2_key}`)).toBe(false);
    expect(manifestA.attachmentFiles).toBe(2);
    // O anexo R2 do suporte ja entrou em attachments/; o branding avulso entra em r2/.
    expect(zipA.has(`r2/${brandKeyA}`)).toBe(true);
    expect([...(zipA.get(`r2/${brandKeyA}`) ?? [])]).toEqual([1, 2, 3, 4]);
    expect(manifestA.r2Objects).toBe(1);

    // Isolamento: nada da empresa B (id, ticket, branding) aparece no ZIP da A.
    for (const [name, entry] of zipA) {
      if (name.startsWith("data/") || name === "manifest.json") {
        const text = new TextDecoder().decode(entry);
        expect(text, `entrada ${name} vazou dado da empresa B`).not.toContain(ticketB.id);
        expect(text, `entrada ${name} vazou dado da empresa B`).not.toContain(USER_B_EMAIL);
        expect(text, `entrada ${name} vazou dado da empresa B`).not.toContain(brandKeyB);
      }
    }
    expect([...zipA.keys()].some((name) => name.includes(COMPANY_B_ID))).toBe(false);

    // Exportacao da empresa B: tem os dados proprios, nao tem os da A.
    const exportB = await platform.api.fetchRaw("GET", `/api/platform/companies/${COMPANY_B_ID}/export?reason=Teste`);
    expect(exportB.status).toBe(200);
    const zipB = readZip(new Uint8Array(await exportB.arrayBuffer()));
    const manifestB = parseJsonEntry(zipB, "manifest.json") as {
      company: { id: string; slug: string };
      tableCounts: Record<string, number>;
      r2Objects: number;
    };
    expect(manifestB.company.id).toBe(COMPANY_B_ID);
    expect(manifestB.tableCounts.tickets).toBe(1);
    expect(manifestB.tableCounts.users).toBe(1);
    expect(zipB.has(`r2/${brandKeyB}`)).toBe(true);
    expect(manifestB.r2Objects).toBe(1);
    const ticketsB = parseJsonEntry(zipB, "data/tickets.json") as Array<{ id: string }>;
    expect(ticketsB.map((row) => row.id)).toEqual([ticketB.id]);
    for (const [name, entry] of zipB) {
      if (name.startsWith("data/") || name === "manifest.json") {
        const text = new TextDecoder().decode(entry);
        expect(text, `entrada ${name} vazou dado da empresa A`).not.toContain(ticketA.id);
        expect(text, `entrada ${name} vazou dado da empresa A`).not.toContain("admin@facil.test");
      }
    }
    expect([...zipB.keys()].some((name) => name.includes(supportAttachment.r2_key))).toBe(false);

    // A exportacao e somente-leitura: nada foi apagado nem alterado nos tenants.
    expect(
      (await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM tickets WHERE company_id = ?", [
        DEFAULT_COMPANY_ID,
      ]))?.total,
    ).toBe(1);
    expect(
      (
        await queryOne<{ total: number }>(
          "SELECT COUNT(*) AS total FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
          [DEFAULT_COMPANY_ID],
        )
      )?.total,
    ).toBeGreaterThanOrEqual(1);

    // Auditoria company.export na empresa de plataforma (uma por empresa exportada).
    const exportAudits = await queryAll<{
      entity_id: string;
      actor_id: string;
      after_json: string;
    }>(
      `SELECT entity_id, actor_id, after_json FROM audit_log
        WHERE company_id = ? AND module = 'platform' AND action = 'company.export'
        ORDER BY created_at`,
      [PLATFORM_COMPANY_ID],
    );
    expect(exportAudits.map((row) => row.entity_id)).toEqual([DEFAULT_COMPANY_ID, COMPANY_B_ID]);
    expect(exportAudits.every((row) => row.actor_id === PLATFORM_USER_ID)).toBe(true);
    const afterA = JSON.parse(exportAudits[0].after_json) as { slug: string; tables: number; bytes: number };
    expect(afterA.slug).toBe("corpservices");
    expect(afterA.tables).toBe(COMPANY_TABLES.length + CHILD_TABLES.length);
    expect(afterA.bytes).toBeGreaterThan(0);
  });
});
