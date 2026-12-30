/**
 * Administração da plataforma (Fase F3, D-84).
 *
 * Acessível apenas à conta de plataforma (`users.is_platform_admin=1`, empresa
 * `cmp_platform`, perfil `platform_admin`). Essa conta gerencia empresas, mas
 * nunca lê nem escreve dados de empresa cliente: `requirePlatformAdmin` cobre
 * todo este router e `requireAuth` bloqueia a conta de plataforma nas rotas de
 * tenant.
 */
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { currentUser, requirePlatformAdmin } from "../auth";
import { clientInfo, recordAudit } from "../audit";
import {
  collectCompanyR2Keys,
  computeDeletionCounts,
  deleteCompanyRows,
  deleteR2Keys,
  previewCompanyDeletion,
} from "../company-delete";
import { exportCompanyArchive } from "../company-export";
import { auditStatement } from "../audit";
import { allRows, countRows, oneRow } from "../db";
import { badRequest, conflict, forbidden, notFound, parseBody } from "../errors";
import { listCompanies, provisionCompany } from "../provisioning";
import { DEFAULT_COMPANY_ID, PLATFORM_COMPANY_ID } from "../tenant";
import { hashPassword, nowIso, randomToken } from "../util";
import { LOGIN_MAX_FAILURES, LOGIN_WINDOW_MINUTES } from "./auth";

const router = new Hono<AppEnv>();
router.use("*", requirePlatformAdmin);

/* -------------------------------------------------------------------------- */
/* Esquemas                                                                   */
/* -------------------------------------------------------------------------- */

const emailSchema = z.string().trim().toLowerCase().email("E-mail inválido.");

const createCompanyBody = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Informe um slug com pelo menos 3 caracteres.")
    .max(40, "O slug deve ter no máximo 40 caracteres.")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífen simples."),
  name: z.string().trim().min(2, "Informe o nome da empresa.").max(120),
  legalName: z.string().trim().max(160).nullish(),
  timezone: z.string().trim().max(60).nullish(),
  admin: z.object({
    name: z.string().trim().min(2, "Informe o nome do administrador.").max(120),
    email: emailSchema,
  }),
});

const companyStatusBody = z.object({
  status: z.enum(["active", "suspended"]),
});

/** Desbloqueio auditado de login (release 0.32.0): só e-mail + motivo. */
const resetLoginThrottleBody = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  reason: z.string().trim().max(200).optional(),
});

/**
 * Confirmação da eliminação (release 0.29.0). A frase e o slug são
 * reconferidos manualmente na rota (400) e as contagens são revalidadas
 * contra o banco (409) antes de qualquer exclusão.
 */
const deleteCompanyBody = z.object({
  confirmSlug: z.string().min(1).max(40),
  expectedTotalRows: z.number().int().min(0),
  confirmPhrase: z.string().min(1).max(20),
});

const DELETE_CONFIRM_PHRASE = "ELIMINAR";

interface CompanyRow {
  id: string;
  slug: string;
  legal_name: string;
  trade_name: string;
  status: string;
  plan: string;
}

async function findCompany(db: D1Database, id: string): Promise<CompanyRow | null> {
  return oneRow<CompanyRow>(
    db,
    `SELECT id, slug, legal_name, trade_name, status, plan FROM companies WHERE id = ?`,
    [id],
  );
}

/* -------------------------------------------------------------------------- */
/* Rotas                                                                      */
/* -------------------------------------------------------------------------- */

/** Lista empresas da plataforma (a empresa de plataforma aparece ao final). */
router.get("/companies", async (c) => {
  const companyId = currentUser(c).companyId;
  const companies = await listCompanies(c.env.DB);
  return c.json({ items: companies, platformCompanyId: companyId });
});

/**
 * Provisiona uma empresa cliente completa. Idempotente pelo `slug`: a segunda
 * chamada devolve a empresa existente com `created: false`, sem duplicar
 * usuário, perfil, configuração ou estrutura.
 */
