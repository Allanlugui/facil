import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/worker/util";
import {
  deliverOutbox,
  mailConfigCompanyForKind,
  mailConfigured,
  readPlatformMailConfig,
  readPlatformMailConfigFromEnv,
} from "../src/worker/mailer";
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
 * 46: Fase 2 â€” ajustes pÃ³s-teste do titular (preview local):
 *  - encerramento/cancelamento pelo admin cliente (sem/com justificativa,
 *    auditoria dupla, e-mail Ã  equipe, reabertura limpa cancelamento);
 *  - e-mails por movimentaÃ§Ã£o nos dois sentidos, kinds `platform_*`, corpo
 *    curto sem copiar mensagem, config de e-mail da PLATAFORMA (cmp_platform),
 *    invisÃ­veis na caixa de saÃ­da/retry do tenant;
 *  - upload de anexo pela equipe da plataforma reutilizando a validaÃ§Ã£o do
 *    suporte (papÃ©is, tipo, tamanho, visibilidade pÃºblica, R2 do tenant).
 */

const PLATFORM_COMPANY_ID = "cmp_platform";
const BASE_TS = "2026-01-01T00:00:00.000Z";
const PASSWORD = "OperadorSenha#2026";
const OWNER_EMAIL = "titular@facil.test";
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
  support: RoleActor;
  reader: RoleActor;
}> {
  return {
    owner: await seedPlatformUser("usr_plat_owner", OWNER_EMAIL, "role_platform_owner", "Titular Teste"),
    support: await seedPlatformUser("usr_plat_support", SUPPORT_EMAIL, "role_platform_support", "Suporte Teste"),
    reader: await seedPlatformUser("usr_plat_reader", READER_EMAIL, "role_platform_reader", "Leitor Teste"),
  };
}

async function createInternalSupportUser(admin: Actor): Promise<Actor> {
  const roleId = "role_internal_support_46";
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR IGNORE INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       VALUES (?, 'cmp_corpservices', 'Suporte interno', 'internal_support_46', 'Suporte interno', 0, 1, ?, ?)`,
    ).bind(roleId, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT OR IGNORE INTO role_permissions (role_id, permission_code) VALUES (?, 'support.manage')`,
    ).bind(roleId),
  ]);
  return createUser(admin, {
    name: "Suporte Interno",
    email: "suporte.interno46@facil.test",
    roleId,
    password: "InternoSenha#2026",
  });
}

async function setSetting(companyId: string, key: string, value: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO settings (company_id, key, value, description, updated_at)
     VALUES (?, ?, ?, '', ?)
     ON CONFLICT(company_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  )
    .bind(companyId, key, value, BASE_TS)
    .run();
}

interface CreatedPlatformRequest {
  id: string;
  code: string;
  protocol: string;
}

function pngForm(text: string | null, files: { name: string; type: string; bytes: Uint8Array }[]): FormData {
  const form = new FormData();
  if (text !== null) form.set("body", text);
  for (const file of files) {
    form.append("files", new File([file.bytes], file.name, { type: file.type }));
  }
  return form;
}

