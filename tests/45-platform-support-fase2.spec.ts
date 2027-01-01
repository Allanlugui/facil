import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword, sha256Hex } from "../src/worker/util";
import {
  addBusinessMinutes,
  applyStatusToSla,
  computeSlaDue,
} from "../src/worker/support-sla";
import {
  Api,
  assert,
  countRows,
  createUser,
  findRoleId,
  login,
  queryAll,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * 45: Fase 2 â€” Central de ComunicaÃ§Ã£o equipe â†” clientes (Suporte Facil).
 *
 * Cobre:
 *  - abertura sÃ³ pelo admin da empresa (usuÃ¡rio comum 403, support.manage
 *    nÃ£o-admin 403, anÃ´nimo 401), prioridade por categoria, SLA, aviso aos
 *    operadores da plataforma via outbox e auditoria dupla;
 *  - fila interna exclui `audience='platform'`; /my inclui para admin;
 *  - token de acompanhamento pÃºblico nÃ£o vale para platform (404);
 *  - Painel: reader 403 em mutaÃ§Ã£o e support 403 em reset (200 owner);
 *  - nota interna invisÃ­vel ao tenant e ausente do outbox; resposta pÃºblica
 *    gera e-mail + first_response_at;
 *  - waiting_customer acumula pausa e estende os prazos;
 *  - anexo: cross-empresa 404, prÃ³prio tenant 200 com disposition seguro;
 *  - migration: linhas antigas viram `company`.
 */

const PLATFORM_COMPANY_ID = "cmp_platform";
const BASE_TS = "2026-01-01T00:00:00.000Z";
const PASSWORD = "OperadorSenha#2026";
const OWNER_EMAIL = "titular@facil.test";
const READER_EMAIL = "leitor@facil.test";
const SUPPORT_EMAIL = "suporte@facil.test";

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
  support: RoleActor;
  reader: RoleActor;
}> {
  const owner = await seedPlatformUser("usr_plat_owner", OWNER_EMAIL, "role_platform_owner", "Titular Teste");
  const support = await seedPlatformUser("usr_plat_support", SUPPORT_EMAIL, "role_platform_support", "Suporte Teste");
  const reader = await seedPlatformUser("usr_plat_reader", READER_EMAIL, "role_platform_reader", "Leitor Teste");
  return { owner, support, reader };
}

/** Perfil nÃ£o-admin com `support.manage` (equipe de suporte interna da empresa). */
async function createInternalSupportUser(admin: Actor): Promise<Actor> {
  const roleId = "role_internal_support";
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR IGNORE INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       VALUES (?, 'cmp_corpservices', 'Suporte interno', 'internal_support', 'Suporte interno da empresa', 0, 1, ?, ?)`,
    ).bind(roleId, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT OR IGNORE INTO role_permissions (role_id, permission_code) VALUES (?, 'support.manage')`,
    ).bind(roleId),
  ]);
  return createUser(admin, {
    name: "Suporte Interno",
    email: "suporte.interno@facil.test",
    roleId,
    password: "InternoSenha#2026",
  });
}

interface PlatformRequestItem {
  id: string;
  code: string;
  protocol?: string;
  subject: string;
  priority: string;
  platformStatus: string;
  category: string;
}

const PLATFORM_OPERATOR_MAIL_KIND = "platform_operator_notify";