router.post("/companies", async (c) => {
  const actor = currentUser(c);
  const body = await parseBody(c, createCompanyBody);
  const info = clientInfo(c);

  const result = await provisionCompany(
    c.env.DB,
    { id: actor.id, name: actor.name },
    {
      slug: body.slug,
      name: body.name,
      legalName: body.legalName,
      timezone: body.timezone,
      adminName: body.admin.name,
      adminEmail: body.admin.email,
    },
    info,
  );

  if (!result.created) {
    // A empresa já existia: o único efeito é a trilha de auditoria da tentativa.
    await recordAudit(c.env.DB, {
      companyId: info.companyId,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: "company.provision.idempotent",
      entityType: "company",
      entityId: result.company.id,
      after: { slug: result.company.slug, created: false },
      ip: info.ip,
      userAgent: info.userAgent,
    });
    return c.json(result, 200);
  }

  return c.json(result, 201);
});

/**
 * Suspende ou reativa uma empresa cliente (ciclo de desligamento, F6).
 *
 * Suspender bloqueia login e sessões existentes (`companies.status =
 * 'suspended'`) sem tocar em nenhum dado: a empresa continua íntegra para
 * reativação ou para a exportação/eliminação posteriores. A empresa de
 * plataforma nunca pode ser suspensa.
 */
router.patch("/companies/:id/status", async (c) => {
  const actor = currentUser(c);
  const companyId = c.req.param("id");
  const body = await parseBody(c, companyStatusBody);
  const company = await findCompany(c.env.DB, companyId);
  if (!company) throw notFound("Empresa não encontrada.");
  if (company.id === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não pode ser suspensa.");
  }

  const info = clientInfo(c);
  const ts = nowIso();
  if (company.status === body.status) {
    return c.json({
      company: { id: company.id, slug: company.slug, name: company.trade_name, status: company.status },
    });
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(`UPDATE companies SET status = ?, updated_at = ? WHERE id = ?`).bind(
      body.status,
      ts,
      company.id,
    ),
  ];
  if (body.status === "suspended") {
    // Invalida sessões ativas da empresa; os dados ficam intactos.
    statements.push(
      c.env.DB.prepare(
        `DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)`,
      ).bind(company.id),
    );
  }
  await c.env.DB.batch(statements);

  await recordAudit(c.env.DB, {
    companyId: info.companyId,
    actor: { id: actor.id, name: actor.name },
    module: "platform",
    action: body.status === "suspended" ? "company.suspend" : "company.resume",
    entityType: "company",
    entityId: company.id,
    before: { status: company.status },
    after: { status: body.status },
    ip: info.ip,
    userAgent: info.userAgent,
  });

  return c.json({
    company: { id: company.id, slug: company.slug, name: company.trade_name, status: body.status },
  });
});

/**
 * Exportação completa de uma empresa cliente (dados + anexos) em ZIP.
 *
 * Exceção documentada à regra de a plataforma não ler dados de tenant: é uma
 * rotina de desligamento/LGPD, disparada pelo super-admin, somente-leitura,
 * auditada (`company.export`) e restrita à empresa indicada. Ver
 * `docs/RETENCAO-LGPD.md`.
 */
router.get("/companies/:id/export", async (c) => {
  const actor = currentUser(c);
  const companyId = c.req.param("id");
  const company = await findCompany(c.env.DB, companyId);
  if (!company) throw notFound("Empresa não encontrada.");
  if (company.id === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não possui dados exportáveis.");
  }

  const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS ?? null;
  const generatedAt = nowIso();
  const result = await exportCompanyArchive(
    c.env.DB,
    bucket,
    {
      id: company.id,
      slug: company.slug,
      tradeName: company.trade_name,
      status: company.status,
      plan: company.plan,
    },
    generatedAt,
  );

  const info = clientInfo(c);
  await recordAudit(c.env.DB, {
    companyId: info.companyId,
    actor: { id: actor.id, name: actor.name },
    module: "platform",
    action: "company.export",
    entityType: "company",
    entityId: company.id,
    after: {
      slug: company.slug,
      tables: Object.keys(result.tableCounts).length,
      attachmentFiles: result.attachmentFiles,
      r2Objects: result.r2Objects,
      bytes: result.bytes.byteLength,
    },
    ip: info.ip,
    userAgent: info.userAgent,
  });

  return new Response(result.bytes, {
    headers: {
      "content-type": "application/zip",
      "content-length": String(result.bytes.byteLength),
      "content-disposition": `attachment; filename="${result.fileName}"`,
      "cache-control": "private, no-store",
    },
  });
});

