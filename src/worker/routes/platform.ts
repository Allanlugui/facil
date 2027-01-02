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
import {
  PLATFORM_MANAGE_ROLES,
  PLATFORM_OWNER_ROLES,
  currentUser,
  requirePlatformAdmin,
  requirePlatformRole,
} from "../auth";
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
import { ApiError, badRequest, conflict, forbidden, notFound, parseBody } from "../errors";
import { listCompanies, provisionCompany } from "../provisioning";
import { DEFAULT_COMPANY_ID, PLATFORM_COMPANY_ID } from "../tenant";
import { hashPassword, nowIso, randomToken, uuid } from "../util";
import { LOGIN_MAX_FAILURES, LOGIN_WINDOW_MINUTES } from "./auth";
import platformSupportRoutes from "./platform-support";
import platformMailSettingsRoutes from "./platform-mail-settings";
import platformMeRoutes from "./platform-me";

const router = new Hono<AppEnv>();
router.use("*", requirePlatformAdmin);

// Central de Comunicação (Fase 2): fila/detalhe/resposta dos chamados da
// plataforma. Herda o `requirePlatformAdmin` acima.
router.route("/support", platformSupportRoutes);
// Configurações do e-mail da plataforma (settings de cmp_platform) e
// autoatendimento do operador logado (troca da própria senha).
router.route("/mail-settings", platformMailSettingsRoutes);
router.route("/me", platformMeRoutes);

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

/** Motivo obrigatório (1..200) das ações sensíveis da plataforma (Fase 1). */
const reasonSchema = z
  .string()
  .trim()
  .min(1, "Informe o motivo da ação.")
  .max(200, "O motivo deve ter no máximo 200 caracteres.");

const companyStatusBody = z.object({
  status: z.enum(["active", "suspended"]),
  reason: reasonSchema,
});

/** Desbloqueio auditado de login (release 0.32.0): só e-mail + motivo. */
const resetLoginThrottleBody = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  reason: z.string().trim().max(200).optional(),
});

/**
 * Confirmação da eliminação (release 0.29.0). A frase e o slug são
 * reconferidos manualmente na rota (400) e as contagens são revalidadas
 * contra o banco (409) antes de qualquer exclusão. Fase 1 acrescenta `reason`.
 */
const deleteCompanyBody = z.object({
  confirmSlug: z.string().min(1).max(40),
  expectedTotalRows: z.number().int().min(0),
  confirmPhrase: z.string().min(1).max(20),
  reason: reasonSchema,
});

const DELETE_CONFIRM_PHRASE = "ELIMINAR";

/** Mensagem única da trava D-101 (empresa ativa não pode ser removida). */
const COMPANY_ACTIVE_PROTECTED_MESSAGE =
  "Empresa ativa em uso não pode ser removida. Suspenda a empresa, exporte os dados e conclua a janela de desligamento antes de eliminar.";

/** Papéis que o Owner pode atribuir a um operador (nunca platform_owner). */
const operatorRoleInput = z
  .string()
  .trim()
  .transform((value) => {
    switch (value) {
      case "admin":
      case "platform_admin":
        return "platform_admin";
      case "support":
      case "platform_support":
        return "platform_support";
      case "reader":
      case "platform_reader":
        return "platform_reader";
      default:
        return value;
    }
  })
  .pipe(z.enum(["platform_admin", "platform_support", "platform_reader"]));

const createOperatorBody = z.object({
  name: z.string().trim().min(2, "Informe o nome do operador.").max(120),
  email: emailSchema,
  roleCode: operatorRoleInput,
});

const updateOperatorBody = z.object({
  roleCode: operatorRoleInput.optional(),
  isActive: z.boolean().optional(),
});

const OPERATOR_ROLE_IDS: Record<string, string> = {
  platform_admin: "role_platform_admin",
  platform_support: "role_platform_support",
  platform_reader: "role_platform_reader",
};