describe("45: Fase 2 â€” Comunicacao equipe <-> clientes (Suporte Facil)", () => {
  let team: { owner: RoleActor; support: RoleActor; reader: RoleActor };
  let admin: Actor;

  beforeEach(async () => {
    await resetDatabase();
    team = await seedPlatformTeam();
    admin = await setupAdmin();
  });

  afterEach(async () => {
    try {
      await resetDatabase();
    } catch {
      // best-effort
    }
  });

  async function openPlatformRequest(
    actor: { api: Api },
    input: { category?: string; subject?: string; reason?: string } = {},
  ): Promise<PlatformRequestItem> {
    const response = await actor.api.post<PlatformRequestItem>("/api/support/platform-requests", {
      category: input.category ?? "USO-01",
      subject: input.subject ?? "Duvida sobre cadastro de produto",
      reason: input.reason ?? "Nao encontrei onde cadastrar um produto novo no catalogo.",
    });
    assert(response.status === 201, `abertura: ${response.status} ${JSON.stringify(response.body)}`);
    return response.body;
  }

  it("abertura: anonimo 401, comum 403, support.manage nao-admin 403; admin 201 com prioridade/SLA/outbox/auditoria", async () => {
    const common = await createUser(admin, {
      name: "Usuario Comum",
      email: "comum@facil.test",
      roleId: await findRoleId("requester"),
      password: "SenhaDiferente#2026",
    });
    const internalSupport = await createInternalSupportUser(admin);

    const payload = { category: "USO-01", subject: "Teste de abertura", reason: "Descricao valida do problema." };
    expect((await new Api().post("/api/support/platform-requests", payload)).status).toBe(401);
    expect((await common.api.post("/api/support/platform-requests", payload)).status).toBe(403);
    expect((await internalSupport.api.post("/api/support/platform-requests", payload)).status).toBe(403);

    const created = await openPlatformRequest(admin, {
      category: "INC-01",
      subject: "Sistema fora do ar",
      reason: "Nenhum usuario consegue acessar o sistema desde as 9h.",
    });
    expect(created.platformStatus).toBe("new");
    expect(created.priority).toBe("p0");
    expect(created.protocol).toMatch(/^FAC-\d{4}-\d{6}$/);

    const row = await queryOne<{
      audience: string;
      status: string;
      platform_status: string;
      priority: string;
      category: string;
      subject: string;
      protocol: string;
      archived_at: string | null;
      sla_due_first_response_at: string | null;
      sla_due_resolution_at: string | null;
      waiting_seconds: number;
    }>("SELECT * FROM support_requests WHERE id = ?", [created.id]);
    expect(row?.protocol).toBe(created.protocol);
    expect(row?.archived_at).toBeNull();
    expect(row?.audience).toBe("platform");
    expect(row?.status).toBe("queued");
    expect(row?.platform_status).toBe("new");
    expect(row?.priority).toBe("p0");
    expect(row?.sla_due_first_response_at).toBeTruthy();
    expect(row?.sla_due_resolution_at).toBeTruthy();
    expect(row?.waiting_seconds).toBe(0);

    // Mapeamento de prioridade por categoria.
    const p1 = await openPlatformRequest(admin, { category: "ACE-01", subject: "Login bloqueado", reason: "Administrador bloqueado apos varias tentativas." });
    expect(p1.priority).toBe("p1");
    const p2 = await openPlatformRequest(admin, { category: "MAIL-01", subject: "E-mails nao chegam", reason: "Nenhum e-mail do sistema chega aos usuarios." });
    expect(p2.priority).toBe("p2");

    // Operadores da plataforma (owner/support) notificados; reader nÃ£o.
    const outbox = await queryAll<{ to_email: string; kind: string; subject: string }>(
      "SELECT to_email, kind, subject FROM email_outbox WHERE related_id = ?",
      [created.id],
    );
    const recipients = outbox.map((item) => item.to_email);
    expect(recipients).toContain(OWNER_EMAIL);
    expect(recipients).toContain(SUPPORT_EMAIL);
    expect(recipients).not.toContain(READER_EMAIL);
    expect(outbox.every((item) => item.kind === PLATFORM_OPERATOR_MAIL_KIND)).toBe(true);
    expect(outbox[0]?.subject).toContain(created.protocol as string);

    // Auditoria na empresa e em cmp_platform (sem conteÃºdo da mensagem).
    const tenantAudit = await queryOne<{ after_json: string }>(
      "SELECT after_json FROM audit_log WHERE company_id = 'cmp_corpservices' AND action = 'support.request.create' AND entity_id = ?",
      [created.id],
    );
    expect(tenantAudit?.after_json ?? "").toContain('"audience":"platform"');
    const platformAudit = await queryOne<{ after_json: string; actor_id: string }>(
      "SELECT after_json, actor_id FROM audit_log WHERE company_id = 'cmp_platform' AND action = 'platform.support.opened' AND entity_id = ?",
      [created.id],
    );
    expect(platformAudit?.actor_id).toBe(admin.id);
    expect(platformAudit?.after_json ?? "").toContain(created.protocol as string);
    expect(platformAudit?.after_json ?? "").not.toContain("Nenhum usuario consegue acessar");

    // Limite: 5 chamados abertos por solicitante.
    const fourth = await openPlatformRequest(admin);
    const fifth = await openPlatformRequest(admin);
    expect(fourth.id).toBeTruthy();
    expect(fifth.id).toBeTruthy();
    const sixth = await admin.api.post("/api/support/platform-requests", {
      category: "USO-01",
      subject: "Sexto chamado",
      reason: "Ja tenho cinco chamados abertos e este deve ser barrado.",
    });
    expect(sixth.status).toBe(409);
  });

  it("fila interna exclui platform; /my inclui para admin e nao para usuario comum", async () => {
    const common = await createUser(admin, {
      name: "Usuario Comum",
      email: "comum2@facil.test",
      roleId: await findRoleId("requester"),
      password: "SenhaDiferente#2026",
    });
    const platformReq = await openPlatformRequest(admin);

    const queue = await admin.api.get<{ items: { id: string }[] }>("/api/support/queue");
    expect(queue.status).toBe(200);
    expect(queue.body.items.some((item) => item.id === platformReq.id)).toBe(false);

    const myAdmin = await admin.api.get<{ items: { id: string; audience: string }[] }>("/api/support/my");
    expect(myAdmin.status).toBe(200);
    expect(myAdmin.body.items.some((item) => item.id === platformReq.id && item.audience === "platform")).toBe(true);

    const myCommon = await common.api.get<{ items: { id: string }[] }>("/api/support/my");
    expect(myCommon.status).toBe(200);
    expect(myCommon.body.items.some((item) => item.id === platformReq.id)).toBe(false);

    // Acesso ao detalhe: comum 403; support.manage nÃ£o-admin 403; admin 200.
    const internalSupport = await createInternalSupportUser(admin);
    expect((await common.api.get(`/api/support/requests/${platformReq.id}`)).status).toBe(403);
    expect((await internalSupport.api.get(`/api/support/requests/${platformReq.id}`)).status).toBe(403);
    expect((await admin.api.get(`/api/support/requests/${platformReq.id}`)).status).toBe(200);
  });

  it("token publico nao vale para chamado da plataforma (track 404)", async () => {
    const created = await openPlatformRequest(admin);
    const token = "token-publico-teste";
    await env.DB.prepare("UPDATE support_requests SET token_hash = ? WHERE id = ?")
      .bind(await sha256Hex(token), created.id)
      .run();
    const track = await new Api().get(`/api/support/track/${token}`);
    expect(track.status).toBe(404);
  });

  it("Painel: reader 403 em mutacao e support 403 em reset; support responde e owner reseta", async () => {
    const created = await openPlatformRequest(admin);

    // Fila e detalhe: qualquer staff lÃª (inclusive reader).
    expect((await team.reader.api.get("/api/platform/support/requests")).status).toBe(200);
    expect((await team.reader.api.get(`/api/platform/support/requests/${created.id}`)).status).toBe(200);

    // Reader nÃ£o mura nada.
    expect(
      (
        await team.reader.api.post(`/api/platform/support/requests/${created.id}/messages`, {
          body: "tentativa do leitor",
          visibility: "public",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await team.reader.api.patch(`/api/platform/support/requests/${created.id}`, {
          platformStatus: "in_progress",
        })
      ).status,
    ).toBe(403);

    // Support responde e muda status; mas NÃƒO pode resetar senha (papel owner/admin).
    const reply = await team.support.api.post(`/api/platform/support/requests/${created.id}/messages`, {
      body: "Ola! Vamos verificar o seu caso.",
      visibility: "public",
    });
    expect(reply.status).toBe(201);
    const patch = await team.support.api.patch(`/api/platform/support/requests/${created.id}`, {
      platformStatus: "waiting_customer",
      assigneeId: team.support.id,
      reason: "Aguardando retorno do cliente",
    });
    expect(patch.status).toBe(200);

    const supportReset = await team.support.api.post("/api/platform/security/reset-user-password", {
      email: admin.email,
      reason: `Chamado ${created.code}`,
    });
    expect(supportReset.status).toBe(403);

    const ownerReset = await team.owner.api.post<{ temporaryPassword?: string }>(
      "/api/platform/security/reset-user-password",
      { email: admin.email, reason: `Chamado ${created.code}` },
    );
    expect(ownerReset.status).toBe(200);
    expect(ownerReset.body.temporaryPassword).toBeTruthy();
    // A senha temporÃ¡ria nunca aparece na auditoria.
    const resetAudit = await queryAll<{ after_json: string | null }>(
      "SELECT after_json FROM audit_log WHERE action IN ('user.password.reset','user.reset_password')",
    );
    expect(JSON.stringify(resetAudit)).not.toContain(ownerReset.body.temporaryPassword as string);
  });

  it("nota interna invisivel ao tenant e ausente do outbox; resposta publica gera e-mail e first_response_at", async () => {
    const created = await openPlatformRequest(admin);

    const note = await team.support.api.post(`/api/platform/support/requests/${created.id}/messages`, {
      body: "NOTA INTERNA: verificar bloqueio no banco antes de responder.",
      visibility: "internal",
    });
    expect(note.status).toBe(201);

    // Tenant nÃ£o vÃª a nota; outbox nÃ£o recebe e-mail de nota interna.
    const tenantDetail = await admin.api.get<{ messages: { body: string; visibility?: string }[] }>(
      `/api/support/requests/${created.id}`,
    );
    expect(tenantDetail.status).toBe(200);
    expect(tenantDetail.body.messages.some((m) => m.body.includes("NOTA INTERNA"))).toBe(false);
    const outboxAfterNote = await countRows(
      "SELECT COUNT(*) AS total FROM email_outbox WHERE related_id = ? AND kind = 'platform_customer_notify'",
      [created.id],
    );
    expect(outboxAfterNote).toBe(0);

    // Resposta pÃºblica gera e-mail ao solicitante e grava first_response_at.
    const reply = await team.support.api.post(`/api/platform/support/requests/${created.id}/messages`, {
      body: "Resposta publica ao administrador da empresa.",
      visibility: "public",
    });
    expect(reply.status).toBe(201);

    const outbox = await queryAll<{ to_email: string; body: string; subject: string }>(
      "SELECT to_email, body, subject FROM email_outbox WHERE related_id = ? AND kind = 'platform_customer_notify'",
      [created.id],
    );
    expect(outbox.length).toBe(1);
    expect(outbox[0]?.to_email).toBe(admin.email);
    expect(outbox[0]?.subject).toContain(created.protocol as string);
    expect(outbox[0]?.body).toContain(created.protocol as string);
    // Corpo curto por evento: não copia a mensagem (nem a nota interna).
    expect(outbox[0]?.body).not.toContain("Resposta publica ao administrador da empresa.");
    expect(outbox[0]?.body).not.toContain("NOTA INTERNA");

    const row = await queryOne<{ first_response_at: string | null; platform_status: string }>(
      "SELECT first_response_at, platform_status FROM support_requests WHERE id = ?",
      [created.id],
    );
    expect(row?.first_response_at).toBeTruthy();
    expect(row?.platform_status).toBe("in_progress");

    // Tenant vÃª sÃ³ a resposta pÃºblica.
    const tenantAfter = await admin.api.get<{ messages: { body: string }[] }>(
      `/api/support/requests/${created.id}`,
    );
    const bodies = tenantAfter.body.messages.map((m) => m.body);
    expect(bodies).toContain("Resposta publica ao administrador da empresa.");
    expect(bodies.some((body) => body.includes("NOTA INTERNA"))).toBe(false);
  });

  it("transicao waiting_customer acumula pausa e estende os prazos", async () => {
    const created = await openPlatformRequest(admin);
    await team.support.api.post(`/api/platform/support/requests/${created.id}/messages`, {
      body: "Primeira resposta publica.",
      visibility: "public",
    });
    const before = await queryOne<{
      sla_due_first_response_at: string;
      sla_due_resolution_at: string;
      waiting_seconds: number;
    }>("SELECT sla_due_first_response_at, sla_due_resolution_at, waiting_seconds FROM support_requests WHERE id = ?", [
      created.id,
    ]);

    const toWaiting = await team.support.api.patch(`/api/platform/support/requests/${created.id}`, {
      platformStatus: "waiting_customer",
    });
    expect(toWaiting.status).toBe(200);
    const waitingRow = await queryOne<{ waiting_started_at: string | null; platform_status: string }>(
      "SELECT waiting_started_at, platform_status FROM support_requests WHERE id = ?",
      [created.id],
    );
    expect(waitingRow?.platform_status).toBe("waiting_customer");
    expect(waitingRow?.waiting_started_at).toBeTruthy();

    // Simula 2 horas de espera antes de sair do waiting.
    const startedMs = Date.parse(waitingRow?.waiting_started_at as string);
    const simulatedStart = new Date(startedMs - 2 * 60 * 60 * 1000).toISOString();
    await env.DB.prepare("UPDATE support_requests SET waiting_started_at = ? WHERE id = ?")
      .bind(simulatedStart, created.id)
      .run();

    const leave = await team.support.api.patch(`/api/platform/support/requests/${created.id}`, {
      platformStatus: "in_progress",
    });
    expect(leave.status).toBe(200);
    const after = await queryOne<{
      sla_due_first_response_at: string;
      sla_due_resolution_at: string;
      waiting_seconds: number;
      waiting_started_at: string | null;
      status: string;
    }>(
      "SELECT sla_due_first_response_at, sla_due_resolution_at, waiting_seconds, waiting_started_at, status FROM support_requests WHERE id = ?",
      [created.id],
    );
    expect(after?.waiting_started_at).toBeNull();
    expect(Number(after?.waiting_seconds)).toBeGreaterThanOrEqual(2 * 60 * 60 - 5);
    expect(Date.parse(after?.sla_due_first_response_at as string)).toBeGreaterThanOrEqual(
      Date.parse(before?.sla_due_first_response_at as string) + 2 * 60 * 60 * 1000 - 5000,
    );
    expect(Date.parse(after?.sla_due_resolution_at as string)).toBeGreaterThanOrEqual(
      Date.parse(before?.sla_due_resolution_at as string) + 2 * 60 * 60 * 1000 - 5000,
    );
    // Status legado sincronizado.
    expect(after?.status).toBe("in_progress");
  });

  it("anexos: cross-empresa 404, proprio tenant 200 com disposition seguro; nota interna com anexo invisivel", async () => {
    const created = await openPlatformRequest(admin);

    // Tenant admin envia um anexo (PNG) no proprio chamado.
    const form = new FormData();
    form.set("body", "Segue o print do erro.");
    form.append("files", new File([new Uint8Array(600).fill(7)], "print.png", { type: "image/png" }));
    const sent = await admin.api.postRaw<{ id: string }>(
      `/api/support/requests/${created.id}/messages`,
      form,
    );
    expect(sent.status).toBe(201);
    const attachment = await queryOne<{ id: string }>(
      "SELECT a.id FROM attachments a JOIN support_messages m ON m.id = a.entity_id WHERE m.request_id = ? LIMIT 1",
      [created.id],
    );
    assert(attachment, "anexo deveria existir");

    // Staff da plataforma baixa o anexo do prÃ³prio chamado: 200, inline + nosniff.
    const own = await team.reader.api.fetchRaw(
      "GET",
      `/api/platform/support/requests/${created.id}/attachments/${attachment.id}`,
    );
    expect(own.status).toBe(200);
    expect(own.headers.get("content-disposition") ?? "").toContain("inline");
    expect(own.headers.get("x-content-type-options")).toBe("nosniff");
    // Auditoria do download em cmp_platform.
    const dlAudit = await countRows(
      "SELECT COUNT(*) AS total FROM audit_log WHERE company_id = 'cmp_platform' AND action = 'platform.support.attachment_downloaded'",
    );
    expect(dlAudit).toBeGreaterThanOrEqual(1);

    // Empresa B (dados mÃ­nimos em SQL) com um chamado e anexo prÃ³prios.
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
         VALUES ('cmp_empresa_proto', 'empresa-proto', 'Empresa Proto LTDA', 'Empresa Proto', 'active', 'standard', ?, ?)`,
      ).bind(BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO support_requests
           (id, code, kind, status, audience, subject, priority, platform_status, requester_name,
            requester_email, reason, token_hash, created_at, updated_at, company_id)
         VALUES ('sup_b', 'SUP-2026-000099', 'help', 'queued', 'platform', 'B', 'p2', 'new',
                 'Admin B', 'admin@b.test', 'Chamado da empresa B', 'tok_b', ?, ?, 'cmp_empresa_proto')`,
      ).bind(BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO support_messages (id, request_id, author_type, author_name, body, visibility, created_at)
         VALUES ('msg_b', 'sup_b', 'requester', 'Admin B', 'Mensagem B', 'public', ?)`,
      ).bind(BASE_TS),
      env.DB.prepare(
        `INSERT INTO attachments
           (id, company_id, entity_type, entity_id, filename, mime_type, size_bytes, content, storage, created_at)
         VALUES ('att_b', 'cmp_empresa_proto', 'support_message', 'msg_b', 'segredo-b.txt', 'text/plain', 3, ?, 'd1', ?)`,
      ).bind(new TextEncoder().encode("abc").buffer, BASE_TS),
    ]);

    // Cross-empresa: pedir anexo da empresa B pelo chamado da empresa A â†’ 404.
    const cross = await team.owner.api.fetchRaw(
      "GET",
      `/api/platform/support/requests/${created.id}/attachments/att_b`,
    );
    expect(cross.status).toBe(404);

    // Tenant tentando baixar anexo da outra empresa pelo prÃ³prio chamado â†’ 404.
    const crossTenant = await admin.api.fetchRaw("GET", `/api/support/attachments/att_b`);
    expect(crossTenant.status).toBe(404);

    // Anexo de nota interna: staff baixa; tenant nÃ£o vÃª o id via detalhe nem baixa.
    // (Rota de plataforma aceita JSON sem anexo; anexo interno Ã© simulado via SQL.)
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO support_messages (id, request_id, author_type, author_name, body, visibility, created_at)
         VALUES ('msg_internal', ?, 'staff', 'Suporte Teste', 'nota', 'internal', ?)`,
      ).bind(created.id, BASE_TS),
      env.DB.prepare(
        `INSERT INTO attachments
           (id, company_id, entity_type, entity_id, filename, mime_type, size_bytes, content, storage, created_at)
         VALUES ('att_internal', 'cmp_corpservices', 'support_message', 'msg_internal', 'interno.txt',
                 'text/plain', 3, ?, 'd1', ?)`,
      ).bind(new TextEncoder().encode("xyz").buffer, BASE_TS),
    ]);
    const tenantInternal = await admin.api.fetchRaw("GET", `/api/support/attachments/att_internal`);
    expect(tenantInternal.status).toBe(404);
  });

  it("migration: linhas antigas viram company; pedido interno legado mantem semantica", async () => {
    // Pedido criado pelo fluxo interno existente (POST /requests) nasce company.
    const legacy = await new Api().post<{ id: string; token: string }>("/api/support/requests", {
      kind: "help",
      name: "Maria Souza",
      email: "maria.legado@facil.test",
      sector: "Recepcao",
      registration: "MAT-1",
      reason: "Pedido de ajuda pelo fluxo interno existente.",
    });
    expect(legacy.status).toBe(201);
    const row = await queryOne<{ audience: string; platform_status: string | null; priority: string }>(
      "SELECT audience, platform_status, priority FROM support_requests WHERE id = ?",
      [legacy.body.id],
    );
    expect(row?.audience).toBe("company");
    expect(row?.platform_status).toBeNull();
    expect(row?.priority).toBe("p2");

    // Backfill: linha inserida sem audience explicito recebe o DEFAULT company.
    await env.DB.prepare(
      `INSERT INTO support_requests
         (id, code, kind, status, requester_name, requester_email, reason, token_hash, created_at, updated_at, company_id)
       VALUES ('sup_old', 'SUP-2026-000077', 'help', 'queued', 'Antigo', 'antigo@facil.test',
               'Pedido antigo sem audience', 'hash_old', ?, ?, 'cmp_corpservices')`,
    )
      .bind(BASE_TS, BASE_TS)
      .run();
    const old = await queryOne<{ audience: string }>("SELECT audience FROM support_requests WHERE id = 'sup_old'");
    expect(old?.audience).toBe("company");

    // Coluna visibility existe em support_messages com default public.
    await env.DB.prepare(
      `INSERT INTO support_messages (id, request_id, author_type, author_name, body, created_at)
       VALUES ('msg_old', 'sup_old', 'requester', 'Antigo', 'mensagem', ?)`,
    )
      .bind(BASE_TS)
      .run();
    const msg = await queryOne<{ visibility: string }>("SELECT visibility FROM support_messages WHERE id = 'msg_old'");
    expect(msg?.visibility).toBe("public");
  });

  it("overview e busca global expÃµem contagens e codigo SUP- sem conteudo", async () => {
    const created = await openPlatformRequest(admin, {
      category: "SEG-01",
      subject: "Suspeita de acesso indevido",
      reason: "Vi um acesso que nao reconheco no historico.",
    });
    const overview = await team.reader.api.get<{ supportOpen: number; supportOverdueFirstResponse: number }>(
      "/api/platform/overview",
    );
    expect(overview.status).toBe(200);
    expect(overview.body.supportOpen).toBeGreaterThanOrEqual(1);
    expect(typeof overview.body.supportOverdueFirstResponse).toBe("number");

    const search = await team.reader.api.get<{ support: { id: string; code: string; subject: string }[] }>(
      `/api/platform/search?q=${encodeURIComponent(created.code)}`,
    );
    expect(search.status).toBe(200);
    expect(search.body.support.some((item) => item.id === created.id && item.code === created.code)).toBe(true);
    // Busca de conteÃºdo operacional nÃ£o retorna nada do chamado fora do cÃ³digo.
    expect(JSON.stringify(search.body.support)).not.toContain("acesso que nao reconheco");
  });

  it("protocolo FAC- unico global entre duas empresas (sequencial unico)", async () => {
    // Empresa B com admin prÃ³prio (SQL mÃ­nimo) para provar o sequencial global.
    const hashed = await hashPassword("EmpresaBSenha#2026");
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
         VALUES ('cmp_empresa_proto2', 'empresa-proto2', 'Empresa Proto2 LTDA', 'Empresa Proto2', 'active', 'standard', ?, ?)`,
      ).bind(BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
         VALUES ('role_admin_proto2', 'cmp_empresa_proto2', 'Administrador', 'admin', 'Admin B', 1, 1, ?, ?)`,
      ).bind(BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO settings (company_id, key, value, description, updated_at)
         VALUES ('cmp_empresa_proto2', 'setup.completed_at', ?, 'setup', ?)`,
      ).bind(BASE_TS, BASE_TS),
      env.DB.prepare(
        `INSERT INTO users (id, company_id, name, email, password_hash, password_salt, password_iterations,
                            role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
         VALUES ('usr_admin_proto2', 'cmp_empresa_proto2', 'Admin B', 'admin.b@facil.test', ?, ?, ?, 'role_admin_proto2', 1, 0, 0, ?, ?)`,
      ).bind(hashed.hash, hashed.salt, hashed.iterations, BASE_TS, BASE_TS),
    ]);
    const adminB = { api: await login("admin.b@facil.test", "EmpresaBSenha#2026") };

    const first = await openPlatformRequest(admin);
    const second = await openPlatformRequest(adminB);
    expect(first.protocol).toMatch(/^FAC-\d{4}-\d{6}$/);
    expect(second.protocol).toMatch(/^FAC-\d{4}-\d{6}$/);
    expect(first.protocol).not.toBe(second.protocol);
    const seq = (value: string | undefined) => Number((value ?? "").split("-").pop());
    expect(seq(second.protocol)).toBe(seq(first.protocol) + 1);
    // Unicidade tambÃ©m no banco (indice parcial unico).
    const uniqueCount = await countRows(
      "SELECT COUNT(DISTINCT protocol) AS total FROM support_requests WHERE audience = 'platform' AND protocol IS NOT NULL",
    );
    expect(uniqueCount).toBe(2);
    // Tentativa de duplicar protocolo Ã© recusada pelo Ã­ndice UNIQUE.
    let duplicateRejected = false;
    try {
      await env.DB.prepare(
        `INSERT INTO support_requests
           (id, code, protocol, kind, status, audience, requester_name, requester_email, reason,
            token_hash, created_at, updated_at, company_id)
         VALUES ('sup_dup', 'SUP-2026-000555', ?, 'help', 'queued', 'platform', 'X', 'x@x.test',
                 'dup', 'hash_dup', ?, ?, 'cmp_corpservices')`,
      )
        .bind(first.protocol, BASE_TS, BASE_TS)
        .run();
    } catch {
      duplicateRejected = true;
    }
    expect(duplicateRejected).toBe(true);
  });

  it("finalizar grava archived_at; reabrir limpa; fila por situacao/filtros e historico do tenant so admin", async () => {
    const req = await openPlatformRequest(admin);
    // Resposta pÃºblica inicial.
    await team.support.api.post(`/api/platform/support/requests/${req.id}/messages`, {
      body: "Primeira resposta.",
      visibility: "public",
    });

    // Fila operacional: ativo aparece; contagens por situaÃ§Ã£o.
    const activeList = await team.support.api.get<{ items: { id: string }[]; counts: Record<string, number> }>(
      "/api/platform/support/requests?situation=in_progress",
    );
    expect(activeList.status).toBe(200);
    expect(activeList.body.items.some((item) => item.id === req.id)).toBe(true);
    expect(activeList.body.counts.in_progress).toBeGreaterThanOrEqual(1);
    expect(typeof activeList.body.counts.open).toBe("number");
    expect(typeof activeList.body.counts.pending).toBe("number");
    expect(typeof activeList.body.counts.finished).toBe("number");
    expect(typeof activeList.body.counts.archived).toBe("number");

    // Finalizar â†’ archived_at gravado e arquivado sai da fila operacional.
    const finish = await team.support.api.patch(`/api/platform/support/requests/${req.id}`, {
      platformStatus: "resolved",
      reason: "Resolvido com o cliente",
    });
    expect(finish.status).toBe(200);
    const archivedRow = await queryOne<{ archived_at: string | null; platform_status: string }>(
      "SELECT archived_at, platform_status FROM support_requests WHERE id = ?",
      [req.id],
    );
    expect(archivedRow?.archived_at).toBeTruthy();
    expect(archivedRow?.platform_status).toBe("resolved");

    const operational = await team.support.api.get<{ items: { id: string }[] }>(
      "/api/platform/support/requests",
    );
    expect(operational.body.items.some((item) => item.id === req.id)).toBe(false);

    const archivedList = await team.support.api.get<{ items: { id: string; protocol: string | null; archivedAt: string | null }[] }>(
      "/api/platform/support/requests?archived=1",
    );
    expect(archivedList.body.items.some((item) => item.id === req.id && item.protocol === req.protocol && item.archivedAt)).toBe(true);

    // Busca global pelo protocolo acha o arquivado.
    const byProtocol = await team.reader.api.get<{ support: { id: string; protocol: string | null }[] }>(
      `/api/platform/search?q=${encodeURIComponent(req.protocol as string)}`,
    );
    expect(byProtocol.status).toBe(200);
    expect(byProtocol.body.support.some((item) => item.id === req.id)).toBe(true);

    // Arquivado: pÃºblico bloqueado (409), nota interna permitida.
    const publicBlocked = await team.support.api.post(`/api/platform/support/requests/${req.id}/messages`, {
      body: "Tentativa pÃºblica em arquivado.",
      visibility: "public",
    });
    expect(publicBlocked.status).toBe(409);
    const internalNote = await team.support.api.post(`/api/platform/support/requests/${req.id}/messages`, {
      body: "Nota interna permitida mesmo arquivado.",
      visibility: "internal",
    });
    expect(internalNote.status).toBe(201);

    // Tenant: histÃ³rico sÃ³ para admin; lista ativa exclui arquivado.
    const adminActive = await admin.api.get<{ items: { id: string }[] }>("/api/support/my");
    expect(adminActive.body.items.some((item) => item.id === req.id)).toBe(false);
    const adminHistory = await admin.api.get<{ items: { id: string; protocol: string | null; archivedAt: string | null }[] }>(
      "/api/support/my?archived=1",
    );
    expect(adminHistory.status).toBe(200);
    expect(adminHistory.body.items.some((item) => item.id === req.id && item.protocol === req.protocol)).toBe(true);

    const common = await createUser(admin, {
      name: "Usuario Comum",
      email: "comum3@facil.test",
      roleId: await findRoleId("requester"),
      password: "SenhaDiferente#2026",
    });
    expect((await common.api.get("/api/support/my?archived=1")).status).toBe(403);
    expect((await common.api.get(`/api/support/requests/${req.id}`)).status).toBe(403);

    // Reabrir (in_progress) limpa archived_at.
    const reopen = await team.support.api.patch(`/api/platform/support/requests/${req.id}`, {
      platformStatus: "in_progress",
      reason: "Reabertura",
    });
    expect(reopen.status).toBe(200);
    const reopenedRow = await queryOne<{ archived_at: string | null; platform_status: string }>(
      "SELECT archived_at, platform_status FROM support_requests WHERE id = ?",
      [req.id],
    );
    expect(reopenedRow?.archived_at).toBeNull();
    expect(reopenedRow?.platform_status).toBe("in_progress");
  });

  it("outbox do tenant nao lista notificacao aos operadores, mas a linha segue enfileirada e o retry da 404", async () => {
    const req = await openPlatformRequest(admin);
    const operatorMail = await queryOne<{ id: string; to_email: string; kind: string; status: string }>(
      `SELECT id, to_email, kind, status FROM email_outbox
        WHERE related_id = ? AND kind = ? LIMIT 1`,
      [req.id, PLATFORM_OPERATOR_MAIL_KIND],
    );
    assert(operatorMail, "notificacao ao operador deveria existir no email_outbox");
    expect([OWNER_EMAIL, SUPPORT_EMAIL]).toContain(operatorMail.to_email);
    expect(operatorMail.status).toBe("pending");

    // GET /outbox do tenant (staff) nÃ£o lista a notificaÃ§Ã£o ao operador.
    const outbox = await admin.api.get<{ items: { id: string; kind: string }[] }>("/api/support/outbox");
    expect(outbox.status).toBe(200);
    expect(outbox.body.items.some((item) => item.id === operatorMail.id)).toBe(false);
    expect(outbox.body.items.some((item) => item.kind === PLATFORM_OPERATOR_MAIL_KIND)).toBe(false);

    // Retry pelo tenant â†’ 404 (o e-mail do operador nÃ£o pertence ao tenant).
    const retry = await admin.api.post(`/api/support/outbox/${operatorMail.id}/retry`, {});
    expect(retry.status).toBe(404);

    // A linha continua no email_outbox, endereÃ§ada ao operador (enfileirada/entregÃ¡vel).
    const stillThere = await queryOne<{ id: string; to_email: string }>(
      "SELECT id, to_email FROM email_outbox WHERE id = ?",
      [operatorMail.id],
    );
    expect(stillThere?.to_email).toBe(operatorMail.to_email);
  });

  it("resposta publica apos protocolo: e-mail ao solicitante cita Protocolo e auditoria tem protocolo", async () => {
    const req = await openPlatformRequest(admin);
    const reply = await team.support.api.post(`/api/platform/support/requests/${req.id}/messages`, {
      body: "Resposta com protocolo.",
      visibility: "public",
    });
    expect(reply.status).toBe(201);
    const mail = await queryOne<{ subject: string; body: string; kind: string }>(
      "SELECT subject, body, kind FROM email_outbox WHERE related_id = ? AND to_email = ? ORDER BY created_at DESC LIMIT 1",
      [req.id, admin.email],
    );
    expect(mail?.subject).toContain(req.protocol as string);
    expect(mail?.body).toContain(req.protocol as string);
    expect(mail?.body.toLowerCase()).toContain("protocolo");
    expect(mail?.kind).toBe("platform_customer_notify");
    expect(mail?.body).not.toContain("Resposta com protocolo.");

    const audit = await queryOne<{ after_json: string }>(
      "SELECT after_json FROM audit_log WHERE company_id = 'cmp_platform' AND action = 'platform.support.reply' AND entity_id = ?",
      [req.id],
    );
    expect(audit?.after_json ?? "").toContain(req.protocol as string);
    expect(audit?.after_json ?? "").not.toContain("Resposta com protocolo.");
  });
});

describe("45: SLA â€” helper puro (horario util, fim de semana, pausa)", () => {
  it("addBusinessMinutes pula fim de semana e respeita 08:00-18:00 (America/Sao_Paulo)", () => {
    // Sexta 17:00 em SÃ£o Paulo (UTC-3) = 20:00Z. +120 min uteis:
    // 60 min ate 18:00 de sexta + 60 min na segunda a partir das 08:00 -> seg 09:00 local (12:00Z).
    const friday17 = "2026-01-02T20:00:00.000Z"; // sexta 02/01/2026 17:00 -03
    expect(addBusinessMinutes(friday17, 120)).toBe("2026-01-05T12:00:00.000Z");

    // Sabado 10:00 local -> +15 min = segunda 08:15 local (11:15Z).
    const saturday10 = "2026-01-03T13:00:00.000Z";
    expect(addBusinessMinutes(saturday10, 15)).toBe("2026-01-05T11:15:00.000Z");

    // Antes da abertura: segunda 07:00 local + 60 = segunda 09:00 local (12:00Z).
    const monday7 = "2026-01-05T10:00:00.000Z";
    expect(addBusinessMinutes(monday7, 60)).toBe("2026-01-05T12:00:00.000Z");

    // Dentro do horario: segunda 09:00 local (12:00Z) + 480 = segunda 17:00 local (20:00Z).
    expect(addBusinessMinutes("2026-01-05T12:00:00.000Z", 480)).toBe("2026-01-05T20:00:00.000Z");
  });

  it("computeSlaDue usa os alvos por prioridade e soma a espera acumulada", () => {
    const created = "2026-01-05T12:00:00.000Z"; // segunda 09:00 local
    const p0 = computeSlaDue(created, "p0", 0);
    expect(p0.firstResponseDueAt).toBe("2026-01-05T12:15:00.000Z");
    expect(p0.resolutionDueAt).toBe("2026-01-05T16:00:00.000Z"); // 09:00 + 4h = 13:00 local

    const withWait = computeSlaDue(created, "p0", 3600);
    expect(Date.parse(withWait.firstResponseDueAt) - Date.parse(p0.firstResponseDueAt)).toBe(3_600_000);
    expect(Date.parse(withWait.resolutionDueAt) - Date.parse(p0.resolutionDueAt)).toBe(3_600_000);
  });

  it("applyStatusToSla pausa em waiting_customer e estende os prazos ao sair", () => {
    const base = {
      platformStatus: "in_progress" as const,
      waitingStartedAt: null,
      waitingSeconds: 0,
      slaDueFirstResponseAt: "2026-01-05T12:15:00.000Z",
      slaDueResolutionAt: "2026-01-05T16:00:00.000Z",
    };
    const waiting = applyStatusToSla(base, "waiting_customer", "2026-01-05T13:00:00.000Z");
    expect(waiting.waitingStartedAt).toBe("2026-01-05T13:00:00.000Z");
    expect(waiting.slaDueResolutionAt).toBe("2026-01-05T16:00:00.000Z");

    const resumed = applyStatusToSla(waiting, "in_progress", "2026-01-05T15:00:00.000Z");
    expect(resumed.waitingStartedAt).toBeNull();
    expect(resumed.waitingSeconds).toBe(7200);
    expect(resumed.slaDueFirstResponseAt).toBe("2026-01-05T14:15:00.000Z");
    expect(resumed.slaDueResolutionAt).toBe("2026-01-05T18:00:00.000Z");
  });
});