/**
 * Auditoria da plataforma (0.30.0) — somente eventos gravados na empresa de
 * plataforma (`cmp_platform`), para o Painel Plataforma externo.
 *
 * Nunca expõe eventos de empresas clientes: o `company_id` é fixo no
 * servidor (não vem da query) e qualquer tentativa de filtrar por empresa
 * (`companyId`/`company_id`) é recusada com 400. Query params em allowlist:
 * `limit` (1..100, padrão 50), `offset` (>= 0), `action` e `entityId`.
 */
router.get("/audit", async (c) => {
  const url = new URL(c.req.url);
  if (url.searchParams.has("companyId") || url.searchParams.has("company_id")) {
    throw badRequest("Filtro de empresa não é permitido.");
  }

  const intParam = (name: string, fallback: number, min: number, max: number): number => {
    const raw = url.searchParams.get(name);
    if (raw === null || raw.trim() === "") return fallback;
    if (!/^\d+$/.test(raw.trim())) {
      throw badRequest(`Parâmetro ${name} inválido.`);
    }
    const value = Number(raw.trim());
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw badRequest(`Parâmetro ${name} fora do intervalo permitido (${min}..${max}).`);
    }
    return value;
  };

  const limit = intParam("limit", 50, 1, 100);
  const offset = intParam("offset", 0, 0, 100_000);

  const action = url.searchParams.get("action")?.trim() ?? "";
  if (action && (action.length > 80 || !/^[A-Za-z0-9._-]+$/.test(action))) {
    throw badRequest("Parâmetro action inválido.");
  }
  const entityId = url.searchParams.get("entityId")?.trim() ?? "";
  if (entityId && (entityId.length > 80 || !/^[A-Za-z0-9._:@-]+$/.test(entityId))) {
    throw badRequest("Parâmetro entityId inválido.");
  }

  const clauses: string[] = ["a.company_id = ?"];
  const params: (string | number)[] = [PLATFORM_COMPANY_ID];
  if (action) {
    clauses.push("a.action = ?");
    params.push(action);
  }
  if (entityId) {
    clauses.push("a.entity_id = ?");
    params.push(entityId);
  }
  const where = `WHERE ${clauses.join(" AND ")}`;

  const total = await countRows(c.env.DB, `SELECT COUNT(*) FROM audit_log a ${where}`, params);
  const rows = await allRows<{
    id: string;
    module: string;
    action: string;
    entity_type: string | null;
    entity_id: string | null;
    actor_id: string | null;
    actor_name: string;
    result: string;
    reason: string | null;
    created_at: string;
  }>(
    c.env.DB,
    `SELECT a.id, a.module, a.action, a.entity_type, a.entity_id, a.actor_id, a.actor_name,
            a.result, a.reason, a.created_at
       FROM audit_log a ${where}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return c.json({
    items: rows.map((row) => ({
      id: row.id,
      module: row.module,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      actorId: row.actor_id,
      actorName: row.actor_name,
      result: row.result,
      reason: row.reason,
      createdAt: row.created_at,
    })),
    total,
    limit,
    offset,
  });
});

/**
 * Prévia de impacto da eliminação de uma empresa (somente-leitura, 0.29.0).
 *
 * Devolve as contagens por tabela das 43 tabelas com `company_id` + 16
 * filhas + `sessions`, o total de linhas e quantos objetos R2 seriam apagados
 * (`t/{company_id}/` + chaves de anexos da empresa). Não baixa binários, não
 * apaga nada e não grava segredo algum na resposta.
 */
router.get("/companies/:id/deletion-preview", async (c) => {
  const companyId = c.req.param("id");
  const company = await findCompany(c.env.DB, companyId);
  if (!company) throw notFound("Empresa não encontrada.");
  if (company.id === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não pode ser eliminada.");
  }

  const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS ?? null;
  const preview = await previewCompanyDeletion(c.env.DB, bucket, company, nowIso());
  return c.json(preview);
});

/**
 * Eliminação definitiva de uma empresa cliente (0.29.0) — única operação
 * destrutiva em massa do sistema, restrita à conta de plataforma.
 *
 * Guardas, nesta ordem (nada é apagado antes de TODAS passarem):
 *  a) empresa existe (404) e não é `cmp_platform` (400);
 *  b) empresa `suspended` (409) — o rito é active -> suspended -> exportação
 *     -> eliminação; empresa ativa nunca é eliminada direto;
 *  c) `confirmSlug` = slug da empresa e `confirmPhrase` = "ELIMINAR" (400);
 *  d) total de linhas recalculado no servidor = `expectedTotalRows` (409 com
 *     `currentTotalRows`) — protege contra mudança entre a prévia e o ato.
 *
 * Execução: coleta as chaves R2 antes (prefixo `t/{id}/` + `r2_key` dos
 * anexos da empresa), apaga tudo no D1 num único batch atômico (filhas ->
 * sessions -> tabelas do tenant em ordem segura de FKs -> companies), depois
 * apaga as chaves R2 (falha de R2 não desfaz o D1: conta em `r2Failed`) e
 * audita `company.delete` na empresa de plataforma (sobrevive à eliminação).
 */
router.delete("/companies/:id", async (c) => {
  const actor = currentUser(c);
  const companyId = c.req.param("id");
  const company = await findCompany(c.env.DB, companyId);
  if (!company) throw notFound("Empresa não encontrada.");
  if (company.id === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não pode ser eliminada.");
  }
  if (company.status !== "suspended") {
    throw conflict("Suspenda a empresa e exporte os dados antes de eliminar.", {
      status: company.status,
    });
  }

  const body = await parseBody(c, deleteCompanyBody);
  if (body.confirmSlug.trim().toLowerCase() !== company.slug) {
    throw badRequest("Confirmação inválida: digite o slug exato da empresa.");
  }
  if (body.confirmPhrase !== DELETE_CONFIRM_PHRASE) {
    throw badRequest(`Confirmação inválida: digite ${DELETE_CONFIRM_PHRASE} para eliminar.`);
  }

  const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS ?? null;
  const counts = await computeDeletionCounts(c.env.DB, company.id);
  if (counts.totalRows !== body.expectedTotalRows) {
    throw conflict(
      "As contagens mudaram desde a prévia. Gere uma nova prévia e confirme novamente.",
      { expectedTotalRows: body.expectedTotalRows, currentTotalRows: counts.totalRows },
    );
  }

  // Chaves coletadas ANTES do batch: depois do DELETE no D1 os metadados que
  // apontam para chaves legadas (fora de `t/{id}/`) não existem mais.
  const r2Keys = await collectCompanyR2Keys(c.env.DB, bucket, company.id);
  await deleteCompanyRows(c.env.DB, company.id);
  const r2 = await deleteR2Keys(bucket, r2Keys);

  const info = clientInfo(c);
  await recordAudit(c.env.DB, {
    companyId: info.companyId,
    actor: { id: actor.id, name: actor.name },
    module: "platform",
    action: "company.delete",
    entityType: "company",
    entityId: company.id,
    before: {
      slug: company.slug,
      trade_name: company.trade_name,
      totalRows: counts.totalRows,
      tableCounts: counts.tableCounts,
    },
    after: { deleted: true, r2Deleted: r2.deleted, r2Failed: r2.failed },
    ip: info.ip,
    userAgent: info.userAgent,
  });

  return c.json({
    deleted: true,
    company: { id: company.id, slug: company.slug, name: company.trade_name },
    deletedRows: counts.totalRows,
    r2Deleted: r2.deleted,
    r2Failed: r2.failed,
  });
});

/* -------------------------------------------------------------------------- */
/* Segurança — desbloqueios e resets auditados (release 0.32.0)               */
/* -------------------------------------------------------------------------- */

/** Perfil de usuário alvo (com empresa e código do perfil) para as guardas. */
interface SecurityTargetUser {
  id: string;
  company_id: string | null;
  is_active: number;
  role_code: string | null;
}

async function findSecurityTarget(
  db: D1Database,
  email: string,
): Promise<SecurityTargetUser | null> {
  return oneRow<SecurityTargetUser>(
    db,
    `SELECT u.id, u.company_id, u.is_active, r.code AS role_code
       FROM users u LEFT JOIN roles r ON r.id = u.role_id
      WHERE u.email = ?`,
    [email],
  );
}

/**
 * Reinicia a janela de contagem de falhas de login de um usuário (10 falhas
 * em 15 min no login do Facil). Restrito a administradores de empresa cliente
 * (`roles.code = 'admin'`): o protocolo de segurança só libera o tempo do
 * administrador, o cliente direto. Não apaga nenhuma linha de auditoria: grava
 * `login_throttle_reset` na empresa do usuário (o login passa a contar
 * `login_failed` apenas a partir desse instante) e um resumo em `cmp_platform`
 * (`login.throttle.reset`) para a Auditoria do painel.
 */
router.post("/security/reset-login-throttle", async (c) => {
  const actor = currentUser(c);
  const body = await parseBody(c, resetLoginThrottleBody);
  const email = body.email.trim().toLowerCase();
  const reason = body.reason ? body.reason.trim() : null;

  const targetUser = await findSecurityTarget(c.env.DB, email);
  if (!targetUser) {
    throw notFound("E-mail de usuário não encontrado.");
  }
  if (targetUser.role_code !== "admin") {
    throw forbidden("O zeramento de tempo de bloqueio é restrito a usuários administradores da empresa.");
  }
  const targetCompanyId = targetUser.company_id ?? DEFAULT_COMPANY_ID;

  const info = clientInfo(c);
  const ts = nowIso();
  const actorInfo = { id: actor.id, name: actor.name };

  await c.env.DB.batch([
    auditStatement(c.env.DB, {
      companyId: targetCompanyId,
      actor: actorInfo,
      module: "auth",
      action: "login_throttle_reset",
      entityType: "email",
      entityId: email,
      after: { reason, resetAt: ts },
      reason,
      ip: info.ip,
      userAgent: info.userAgent,
    }),
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: actorInfo,
      module: "platform",
      action: "login.throttle.reset",
      entityType: "user",
      entityId: targetUser.id,
      after: { email, targetCompanyId, reason },
      reason,
      ip: info.ip,
      userAgent: info.userAgent,
    }),
  ]);

  return c.json({ ok: true, email, resetAt: ts });
});

/**
 * Lista os usuários de empresas clientes com o tempo de bloqueio correndo
 * agora (contagem de `login_failed` na janela de 15 min ≥ 10, respeitando o
 * último `login_throttle_reset` de cada e-mail). Somente leitura: agrega em
 * memória os eventos de auth dos últimos 15 minutos (mais recentes primeiro)
 * e completa os dados do usuário/empresa/perfil.
 */
router.get("/security/blocked-logins", async (c) => {
  const generatedAt = nowIso();
  const windowStart = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60_000).toISOString();

  const events = await allRows<{
    company_id: string;
    entity_id: string | null;
    action: string;
    created_at: string;
  }>(
    c.env.DB,
    `SELECT company_id, entity_id, action, created_at FROM audit_log
      WHERE module = 'auth' AND action IN ('login_failed', 'login_throttle_reset')
        AND entity_id IS NOT NULL AND created_at > ?
      ORDER BY created_at DESC, id DESC
      LIMIT 5000`,
    [windowStart],
  );

  // Agrega por empresa + e-mail processando do mais recente para o mais antigo:
  // o primeiro `login_throttle_reset` encontrado encerra a contagem do grupo.
  interface Group {
    companyId: string;
    email: string;
    failCount: number;
    lastAttemptAt: string | null;
    counting: boolean;
  }
  const groups = new Map<string, Group>();
  for (const event of events) {
    const email = String(event.entity_id);
    const key = `${event.company_id}|${email}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        companyId: event.company_id,
        email,
        failCount: 0,
        lastAttemptAt: null,
        counting: true,
      };
      groups.set(key, group);
    }
    if (!group.counting) continue;
    if (event.action === "login_throttle_reset") {
      group.counting = false;
      continue;
    }
    if (group.lastAttemptAt === null) group.lastAttemptAt = event.created_at;
    group.failCount += 1;
  }

  const blocked = [...groups.values()].filter(
    (group) => group.failCount >= LOGIN_MAX_FAILURES && group.companyId !== PLATFORM_COMPANY_ID,
  );

  const emails = [...new Set(blocked.map((group) => group.email))];
  interface UserInfoRow {
    id: string;
    name: string;
    email: string;
    is_active: number;
    company_id: string;
    role_code: string | null;
    company_name: string | null;
    company_slug: string | null;
  }
  const users = new Map<string, UserInfoRow>();
  // Lotes de 100 e-mails: limite de variáveis do D1/SQLite é 999.
  for (let index = 0; index < emails.length; index += 100) {
    const batch = emails.slice(index, index + 100);
    const placeholders = batch.map(() => "?").join(",");
    const rows = await allRows<UserInfoRow>(
      c.env.DB,
      `SELECT u.id, u.name, u.email, u.is_active, u.company_id, r.code AS role_code,
              c.trade_name AS company_name, c.slug AS company_slug
         FROM users u
         LEFT JOIN roles r ON r.id = u.role_id
         LEFT JOIN companies c ON c.id = u.company_id
        WHERE u.email IN (${placeholders})`,
      batch,
    );
    for (const row of rows) {
      if (row.company_id === PLATFORM_COMPANY_ID) continue;
      users.set(`${row.company_id}|${row.email}`, row);
    }
  }

  const items = blocked
    .flatMap((group) => {
      const user = users.get(`${group.companyId}|${group.email}`);
      if (!user) return [];
      return [
        {
          userId: user.id,
          email: user.email,
          name: user.name,
          companyId: user.company_id,
          companyName: user.company_name ?? user.company_id,
          companySlug: user.company_slug ?? "",
          roleCode: user.role_code ?? null,
          isAdmin: user.role_code === "admin",
          failCount: group.failCount,
          lastAttemptAt: group.lastAttemptAt,
        },
      ];
    })
    .sort((a, b) => (b.lastAttemptAt ?? "").localeCompare(a.lastAttemptAt ?? ""))
    .slice(0, 200);

  return c.json({ items, windowMinutes: LOGIN_WINDOW_MINUTES, generatedAt });
});