function readRequiredReasonQuery(c: { req: { url: string } }): string {
  const raw = (new URL(c.req.url).searchParams.get("reason") ?? "").trim();
  if (raw.length < 1) throw badRequest("Informe o motivo da ação.");
  if (raw.length > 200) throw badRequest("O motivo deve ter no máximo 200 caracteres.");
  return raw;
}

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
router.post("/companies", requirePlatformRole(...PLATFORM_MANAGE_ROLES), async (c) => {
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
router.patch("/companies/:id/status", requirePlatformRole(...PLATFORM_MANAGE_ROLES), async (c) => {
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
    after: { status: body.status, reason: body.reason },
    reason: body.reason,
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
router.get("/companies/:id/export", requirePlatformRole(...PLATFORM_MANAGE_ROLES), async (c) => {
  const actor = currentUser(c);
  const companyId = c.req.param("id");
  const reason = readRequiredReasonQuery(c);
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
      reason,
    },
    reason,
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
  // Trava D-101: empresa ativa/em uso não entra no fluxo de eliminação.
  if (company.status === "active") {
    throw new ApiError(409, "COMPANY_ACTIVE_PROTECTED", COMPANY_ACTIVE_PROTECTED_MESSAGE, {
      status: company.status,
    });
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
router.delete("/companies/:id", requirePlatformRole(...PLATFORM_OWNER_ROLES), async (c) => {
  const actor = currentUser(c);
  const companyId = c.req.param("id");
  const company = await findCompany(c.env.DB, companyId);
  if (!company) throw notFound("Empresa não encontrada.");
  if (company.id === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não pode ser eliminada.");
  }
  // Trava D-101 (crítica): empresa ativa/em uso NÃO pode ser removida.
  if (company.status === "active") {
    throw new ApiError(409, "COMPANY_ACTIVE_PROTECTED", COMPANY_ACTIVE_PROTECTED_MESSAGE, {
      status: company.status,
    });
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
    after: { deleted: true, r2Deleted: r2.deleted, r2Failed: r2.failed, reason: body.reason },
    reason: body.reason,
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
router.post("/security/reset-login-throttle", requirePlatformRole(...PLATFORM_MANAGE_ROLES), async (c) => {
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
interface BlockedGroup {
  companyId: string;
  email: string;
  failCount: number;
  lastAttemptAt: string | null;
}

/**
 * Agrega os eventos de auth da janela de 15 min (mais recentes primeiro) e
 * devolve os e-mails que atingiram o teto de falhas. O primeiro
 * `login_throttle_reset` encontrado do mais recente para o mais antigo encerra
 * a contagem do grupo. Reaproveitado por `blocked-logins` e pela Empresa 360°.
 */
async function computeBlockedGroups(
  db: D1Database,
  options: { companyId?: string } = {},
): Promise<BlockedGroup[]> {
  const windowStart = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60_000).toISOString();
  const clauses = [
    "module = 'auth'",
    "action IN ('login_failed', 'login_throttle_reset')",
    "entity_id IS NOT NULL",
    "created_at > ?",
  ];
  const params: (string | number)[] = [windowStart];
  if (options.companyId) {
    clauses.push("company_id = ?");
    params.push(options.companyId);
  }
  const events = await allRows<{
    company_id: string;
    entity_id: string | null;
    action: string;
    created_at: string;
  }>(
    db,
    `SELECT company_id, entity_id, action, created_at FROM audit_log
      WHERE ${clauses.join(" AND ")}
      ORDER BY created_at DESC, id DESC
      LIMIT 5000`,
    params,
  );

  interface Group extends BlockedGroup { counting: boolean }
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

  return [...groups.values()]
    .filter(
      (group) => group.failCount >= LOGIN_MAX_FAILURES && group.companyId !== PLATFORM_COMPANY_ID,
    )
    .map(({ companyId, email, failCount, lastAttemptAt }) => ({
      companyId,
      email,
      failCount,
      lastAttemptAt,
    }));
}

router.get("/security/blocked-logins", async (c) => {
  const generatedAt = nowIso();
  const blocked = await computeBlockedGroups(c.env.DB);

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
router.post("/security/reset-user-password", requirePlatformRole(...PLATFORM_MANAGE_ROLES), async (c) => {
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

/* -------------------------------------------------------------------------- */
/* Fase 1 (0.33.0): overview, busca global, Empresa 360° e equipe             */
/* -------------------------------------------------------------------------- */

/**
 * Contagens executivas da plataforma (somente metadados). `blockedNow` reusa a
 * janela de 15 min existente; `storageBytesTotal` soma `attachments.size_bytes`.
 */
router.get("/overview", async (c) => {
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const now = nowIso();
  const [companies, users, storage, blocked, supportOpen, supportOverdue] = await Promise.all([
    oneRow<{ total: number; active: number; suspended: number; recent: number }>(
      c.env.DB,
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS active,
              COALESCE(SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END), 0) AS suspended,
              COALESCE(SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END), 0) AS recent
         FROM companies WHERE id <> ?`,
      [since30d, PLATFORM_COMPANY_ID],
    ),
    oneRow<{ total: number; active: number }>(
      c.env.DB,
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END), 0) AS active
         FROM users WHERE company_id <> ? AND deleted_at IS NULL`,
      [PLATFORM_COMPANY_ID],
    ),
    oneRow<{ bytes: number }>(
      c.env.DB,
      `SELECT COALESCE(SUM(size_bytes), 0) AS bytes FROM attachments`,
      [],
    ),
    computeBlockedGroups(c.env.DB),
    oneRow<{ total: number }>(
      c.env.DB,
      `SELECT COUNT(*) AS total FROM support_requests
        WHERE audience = 'platform'
          AND platform_status IN ('new','in_progress','waiting_customer','waiting_internal')`,
      [],
    ),
    oneRow<{ total: number }>(
      c.env.DB,
      `SELECT COUNT(*) AS total FROM support_requests
        WHERE audience = 'platform' AND first_response_at IS NULL
          AND platform_status NOT IN ('resolved','closed')
          AND sla_due_first_response_at IS NOT NULL AND sla_due_first_response_at < ?`,
      [now],
    ),
  ]);

  return c.json({
    companiesTotal: companies?.total ?? 0,
    companiesActive: companies?.active ?? 0,
    companiesSuspended: companies?.suspended ?? 0,
    companiesNew30d: companies?.recent ?? 0,
    usersTotal: users?.total ?? 0,
    usersActive: users?.active ?? 0,
    blockedNow: blocked.length,
    storageBytesTotal: storage?.bytes ?? 0,
    supportOpen: supportOpen?.total ?? 0,
    supportOverdueFirstResponse: supportOverdue?.total ?? 0,
  });
});

/**
 * Busca global (Ctrl+K): empresas por slug/nome e usuários por nome/e-mail.
 * Termo mínimo 2 caracteres, parâmetros bindados, `%`/`_`/`\` escapados no
 * LIKE e LIMIT fixo. Nunca retorna conteúdo operacional nem `cmp_platform`.
 */
router.get("/search", async (c) => {
  const raw = (new URL(c.req.url).searchParams.get("q") ?? "").trim();
  if (raw.length < 2) throw badRequest("Informe ao menos 2 caracteres para buscar.");
  if (raw.length > 120) throw badRequest("Termo de busca muito longo.");
  const term = raw.toLowerCase();
  const escaped = term.replace(/[\\%_]/g, (ch) => `\\${ch}`);

  const [companies, users, supportRequests] = await Promise.all([
    allRows<{
      id: string;
      slug: string;
      trade_name: string;
      legal_name: string | null;
      status: string;
    }>(
      c.env.DB,
      `SELECT id, slug, trade_name, legal_name, status
         FROM companies
        WHERE id <> ?
          AND (LOWER(slug) LIKE '%' || ? || '%' ESCAPE '\\'
               OR LOWER(trade_name) LIKE '%' || ? || '%' ESCAPE '\\'
               OR LOWER(COALESCE(legal_name, '')) LIKE '%' || ? || '%' ESCAPE '\\')
        ORDER BY trade_name
        LIMIT 10`,
      [PLATFORM_COMPANY_ID, escaped, escaped, escaped],
    ),
    allRows<{
      id: string;
      name: string;
      email: string;
      company_id: string;
      company_name: string | null;
      company_slug: string | null;
      role_code: string | null;
      is_active: number;
    }>(
      c.env.DB,
      `SELECT u.id, u.name, u.email, u.company_id,
              c.trade_name AS company_name, c.slug AS company_slug,
              r.code AS role_code, u.is_active
         FROM users u
         JOIN companies c ON c.id = u.company_id
         LEFT JOIN roles r ON r.id = u.role_id
        WHERE c.id <> ? AND u.deleted_at IS NULL
          AND (LOWER(u.name) LIKE '%' || ? || '%' ESCAPE '\\'
               OR LOWER(u.email) LIKE '%' || ? || '%' ESCAPE '\\')
        ORDER BY u.name
        LIMIT 15`,
      [PLATFORM_COMPANY_ID, escaped, escaped],
    ),
    // Código `SUP-...` de chamado da plataforma (metadados; nunca o conteúdo).
    allRows<{
      id: string;
      code: string;
      protocol: string | null;
      archived_at: string | null;
      subject: string | null;
      platform_status: string | null;
      priority: string;
      company_id: string;
      company_name: string | null;
    }>(
      c.env.DB,
      `SELECT s.id, s.code, s.protocol, s.archived_at, s.subject, s.platform_status,
              s.priority, s.company_id, c.trade_name AS company_name
         FROM support_requests s
         LEFT JOIN companies c ON c.id = s.company_id
        WHERE s.audience = 'platform'
          AND (LOWER(s.code) LIKE '%' || ? || '%' ESCAPE '\\'
               OR LOWER(COALESCE(s.protocol, '')) LIKE '%' || ? || '%' ESCAPE '\\')
        ORDER BY s.updated_at DESC
        LIMIT 10`,
      [escaped, escaped],
    ),
  ]);

  return c.json({
    companies: companies.map((row) => ({
      id: row.id,
      slug: row.slug,
      tradeName: row.trade_name,
      legalName: row.legal_name ?? "",
      status: row.status,
    })),
    users: users.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      companyId: row.company_id,
      companyName: row.company_name ?? row.company_id,
      companySlug: row.company_slug ?? "",
      roleCode: row.role_code ?? null,
      isActive: row.is_active === 1,
    })),
    support: supportRequests.map((row) => ({
      id: row.id,
      code: row.code,
      protocol: row.protocol,
      archivedAt: row.archived_at,
      subject: row.subject ?? "",
      platformStatus: row.platform_status ?? "new",
      priority: row.priority,
      companyId: row.company_id,
      companyName: row.company_name ?? row.company_id,
    })),
  });
});

/**
 * Empresa 360° (Fase 1): apenas metadados agregados — nunca conteúdo de
 * chamados/OS/mensagens/anexos. Reúne dados cadastrais, contagens de usuários,
 * último login (auditoria de login da empresa), bloqueados agora (janela de
 * 15 min), armazenamento (soma de `attachments.size_bytes`), histórico de
 * ciclo de vida e trilha LGPD (exportação/eliminação) gravados em `cmp_platform`.
 */
router.get("/companies/:id/detail", async (c) => {
  const companyId = c.req.param("id");
  if (companyId === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não possui página 360°.");
  }
  const company = await oneRow<{
    id: string;
    slug: string;
    legal_name: string;
    trade_name: string;
    status: string;
    plan: string;
    created_at: string;
  }>(
    c.env.DB,
    `SELECT id, slug, legal_name, trade_name, status, plan, created_at
       FROM companies WHERE id = ?`,
    [companyId],
  );
  if (!company) throw notFound("Empresa não encontrada.");

  const [timezoneRow, users, lastLoginRow, storage, blockedGroups, lifecycleRows] =
    await Promise.all([
      oneRow<{ value: string }>(
        c.env.DB,
        `SELECT value FROM settings WHERE company_id = ? AND key = 'company.timezone'`,
        [companyId],
      ),
      oneRow<{ total: number; active: number; admins: number }>(
        c.env.DB,
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN u.is_active = 1 THEN 1 ELSE 0 END), 0) AS active,
                COALESCE(SUM(CASE WHEN u.is_active = 1 AND r.code = 'admin' THEN 1 ELSE 0 END), 0) AS admins
           FROM users u
           LEFT JOIN roles r ON r.id = u.role_id
          WHERE u.company_id = ? AND u.deleted_at IS NULL`,
        [companyId],
      ),
      oneRow<{ last_login_at: string | null }>(
        c.env.DB,
        `SELECT MAX(created_at) AS last_login_at FROM audit_log
          WHERE company_id = ? AND module = 'auth' AND action = 'login'`,
        [companyId],
      ),
      oneRow<{ count: number; bytes: number }>(
        c.env.DB,
        `SELECT COUNT(*) AS count, COALESCE(SUM(size_bytes), 0) AS bytes
           FROM attachments WHERE company_id = ?`,
        [companyId],
      ),
      computeBlockedGroups(c.env.DB, { companyId }),
      allRows<{
        id: string;
        module: string;
        action: string;
        actor_name: string;
        result: string;
        reason: string | null;
        created_at: string;
      }>(
        c.env.DB,
        `SELECT id, module, action, actor_name, result, reason, created_at
           FROM audit_log
          WHERE company_id = ? AND entity_id = ?
          ORDER BY created_at DESC, id DESC
          LIMIT 50`,
        [PLATFORM_COMPANY_ID, companyId],
      ),
    ]);

  let blockedNow: Array<{
    userId: string;
    email: string;
    name: string;
    roleCode: string | null;
    failCount: number;
    lastAttemptAt: string | null;
  }> = [];
  if (blockedGroups.length > 0) {
    const blockedByEmail = new Map(blockedGroups.map((group) => [group.email, group]));
    const rows = await allRows<{
      id: string;
      name: string;
      email: string;
      role_code: string | null;
    }>(
      c.env.DB,
      `SELECT u.id, u.name, u.email, r.code AS role_code
         FROM users u LEFT JOIN roles r ON r.id = u.role_id
        WHERE u.company_id = ?`,
      [companyId],
    );
    blockedNow = rows.flatMap((row) => {
      const group = blockedByEmail.get(row.email);
      if (!group) return [];
      return [
        {
          userId: row.id,
          email: row.email,
          name: row.name,
          roleCode: row.role_code ?? null,
          failCount: group.failCount,
          lastAttemptAt: group.lastAttemptAt,
        },
      ];
    });
  }

  const lifecycle = lifecycleRows.map((row) => ({
    id: row.id,
    module: row.module,
    action: row.action,
    actorName: row.actor_name,
    result: row.result,
    reason: row.reason,
    createdAt: row.created_at,
  }));
  const lgpd = lifecycle.filter(
    (item) => item.action === "company.export" || item.action === "company.delete",
  );

  return c.json({
    company: {
      id: company.id,
      slug: company.slug,
      legalName: company.legal_name,
      tradeName: company.trade_name,
      status: company.status,
      plan: company.plan,
      createdAt: company.created_at,
      timezone: timezoneRow?.value ?? "America/Sao_Paulo",
    },
    users: {
      total: users?.total ?? 0,
      active: users?.active ?? 0,
      admins: users?.admins ?? 0,
    },
    lastLoginAt: lastLoginRow?.last_login_at ?? null,
    blockedNow,
    storage: {
      attachmentsCount: storage?.count ?? 0,
      bytes: storage?.bytes ?? 0,
    },
    lifecycle,
    lgpd,
  });
});

/* -------------------------------------------------------------------------- */
/* Equipe da plataforma — somente o Owner gerencia                            */
/* -------------------------------------------------------------------------- */

interface OperatorRow {
  id: string;
  name: string;
  email: string;
  role_code: string;
  is_active: number;
  must_change_password: number;
  created_at: string;
  last_login_at: string | null;
}

function mapOperator(row: OperatorRow) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    roleCode: row.role_code,
    isActive: row.is_active === 1,
    mustChangePassword: row.must_change_password === 1,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

async function findOperator(db: D1Database, id: string): Promise<OperatorRow | null> {
  return oneRow<OperatorRow>(
    db,
    `SELECT u.id, u.name, u.email, r.code AS role_code, u.is_active,
            u.must_change_password, u.created_at, u.last_login_at
       FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.id = ? AND u.company_id = ? AND u.is_platform_admin = 1`,
    [id, PLATFORM_COMPANY_ID],
  );
}

router.get("/operators", requirePlatformRole(...PLATFORM_OWNER_ROLES), async (c) => {
  const rows = await allRows<OperatorRow>(
    c.env.DB,
    `SELECT u.id, u.name, u.email, r.code AS role_code, u.is_active,
            u.must_change_password, u.created_at, u.last_login_at
       FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.company_id = ? AND u.is_platform_admin = 1
      ORDER BY CASE WHEN r.code = 'platform_owner' THEN 0 ELSE 1 END, u.name`,
    [PLATFORM_COMPANY_ID],
  );
  return c.json({ items: rows.map(mapOperator) });
});

router.post("/operators", requirePlatformRole(...PLATFORM_OWNER_ROLES), async (c) => {
  const actor = currentUser(c);
  const body = await parseBody(c, createOperatorBody);
  const email = body.email.trim().toLowerCase();

  const existing = await oneRow<{ id: string }>(c.env.DB, `SELECT id FROM users WHERE email = ?`, [
    email,
  ]);
  if (existing) {
    throw conflict("E-mail já cadastrado.");
  }

  const roleId = OPERATOR_ROLE_IDS[body.roleCode];
  if (!roleId) throw badRequest("Papel inválido.");
  const temporary = `Pl-${randomToken(18)}`;
  const { hash, salt, iterations } = await hashPassword(temporary);
  const ts = nowIso();
  const id = `usr_${uuid()}`;
  const info = clientInfo(c);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations,
          role_id, unit_id, department_id, is_active, must_change_password, is_platform_admin,
          created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 1, 1, 1, ?, ?)`,
    ).bind(id, PLATFORM_COMPANY_ID, body.name, email, hash, salt, iterations, roleId, ts, ts),
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: "operator.create",
      entityType: "user",
      entityId: id,
      after: { email, roleCode: body.roleCode },
      ip: info.ip,
      userAgent: info.userAgent,
    }),
  ]);

  const created = await findOperator(c.env.DB, id);
  return c.json(
    {
      operator: created ? mapOperator(created) : { id, name: body.name, email, roleCode: body.roleCode, isActive: true, mustChangePassword: true, createdAt: ts, lastLoginAt: null },
      // Senha temporária devolvida UMA vez na resposta; nunca vai para auditoria/log.
      temporaryPassword: temporary,
    },
    201,
  );
});

router.patch("/operators/:id", requirePlatformRole(...PLATFORM_OWNER_ROLES), async (c) => {
  const actor = currentUser(c);
  const target = await findOperator(c.env.DB, c.req.param("id"));
  if (!target) throw notFound("Operador não encontrado.");
  if (target.role_code === "platform_owner" || target.id === actor.id) {
    throw forbidden("A conta do titular e a própria conta não podem ser alteradas.");
  }

  const body = await parseBody(c, updateOperatorBody);
  if (body.roleCode === undefined && body.isActive === undefined) {
    throw badRequest("Informe o papel ou a situação do operador.");
  }
  const nextRole = body.roleCode ?? target.role_code;
  const nextRoleId = OPERATOR_ROLE_IDS[nextRole];
  if (!nextRoleId) throw badRequest("Papel inválido.");
  const nextActive = body.isActive === undefined ? target.is_active === 1 : body.isActive;
  const ts = nowIso();
  const info = clientInfo(c);

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE users SET role_id = ?, is_active = ?, updated_at = ?
        WHERE id = ? AND company_id = ? AND is_platform_admin = 1`,
    ).bind(nextRoleId, nextActive ? 1 : 0, ts, target.id, PLATFORM_COMPANY_ID),
  ];
  if (!nextActive) {
    statements.push(c.env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(target.id));
  }
  statements.push(
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: "operator.update",
      entityType: "user",
      entityId: target.id,
      before: { roleCode: target.role_code, isActive: target.is_active === 1 },
      after: { roleCode: nextRole, isActive: nextActive },
      ip: info.ip,
      userAgent: info.userAgent,
    }),
  );
  await c.env.DB.batch(statements);

  const updated = await findOperator(c.env.DB, target.id);
  return c.json({ operator: updated ? mapOperator(updated) : null });
});

router.post("/operators/:id/reset-password", requirePlatformRole(...PLATFORM_OWNER_ROLES), async (c) => {
  const actor = currentUser(c);
  const target = await findOperator(c.env.DB, c.req.param("id"));
  if (!target) throw notFound("Operador não encontrado.");
  if (target.role_code === "platform_owner" || target.id === actor.id) {
    throw forbidden("A conta do titular e a própria conta não podem ser alteradas.");
  }

  const temporary = `Pl-${randomToken(18)}`;
  const { hash, salt, iterations } = await hashPassword(temporary);
  const ts = nowIso();
  const info = clientInfo(c);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ?,
              must_change_password = 1, updated_at = ?
        WHERE id = ? AND company_id = ? AND is_platform_admin = 1`,
    ).bind(hash, salt, iterations, ts, target.id, PLATFORM_COMPANY_ID),
    c.env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(target.id),
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: "operator.reset_password",
      entityType: "user",
      entityId: target.id,
      after: { email: target.email },
      ip: info.ip,
      userAgent: info.userAgent,
    }),
  ]);

  return c.json({ ok: true, email: target.email, temporaryPassword: temporary });
});

export default router;