describe("46: ajustes Fase 2 â€” cancelar cliente, emails por evento, config plataforma e anexo staff", () => {
  let team: { owner: RoleActor; support: RoleActor; reader: RoleActor };
  let admin: Actor;

  beforeEach(async () => {
    await resetDatabase();
    team = await seedPlatformTeam();
    admin = await setupAdmin();
  });

  afterEach(async () => {
    try {
      await setSetting("cmp_corpservices", "mail.enabled", "false");
      await setSetting("cmp_corpservices", "mail.provider", "none");
      await setSetting("cmp_corpservices", "attachments.max_bytes", "20971520");
      await env.DB.prepare(`DELETE FROM settings WHERE company_id = ? AND key LIKE 'mail.%'`).bind(PLATFORM_COMPANY_ID).run();
      await resetDatabase();
    } catch {
      // best-effort
    }
  });

  async function openRequest(
    actor: { api: Api },
    input: { subject?: string; reason?: string } = {},
  ): Promise<CreatedPlatformRequest> {
    const response = await actor.api.post<CreatedPlatformRequest>("/api/support/platform-requests", {
      category: "USO-01",
      subject: input.subject ?? "Chamado de teste dos ajustes",
      reason: input.reason ?? "Descricao do chamado para validar os ajustes pos-teste.",
    });
    assert(response.status === 201, `abertura: ${response.status} ${JSON.stringify(response.body)}`);
    return response.body;
  }

  function replies(body: string) {
    return team.support.api.post(`/api/platform/support/requests/${body}/messages`, {
      body: "Resposta publica padrao.",
      visibility: "public",
    });
  }

  it("cancelar sem justificativa antes da 1a resposta; com resposta exige >=10; auditoria dupla e email a equipe", async () => {
    // Antes do 1o atendimento: justificativa opcional.
    const early = await openRequest(admin);
    const earlyCancel = await admin.api.post<{ ok: boolean; platformStatus: string }>(
      `/api/support/requests/${early.id}/cancel`,
      {},
    );
    expect(earlyCancel.status).toBe(200);
    expect(earlyCancel.body.platformStatus).toBe("closed");
    const earlyRow = await queryOne<{
      status: string;
      platform_status: string;
      archived_at: string | null;
      cancel_reason: string | null;
      cancelled_by: string | null;
      cancelled_at: string | null;
    }>("SELECT * FROM support_requests WHERE id = ?", [early.id]);
    expect(earlyRow?.status).toBe("resolved");
    expect(earlyRow?.platform_status).toBe("closed");
    expect(earlyRow?.archived_at).toBeTruthy();
    expect(earlyRow?.cancel_reason).toBeNull();
    expect(earlyRow?.cancelled_by).toBe(admin.id);
    expect(earlyRow?.cancelled_at).toBeTruthy();

    const tenantAudit = await queryOne<{ action: string; after_json: string }>(
      "SELECT action, after_json FROM audit_log WHERE company_id = 'cmp_corpservices' AND action = 'support.request.cancel' AND entity_id = ?",
      [early.id],
    );
    expect(tenantAudit?.after_json ?? "").toContain(early.protocol);
    const platformAudit = await queryOne<{ action: string; after_json: string; reason: string | null }>(
      "SELECT action, after_json, reason FROM audit_log WHERE company_id = 'cmp_platform' AND action = 'platform.support.closed_by_client' AND entity_id = ?",
      [early.id],
    );
    expect(platformAudit?.after_json ?? "").toContain(early.protocol);

    // JÃ¡ encerrado â†’ 409.
    expect((await admin.api.post(`/api/support/requests/${early.id}/cancel`, {})).status).toBe(409);

    // Depois da 1a resposta pÃºblica: justificativa obrigatÃ³ria (>=10).
    const later = await openRequest(admin);
    await replies(later.id);
    // atribui ao suporte para o e-mail de cancelamento ir sÃ³ ao responsÃ¡vel
    await team.support.api.patch(`/api/platform/support/requests/${later.id}`, { assigneeId: team.support.id });
    const missing = await admin.api.post(`/api/support/requests/${later.id}/cancel`, {});
    expect(missing.status).toBe(400);
    expect((missing.body as { error?: { details?: { reasonRequired?: boolean } } }).error?.details?.reasonRequired).toBe(true);
    const short = await admin.api.post(`/api/support/requests/${later.id}/cancel`, { reason: "curto" });
    expect(short.status).toBe(400);
    const reason = "Problema resolvido pelo proprio administrador da empresa";
    const okCancel = await admin.api.post(`/api/support/requests/${later.id}/cancel`, { reason });
    expect(okCancel.status).toBe(200);

    const auditReason = await queryOne<{ reason: string | null; after_json: string }>(
      "SELECT reason, after_json FROM audit_log WHERE company_id = 'cmp_platform' AND action = 'platform.support.closed_by_client' AND entity_id = ?",
      [later.id],
    );
    expect(auditReason?.reason).toBe(reason);
    expect(auditReason?.after_json ?? "").toContain(later.protocol);

    // E-mail de cancelamento: responsÃ¡vel (suporte), Ãºnico destinatÃ¡rio do evento.
    const cancelMails = await queryAll<{ to_email: string; kind: string; subject: string; body: string }>(
      "SELECT to_email, kind, subject, body FROM email_outbox WHERE related_id = ? AND subject LIKE '%Chamado encerrado pelo cliente%'",
      [later.id],
    );
    expect(cancelMails.length).toBe(1);
    expect(cancelMails[0]?.to_email).toBe(SUPPORT_EMAIL);
    expect(cancelMails[0]?.kind).toBe("platform_operator_notify");
    expect(cancelMails[0]?.body).toContain(later.protocol);
    expect(cancelMails[0]?.body).toContain("Motivo informado:");

    // Reabrir pelo Painel limpa cancel_* e archived_at.
    const reopen = await team.support.api.patch(`/api/platform/support/requests/${later.id}`, {
      platformStatus: "in_progress",
      reason: "Reaberto para revisao",
    });
    expect(reopen.status).toBe(200);
    const reopened = await queryOne<{
      archived_at: string | null;
      cancel_reason: string | null;
      cancelled_at: string | null;
      cancelled_by: string | null;
    }>("SELECT * FROM support_requests WHERE id = ?", [later.id]);
    expect(reopened?.archived_at).toBeNull();
    expect(reopened?.cancel_reason).toBeNull();
    expect(reopened?.cancelled_at).toBeNull();
    expect(reopened?.cancelled_by).toBeNull();
  });

  it("cancelar: nÃ£o-admin 403, ticket interno 404 e suporte interno 403", async () => {
    const created = await openRequest(admin);
    const common = await createUser(admin, {
      name: "Usuario Comum",
      email: "comum46@facil.test",
      roleId: await findRoleId("requester"),
      password: "SenhaDiferente#2026",
    });
    const internalSupport = await createInternalSupportUser(admin);
    expect((await common.api.post(`/api/support/requests/${created.id}/cancel`, {})).status).toBe(403);
    expect((await internalSupport.api.post(`/api/support/requests/${created.id}/cancel`, {})).status).toBe(403);

    // Ticket interno (audience company) â†’ 404 no endpoint de cancelamento.
    const internal = await admin.api.post<{ id: string }>("/api/support/requests", {
      kind: "help",
      name: "Maria Souza",
      email: "maria.cancel@facil.test",
      sector: "Recepcao",
      registration: "MAT-46",
      reason: "Pedido interno que nao pode usar o cancelamento da plataforma.",
    });
    expect(internal.status).toBe(201);
    expect((await admin.api.post(`/api/support/requests/${internal.body.id}/cancel`, {})).status).toBe(404);
  });

  it("e-mails por movimentaÃ§Ã£o: kinds platform_*, sem copiar mensagem, responsÃ¡vel Ãºnico e nota interna zero", async () => {
    const created = await openRequest(admin, { subject: "Assunto do chamado" });
    // a) criaÃ§Ã£o â†’ todos os operadores ativos (owner + support; reader fica fora)
    const creationMails = await queryAll<{ to_email: string; kind: string; body: string; subject: string }>(
      "SELECT to_email, kind, body, subject FROM email_outbox WHERE related_id = ? AND subject LIKE '%Novo chamado%'",
      [created.id],
    );
    const recipients = creationMails.map((m) => m.to_email).sort();
    expect(recipients).toEqual([OWNER_EMAIL, SUPPORT_EMAIL].sort());
    expect(creationMails.every((m) => m.kind === "platform_operator_notify")).toBe(true);
    const creationSubject = creationMails[0]?.subject ?? "";
    const creationBody = creationMails[0]?.body ?? "";
    expect(creationSubject).toBe(`[Facil] ${created.protocol} — novo chamado`);
    expect(creationSubject).not.toContain("SUP-");
    expect(creationBody.split("\n")).toContain(`Protocolo: ${created.protocol}`);
    expect((creationBody.match(/https?:\/\//g) ?? []).length).toBe(1);
    expect(creationBody).not.toContain("**");
    expect(creationBody).not.toContain("SEGREDO");

    // b) mensagem do cliente â†’ todos (sem responsÃ¡vel); nÃ£o copia o texto do cliente
    await admin.api.post(`/api/support/requests/${created.id}/messages`, {
      body: "SEGREDO DO CLIENTE NA MENSAGEM 123",
    });
    const customerMsgMails = await queryAll<{ to_email: string; kind: string; body: string }>(
      "SELECT to_email, kind, body FROM email_outbox WHERE related_id = ? AND subject LIKE '%Nova mensagem do cliente%'",
      [created.id],
    );
    expect(customerMsgMails.map((m) => m.to_email).sort()).toEqual([OWNER_EMAIL, SUPPORT_EMAIL].sort());
    expect(customerMsgMails[0]?.kind).toBe("platform_operator_notify");
    expect(customerMsgMails[0]?.body).not.toContain("SEGREDO DO CLIENTE");
    expect(customerMsgMails[0]?.body).toContain("Protocolo:");

    // Atribuir sem mudanÃ§a de status: nenhum e-mail novo (nem ao cliente).
    const beforeAssign = await countRows("SELECT COUNT(*) AS total FROM email_outbox WHERE related_id = ?", [created.id]);
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { assigneeId: team.support.id });
    expect(await countRows("SELECT COUNT(*) AS total FROM email_outbox WHERE related_id = ?", [created.id])).toBe(beforeAssign);

    // b com responsÃ¡vel: sÃ³ o responsÃ¡vel recebe.
    await admin.api.post(`/api/support/requests/${created.id}/messages`, { body: "Outra mensagem do cliente" });
    const assignedMsgMails = await queryAll<{ to_email: string }>(
      "SELECT to_email FROM email_outbox WHERE related_id = ? AND subject LIKE '%Nova mensagem do cliente%' ORDER BY created_at",
      [created.id],
    );
    expect(assignedMsgMails.filter((m) => m.to_email === SUPPORT_EMAIL).length).toBeGreaterThanOrEqual(2);
    expect(assignedMsgMails.filter((m) => m.to_email === OWNER_EMAIL).length).toBe(1);

    // Nota interna: zero e-mails (qualquer kind) e nenhum para o cliente.
    const beforeNote = await countRows("SELECT COUNT(*) AS total FROM email_outbox WHERE related_id = ?", [created.id]);
    await team.support.api.post(`/api/platform/support/requests/${created.id}/messages`, {
      body: "NOTA INTERNA SECRETA",
      visibility: "internal",
    });
    expect(await countRows("SELECT COUNT(*) AS total FROM email_outbox WHERE related_id = ?", [created.id])).toBe(beforeNote);

    // c) resposta pÃºblica â†’ 1 e-mail ao admin solicitante, sem copiar o texto da equipe.
    const reply = await team.support.api.post<{ platformStatus: string }>(
      `/api/platform/support/requests/${created.id}/messages`,
      { body: "RESPOSTA CONFIDENCIAL DA EQUIPE 456", visibility: "public" },
    );
    expect(reply.status).toBe(201);
    const replyMails = await queryAll<{ to_email: string; kind: string; subject: string; body: string }>(
      "SELECT to_email, kind, subject, body FROM email_outbox WHERE related_id = ? AND kind = 'platform_customer_notify'",
      [created.id],
    );
    expect(replyMails.length).toBe(1);
    expect(replyMails[0]?.to_email).toBe(admin.email);
    expect(replyMails[0]?.subject).toBe(`[Facil] ${created.protocol} — nova resposta`);
    expect((replyMails[0]?.body ?? "").split("\n")).toContain(`Protocolo: ${created.protocol}`);
    expect(replyMails[0]?.body).toContain("/ajuda/");
    expect((replyMails[0]?.body.match(/https?:\/\//g) ?? []).length).toBe(1);
    expect(replyMails[0]?.body).not.toContain("**");
    expect(replyMails[0]?.body).not.toContain("RESPOSTA CONFIDENCIAL DA EQUIPE");

    // d) transiÃ§Ãµes visÃ­veis ao cliente geram e-mail; prioridade e waiting_internal nÃ£o.
    const countCustomer = () =>
      countRows(
        "SELECT COUNT(*) AS total FROM email_outbox WHERE related_id = ? AND kind = 'platform_customer_notify'",
        [created.id],
      );
    let before = await countCustomer();
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { priority: "p1" });
    expect(await countCustomer()).toBe(before);
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { platformStatus: "waiting_internal" });
    expect(await countCustomer()).toBe(before);
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { platformStatus: "waiting_customer" });
    expect(await countCustomer()).toBe(before + 1);
    before = await countCustomer();
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { platformStatus: "resolved" });
    expect(await countCustomer()).toBe(before + 1);
    before = await countCustomer();
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { platformStatus: "closed" });
    expect(await countCustomer()).toBe(before + 1);
    before = await countCustomer();
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { platformStatus: "in_progress" });
    expect(await countCustomer()).toBe(before + 1);
    const lastMail = await queryOne<{ subject: string }>(
      "SELECT subject FROM email_outbox WHERE related_id = ? AND kind = 'platform_customer_notify' ORDER BY created_at DESC LIMIT 1",
      [created.id],
    );
    expect(lastMail?.subject).toBe(`[Facil] ${created.protocol} — chamado reaberto`);
  });

  it("entrega usa a config de e-mail da plataforma (cmp_platform) mesmo com o mail do tenant desligado", async () => {
    // Tenant com e-mail desligado; plataforma com provedor "fake" (configurado,
    // mas o envio lanÃ§a 'Provedor desconhecido' sem rede): o evento plataforma
    // Ã© tentado (failed 1) â€” se usasse a config do tenant ficaria pending/skipped.
    await setSetting("cmp_corpservices", "mail.enabled", "false");
    await setSetting("cmp_corpservices", "mail.provider", "none");
    await setSetting(PLATFORM_COMPANY_ID, "mail.enabled", "true");
    await setSetting(PLATFORM_COMPANY_ID, "mail.provider", "fake");
    await setSetting(PLATFORM_COMPANY_ID, "mail.api_key", "chave-teste");
    await setSetting(PLATFORM_COMPANY_ID, "mail.from", "plataforma@facil.test");

    expect(mailConfigCompanyForKind("platform_operator_notify", "cmp_x")).toBe(PLATFORM_COMPANY_ID);
    expect(mailConfigCompanyForKind("platform_customer_notify", "cmp_x")).toBe(PLATFORM_COMPANY_ID);
    expect(mailConfigCompanyForKind("support_message", "cmp_x")).toBe("cmp_x");

    const created = await openRequest(admin);
    const mail = await queryOne<{ status: string; error: string | null; kind: string }>(
      "SELECT status, error, kind FROM email_outbox WHERE related_id = ? AND kind = 'platform_operator_notify' LIMIT 1",
      [created.id],
    );
    expect(mail?.kind).toBe("platform_operator_notify");
    expect(mail?.status).toBe("failed");
    expect(mail?.error ?? "").toContain("Provedor de e-mail desconhecido");

    // E-mail comum do tenant (pedido interno) nÃ£o Ã© afetado: fica pending (tenant desligado).
    const internal = await admin.api.post<{ id: string }>("/api/support/requests", {
      kind: "help",
      name: "Maria Souza",
      email: "maria.mail46@facil.test",
      sector: "Recepcao",
      registration: "MAT-46",
      reason: "Pedido interno para conferir que o mail do tenant segue desligado.",
    });
    expect(internal.status).toBe(201);
    const tenantMail = await queryOne<{ status: string }>(
      "SELECT status FROM email_outbox WHERE related_id = ? AND kind = 'support_request' LIMIT 1",
      [internal.body.id],
    );
    expect(tenantMail?.status).toBe("pending");
  });

  it("override de env PLATFORM_MAIL_*: kinds plataforma preferem env quando cmp_platform está sem settings; comuns seguem no tenant", async () => {
    await env.DB.prepare(`DELETE FROM settings WHERE company_id = ? AND key LIKE 'mail.%'`).bind(PLATFORM_COMPANY_ID).run();
    await setSetting("cmp_corpservices", "mail.enabled", "false");
    await setSetting("cmp_corpservices", "mail.provider", "none");

    // Env incompleto: não configurado.
    expect(mailConfigured(readPlatformMailConfigFromEnv({ PLATFORM_MAIL_ENABLED: "true" }))).toBe(false);
    // Env Gmail completo (mesmo shape do provedor gmail já existente).
    const smtpEnv = {
      PLATFORM_MAIL_ENABLED: "true",
      PLATFORM_MAIL_PROVIDER: "gmail",
      PLATFORM_MAIL_SMTP_USER: "plataforma@facil.test",
      PLATFORM_MAIL_SMTP_PASS: "senha-app-teste",
      PLATFORM_MAIL_SMTP_HOST: "smtp.exemplo.test",
      PLATFORM_MAIL_SMTP_PORT: "587",
      PLATFORM_MAIL_FROM: "plataforma@facil.test",
      PLATFORM_MAIL_FROM_NAME: "Equipe Facil",
    };
    const envConfig = readPlatformMailConfigFromEnv(smtpEnv);
    expect(mailConfigured(envConfig)).toBe(true);
    expect(envConfig.provider).toBe("gmail");
    expect(envConfig.smtpHost).toBe("smtp.exemplo.test");
    expect(envConfig.smtpPort).toBe(587);
    expect(envConfig.smtpUser).toBe("plataforma@facil.test");
    expect(envConfig.gmailAppPassword).toBe("senha-app-teste");
    expect(envConfig.from).toBe("plataforma@facil.test");
    expect(envConfig.senderName).toBe("Equipe Facil");

    // Settings de cmp_platform ausentes/desabilitadas → usa env.
    const selected = await readPlatformMailConfig(env.DB, smtpEnv);
    expect(selected.provider).toBe("gmail");
    expect(selected.smtpHost).toBe("smtp.exemplo.test");

    // Settings completos em cmp_platform têm prioridade sobre o env.
    await setSetting(PLATFORM_COMPANY_ID, "mail.enabled", "true");
    await setSetting(PLATFORM_COMPANY_ID, "mail.provider", "fake-settings");
    await setSetting(PLATFORM_COMPANY_ID, "mail.api_key", "chave-settings");
    await setSetting(PLATFORM_COMPANY_ID, "mail.from", "settings@facil.test");
    const preferred = await readPlatformMailConfig(env.DB, smtpEnv);
    expect(preferred.provider).toBe("fake-settings");
    expect(preferred.from).toBe("settings@facil.test");
    await env.DB.prepare(`DELETE FROM settings WHERE company_id = ? AND key LIKE 'mail.%'`).bind(PLATFORM_COMPANY_ID).run();

    // Entrega por linha: kind plataforma usa env; kind comum (tenant desligado)
    // NÃO herda o env da plataforma e fica pendente.
    const now = "2027-01-01T00:00:00.000Z";
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO email_outbox (id, company_id, to_email, subject, body, kind, related_id, status, error, created_at, sent_at)
         VALUES ('mail_platform_env', 'cmp_corpservices', 'operador@facil.test', 'Evento plataforma', 'corpo',
                 'platform_operator_notify', 'req_x', 'pending', NULL, ?, NULL)`,
      ).bind(now),
      env.DB.prepare(
        `INSERT INTO email_outbox (id, company_id, to_email, subject, body, kind, related_id, status, error, created_at, sent_at)
         VALUES ('mail_tenant_comum', 'cmp_corpservices', 'cliente@facil.test', 'Evento tenant', 'corpo',
                 'support_message', 'req_y', 'pending', NULL, ?, NULL)`,
      ).bind(now),
    ]);
    const envFake = {
      PLATFORM_MAIL_ENABLED: "true",
      PLATFORM_MAIL_PROVIDER: "fake",
      PLATFORM_MAIL_API_KEY: "chave-env",
      PLATFORM_MAIL_FROM: "plataforma@facil.test",
    };
    const result = await deliverOutbox(
      env.DB,
      "cmp_corpservices",
      ["mail_platform_env", "mail_tenant_comum"],
      envFake,
    );
    expect(result.attempted).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.skipped).toBe(false);
    const platformRow = await queryOne<{ status: string; error: string | null }>(
      "SELECT status, error FROM email_outbox WHERE id = 'mail_platform_env'",
    );
    expect(platformRow?.status).toBe("failed");
    expect(platformRow?.error ?? "").toContain("Provedor de e-mail desconhecido");
    const tenantRow = await queryOne<{ status: string }>(
      "SELECT status FROM email_outbox WHERE id = 'mail_tenant_comum'",
    );
    expect(tenantRow?.status).toBe("pending");
  });

  it("outbox/retry do tenant ignoram todos os kinds platform_* (mas as linhas seguem enfileiradas ao destino)", async () => {
    const created = await openRequest(admin);
    await team.support.api.post(`/api/platform/support/requests/${created.id}/messages`, {
      body: "Resposta publica.",
      visibility: "public",
    });
    const rows = await queryAll<{ id: string; kind: string; to_email: string }>(
      "SELECT id, kind, to_email FROM email_outbox WHERE related_id = ?",
      [created.id],
    );
    expect(rows.some((r) => r.kind === "platform_operator_notify")).toBe(true);
    expect(rows.some((r) => r.kind === "platform_customer_notify")).toBe(true);

    const outbox = await admin.api.get<{ items: { id: string; kind: string }[] }>("/api/support/outbox");
    expect(outbox.status).toBe(200);
    expect(outbox.body.items.some((item) => item.kind.startsWith("platform_"))).toBe(false);
    expect(outbox.body.items.some((item) => rows.some((r) => r.id === item.id))).toBe(false);
    for (const row of rows) {
      const retry = await admin.api.post(`/api/support/outbox/${row.id}/retry`, {});
      expect(retry.status).toBe(404);
    }
    // Linhas continuam no banco com o destinatÃ¡rio correto.
    for (const row of rows) {
      const still = await queryOne<{ to_email: string }>("SELECT to_email FROM email_outbox WHERE id = ?", [row.id]);
      expect(still?.to_email).toBe(row.to_email);
    }
  });

  it("upload de anexo pela equipe: pÃºblico com R2 do tenant, papÃ©is, tipo/tamanho, nota interna recusada", async () => {
    const created = await openRequest(admin);
    const bytes = new Uint8Array(500).fill(7);

    // Reader nÃ£o envia anexo.
    expect(
      (
        await team.reader.api.postRaw(
          `/api/platform/support/requests/${created.id}/attachments`,
          pngForm("tentativa leitor", [{ name: "leitor.png", type: "image/png", bytes }]),
        )
      ).status,
    ).toBe(403);

    // Suporte envia resposta pÃºblica com anexo (arquivo + texto opcional).
    const uploaded = await team.support.api.postRaw<{ id: string; visibility: string; attachmentCount: number }>(
      `/api/platform/support/requests/${created.id}/attachments`,
      pngForm("Segue o print solicitado.", [{ name: "print.png", type: "image/png", bytes }]),
    );
    expect(uploaded.status).toBe(201);
    expect(uploaded.body.visibility).toBe("public");
    expect(uploaded.body.attachmentCount).toBe(1);

    const message = await queryOne<{ id: string; visibility: string; body: string }>(
      "SELECT id, visibility, body FROM support_messages WHERE id = ?",
      [uploaded.body.id],
    );
    expect(message?.visibility).toBe("public");
    expect(message?.body).toBe("Segue o print solicitado.");
    const attachment = await queryOne<{ id: string; company_id: string; r2_key: string; storage: string; filename: string }>(
      "SELECT id, company_id, r2_key, storage, filename FROM attachments WHERE entity_id = ?",
      [uploaded.body.id],
    );
    assert(attachment, "anexo deveria existir");
    expect(attachment.company_id).toBe("cmp_corpservices");
    expect(attachment.storage).toBe("r2");
    expect(attachment.r2_key).toMatch(/^t\/cmp_corpservices\/support\//);

    // Tenant vÃª o anexo na conversa e baixa.
    const tenantDetail = await admin.api.get<{ messages: { id: string; attachments: { id: string; filename: string }[] }[] }>(
      `/api/support/requests/${created.id}`,
    );
    expect(tenantDetail.status).toBe(200);
    const inThread = tenantDetail.body.messages.find((m) => m.id === uploaded.body.id);
    expect(inThread?.attachments[0]?.filename).toBe("print.png");
    const download = await admin.api.fetchRaw("GET", `/api/support/attachments/${attachment.id}`);
    expect(download.status).toBe(200);

    // Auditoria sem nome de arquivo em claro; e-mail ao solicitante com protocolo.
    const audit = await queryOne<{ after_json: string }>(
      "SELECT after_json FROM audit_log WHERE company_id = 'cmp_platform' AND action = 'platform.support.attachment_upload' AND entity_id = ?",
      [created.id],
    );
    expect(audit?.after_json ?? "").toContain(created.protocol);
    expect(audit?.after_json ?? "").not.toContain("print.png");
    const mail = await queryOne<{ kind: string; subject: string; body: string }>(
      "SELECT kind, subject, body FROM email_outbox WHERE related_id = ? AND kind = 'platform_customer_notify' ORDER BY created_at DESC LIMIT 1",
      [created.id],
    );
    expect(mail?.kind).toBe("platform_customer_notify");
    expect(mail?.subject).toContain(created.protocol);
    expect(mail?.body).toContain(created.protocol);

    // Nota interna nÃ£o aceita anexo nesta rodada.
    const internalForm = pngForm("nota com anexo", [{ name: "interno.png", type: "image/png", bytes }]);
    internalForm.set("visibility", "internal");
    const internalTry = await team.support.api.postRaw(
      `/api/platform/support/requests/${created.id}/attachments`,
      internalForm,
    );
    expect(internalTry.status).toBe(400);

    // Tipo nÃ£o permitido e arquivo vazio.
    const badType = await team.support.api.postRaw(
      `/api/platform/support/requests/${created.id}/attachments`,
      pngForm(null, [{ name: "virus.exe", type: "application/x-msdownload", bytes }]),
    );
    expect(badType.status).toBe(400);
    const empty = await team.support.api.postRaw(
      `/api/platform/support/requests/${created.id}/attachments`,
      pngForm(null, [{ name: "vazio.png", type: "image/png", bytes: new Uint8Array(0) }]),
    );
    expect(empty.status).toBe(400);

    // Teto por arquivo do tenant (config `attachments.max_bytes`).
    await setSetting("cmp_corpservices", "attachments.max_bytes", "100");
    const tooBig = await team.support.api.postRaw(
      `/api/platform/support/requests/${created.id}/attachments`,
      pngForm(null, [{ name: "grande.png", type: "image/png", bytes: new Uint8Array(300).fill(1) }]),
    );
    expect(tooBig.status).toBe(400);
    await setSetting("cmp_corpservices", "attachments.max_bytes", "20971520");

    // Arquivado: anexo/resposta pÃºblica bloqueados (409).
    await team.support.api.patch(`/api/platform/support/requests/${created.id}`, { platformStatus: "resolved" });
    const archived = await team.support.api.postRaw(
      `/api/platform/support/requests/${created.id}/attachments`,
      pngForm(null, [{ name: "depois.png", type: "image/png", bytes }]),
    );
    expect(archived.status).toBe(409);

    // Owner/admin tambÃ©m podem enviar anexo em chamado ativo de outro teste.
    const second = await openRequest(admin);
    const ownerUpload = await team.owner.api.postRaw(
      `/api/platform/support/requests/${second.id}/attachments`,
      pngForm("anexo do titular", [{ name: "titular.pdf", type: "application/pdf", bytes }]),
    );
    expect(ownerUpload.status).toBe(201);
  });
});