/**
 * Redefine a senha de um usuário administrador de empresa cliente pela conta
 * de plataforma (usuários comuns o próprio administrador do cliente redefine
 * dentro do Facil). Mesma técnica de `POST /api/users/:id/reset-password`:
 * senha temporária `Fl-...`, `must_change_password = 1`, sessões revogadas,
 * mais o marco `login_throttle_reset` (para a senha temporária funcionar na
 * hora mesmo se o admin estiver bloqueado) — tudo num único batch auditado.
 * A senha temporária é devolvida UMA vez na resposta e nunca vai para auditoria.
 */
router.post("/security/reset-user-password", async (c) => {
  const actor = currentUser(c);
  const body = await parseBody(c, resetLoginThrottleBody);
  const email = body.email.trim().toLowerCase();
  const reason = body.reason?.trim() || "Redefinição administrativa de senha pela plataforma.";

  const targetUser = await findSecurityTarget(c.env.DB, email);
  if (!targetUser) {
    throw notFound("Usuário não encontrado.");
  }
  if (targetUser.role_code !== "admin") {
    throw forbidden(
      "A redefinição de senha pela plataforma é restrita a administradores. Usuários comuns são redefinidos pelo próprio administrador da empresa.",
    );
  }
  const targetCompanyId = targetUser.company_id ?? DEFAULT_COMPANY_ID;

  const temporary = `Fl-${randomToken(9)}`;
  const { hash, salt, iterations } = await hashPassword(temporary);
  const ts = nowIso();
  const info = clientInfo(c);
  const actorInfo = { id: actor.id, name: actor.name };

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ?,
              must_change_password = 1, updated_at = ? WHERE id = ? AND company_id = ?`,
    ).bind(hash, salt, iterations, ts, targetUser.id, targetCompanyId),
    c.env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(targetUser.id),
    auditStatement(c.env.DB, {
      companyId: targetCompanyId,
      actor: actorInfo,
      module: "auth",
      action: "login_throttle_reset",
      entityType: "email",
      entityId: email,
      after: { reason, resetAt: ts, via: "reset_user_password" },
      reason,
      ip: info.ip,
      userAgent: info.userAgent,
    }),
    auditStatement(c.env.DB, {
      companyId: targetCompanyId,
      actor: actorInfo,
      module: "users",
      action: "user.reset_password",
      entityType: "user",
      entityId: targetUser.id,
      reason,
      ip: info.ip,
      userAgent: info.userAgent,
    }),
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: actorInfo,
      module: "platform",
      action: "user.password.reset",
      entityType: "user",
      entityId: targetUser.id,
      after: { email, companyId: targetCompanyId },
      reason,
      ip: info.ip,
      userAgent: info.userAgent,
    }),
  ]);

  return c.json({ ok: true, email, temporaryPassword: temporary, throttleReset: true });
});

/**
 * Busca administradores de empresas clientes por e-mail (para o titular
 * redefinir a senha de quem esqueceu antes mesmo de bloquear). Read-only,
 * exige ao menos 3 caracteres; `%`/`_` do termo são escapados no LIKE.
 */
router.get("/security/find-admin", async (c) => {
  const term = (new URL(c.req.url).searchParams.get("email") ?? "").trim().toLowerCase();
  if (term.length < 3) {
    throw badRequest("Informe ao menos 3 caracteres do e-mail.");
  }
  if (term.length > 200) {
    throw badRequest("Termo de busca muito longo.");
  }
  const escaped = term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const rows = await allRows<{
    id: string;
    email: string;
    name: string;
    is_active: number;
    role_code: string | null;
    company_name: string | null;
    company_slug: string | null;
  }>(
    c.env.DB,
    `SELECT u.id, u.email, u.name, u.is_active, r.code AS role_code,
            c.trade_name AS company_name, c.slug AS company_slug
       FROM users u
       JOIN roles r ON r.id = u.role_id
       JOIN companies c ON c.id = u.company_id
      WHERE r.code = 'admin' AND c.id <> ?
        AND (LOWER(u.email) = ? OR LOWER(u.email) LIKE '%' || ? || '%' ESCAPE '\\')
      ORDER BY u.email
      LIMIT 20`,
    [PLATFORM_COMPANY_ID, term, escaped],
  );

  return c.json({
    items: rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      isActive: row.is_active === 1,
      companyName: row.company_name ?? "",
      companySlug: row.company_slug ?? "",
      roleCode: row.role_code,
    })),
  });
});

export default router;
