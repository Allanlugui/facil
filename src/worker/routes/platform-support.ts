/**
 * Painel — Central de Comunicação (Fase 2, D-104): fila e atendimento dos
 * chamados "Suporte Facil" (audience='platform').
 *
 * Montado dentro de `/api/platform` (já protegido por `requirePlatformAdmin`).
 * Matriz de papéis:
 *   - leitura (fila, detalhe, anexos): qualquer operador staff, incluindo
 *     `platform_reader` (o reader lê inclusive notas internas, sem mutar);
 *   - mutação (responder, nota interna, status/prioridade/categoria/atribuir):
 *     owner, admin e support (`requirePlatformRole`), reader recebe 403.
 *
 * Regras duras:
 *   - a plataforma NÃO lê conteúdo operacional do tenant: o detalhe mostra só
 *     os metadados do chamado + o que o admin escreveu NESTE chamado;
 *   - nota interna (`visibility='internal'`) nunca gera e-mail, nunca entra em
 *     `email_outbox`, nunca é transmitida para a sala do solicitante;
 *   - mensagem pública gera e-mail ao solicitante via `email_outbox` (empresa
 *     do tenant) e transmite na sala; a 1ª resposta grava `first_response_at`;
 *   - toda ação grava ator individual em `cmp_platform` sem corpo/senha/token.
 */
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv, AuthUser } from "../types";
import { currentUser, requirePlatformRole } from "../auth";
import { auditStatement, clientInfo, recordAudit } from "../audit";
import { allRows, countRows, insertStatement, normalizePage, offsetOf, oneRow, updateStatement } from "../db";
import { ApiError, badRequest, conflict, notFound, parseBody } from "../errors";
import { normalizeMimeType } from "../files";
import { deliverOutbox } from "../mailer";
import { PLATFORM_COMPANY_ID } from "../tenant";
import {
  companyDisplayName,
  queuePlatformRequesterEvent,
  type QueuedPlatformMail,
} from "../platform-support-mail";
import {
  attachmentLimits,
  optionalBucket,
  parseMessageInput,
  storeAttachments,
  validateAttachments,
} from "./support";
import { nowIso, uuid } from "../util";
import {
  SUPPORT_PLATFORM_CATEGORIES,
  SUPPORT_PLATFORM_STATUSES,
  SUPPORT_PLATFORM_TRANSITIONS,
  SUPPORT_PRIORITIES,
  SUPPORT_SITUATION_STATUSES,
  legacyStatusForPlatformStatus,
  type SupportPlatformStatus,
  type SupportPriority,
  type SupportSituation,
} from "@shared/support-platform";
import { applyStatusToSla, computeSlaDue, type WaitingColumns } from "../support-sla";

const router = new Hono<AppEnv>();

/** Papéis aptos a responder o chamado (leitura inclui também o reader). */
const SUPPORT_RESPONDER_ROLES = ["platform_owner", "platform_admin", "platform_support"] as const;

const messageBody = z.object({
  body: z.string().trim().min(1, "Escreva a mensagem.").max(2000),
  visibility: z.enum(["public", "internal"]),
});

const patchBody = z.object({
  platformStatus: z.enum(SUPPORT_PLATFORM_STATUSES).optional(),
  priority: z.enum(SUPPORT_PRIORITIES).optional(),
  category: z.enum(SUPPORT_PLATFORM_CATEGORIES).nullable().optional(),
  assigneeId: z.string().trim().max(80).nullable().optional(),
  reason: z.string().trim().min(1, "Informe o motivo.").max(200).optional(),
});

interface PlatformRequestRow {
  id: string;
  company_id: string;
  code: string;
  protocol: string | null;
  archived_at: string | null;
  kind: string;
  status: string;
  audience: string;
  subject: string | null;
  priority: string;
  category: string | null;
  platform_status: string | null;
  assignee_id: string | null;
  requester_name: string;
  requester_email: string;
  reason: string;
  user_id: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  first_response_at: string | null;
  sla_due_first_response_at: string | null;
  sla_due_resolution_at: string | null;
  waiting_started_at: string | null;
  waiting_seconds: number;
  cancel_reason: string | null;
  cancelled_by: string | null;
  cancelled_at: string | null;
}

async function findPlatformRequest(db: D1Database, id: string): Promise<PlatformRequestRow> {
  const row = await oneRow<PlatformRequestRow>(
    db,
    `SELECT * FROM support_requests WHERE id = ? AND audience = 'platform'`,
    [id],
  );
  if (!row) throw notFound("Chamado da plataforma não encontrado.");
  return row;
}

function platformRoom(env: Env, requestId: string): DurableObjectStub {
  return env.SUPPORT_ROOM.get(env.SUPPORT_ROOM.idFromName(`support:${requestId}`));
}

/** Falha do Durable Object nunca derruba a mensagem já gravada no D1. */
async function broadcastRoom(env: Env, requestId: string, payload: unknown): Promise<void> {
  try {
    await platformRoom(env, requestId).fetch("https://support-room/broadcast", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // Sem sala: o solicitante continua vendo pelo polling da página.
  }
}

/** Efeito comum de uma resposta pública (mensagem ou anexo) no chamado. */
function buildPublicReplyUpdate(row: PlatformRequestRow, ts: string): Record<string, unknown> {
  const status = String(row.platform_status ?? "new") as SupportPlatformStatus;
  const nextStatus: SupportPlatformStatus =
    status === "new" || status === "waiting_customer" ? "in_progress" : status;
  const slaColumns = applyStatusToSla(
    {
      platformStatus: status,
      waitingStartedAt: row.waiting_started_at,
      waitingSeconds: Number(row.waiting_seconds ?? 0),
      slaDueFirstResponseAt: row.sla_due_first_response_at,
      slaDueResolutionAt: row.sla_due_resolution_at,
    },
    nextStatus,
    ts,
  );
  return {
    platform_status: slaColumns.platformStatus,
    status: legacyStatusForPlatformStatus(slaColumns.platformStatus),
    waiting_started_at: slaColumns.waitingStartedAt,
    waiting_seconds: slaColumns.waitingSeconds,
    sla_due_first_response_at: slaColumns.slaDueFirstResponseAt,
    sla_due_resolution_at: slaColumns.slaDueResolutionAt,
    first_response_at: row.first_response_at ?? ts,
    resolved_at: null,
    resolved_by: null,
    archived_at: null,
    cancel_reason: null,
    cancelled_by: null,
    cancelled_at: null,
    updated_at: ts,
  };
}

interface PlatformMailContextInput {
  row: PlatformRequestRow;
  origin: string;
  companyName: string;
}

async function platformMailContexts(
  db: D1Database,
  row: PlatformRequestRow,
  origin: string,
): Promise<PlatformMailContextInput> {
  return { row, origin, companyName: await companyDisplayName(db, row.company_id) };
}

function requesterReplyMail(
  db: D1Database,
  ctx: PlatformMailContextInput,
  hasAttachment: boolean,
): QueuedPlatformMail {
  return queuePlatformRequesterEvent(
    db,
    {
      tenantCompanyId: ctx.row.company_id,
      requestId: ctx.row.id,
      code: ctx.row.code,
      protocol: ctx.row.protocol,
      companyName: ctx.companyName,
      origin: ctx.origin,
    },
    {
      requesterName: ctx.row.requester_name,
      requesterEmail: ctx.row.requester_email,
      subjectTail: hasAttachment ? "Resposta da equipe Facil (com anexo)" : "Resposta da equipe Facil",
      line: hasAttachment
        ? "A equipe Facil respondeu o seu chamado com anexo(s). Acesse o Facil para ver a conversa."
        : "A equipe Facil respondeu o seu chamado. Acesse o Facil para ver a conversa.",
    },
  );
}

function overdue(iso: string | null, nowMs: number): boolean {
  return iso !== null && new Date(iso).getTime() < nowMs;
}

function mapListItem(row: Record<string, unknown>, nowMs: number) {
  const platformStatus = String(row.platform_status ?? "new");
  const firstResponseAt = row.first_response_at ? String(row.first_response_at) : null;
  const slaFirst = row.sla_due_first_response_at ? String(row.sla_due_first_response_at) : null;
  const slaResolution = row.sla_due_resolution_at ? String(row.sla_due_resolution_at) : null;
  const resolved = platformStatus === "resolved" || platformStatus === "closed";
  return {
    id: String(row.id),
    code: String(row.code),
    protocol: row.protocol ? String(row.protocol) : null,
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    subject: row.subject ? String(row.subject) : "",
    companyId: String(row.company_id),
    companyName: row.company_name ? String(row.company_name) : String(row.company_id),
    companySlug: row.company_slug ? String(row.company_slug) : "",
    requesterName: String(row.requester_name),
    requesterEmail: String(row.requester_email),
    requesterUserId: row.user_id ? String(row.user_id) : null,
    priority: String(row.priority),
    category: row.category ? String(row.category) : null,
    platformStatus,
    assigneeId: row.assignee_id ? String(row.assignee_id) : null,
    assigneeName: row.assignee_name ? String(row.assignee_name) : null,
    firstResponseAt,
    slaDueFirstResponseAt: slaFirst,
    slaDueResolutionAt: slaResolution,
    waitingStartedAt: row.waiting_started_at ? String(row.waiting_started_at) : null,
    waitingSeconds: Number(row.waiting_seconds ?? 0),
    cancelReason: row.cancel_reason ? String(row.cancel_reason) : null,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
    cancelledBy: row.cancelled_by ? String(row.cancelled_by) : null,
    overdueFirstResponse: !resolved && !firstResponseAt && overdue(slaFirst, nowMs),
    overdueResolution: !resolved && overdue(slaResolution, nowMs),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : null,
  };
}

const LIST_FROM = `
  FROM support_requests s
  JOIN companies c ON c.id = s.company_id
  LEFT JOIN users a ON a.id = s.assignee_id`;

const LIST_COLUMNS = `s.*, c.trade_name AS company_name, c.slug AS company_slug, a.name AS assignee_name`;

/* -------------------------------------------------------------------------- */
/* Fila                                                                       */
/* -------------------------------------------------------------------------- */

router.get("/requests", async (c) => {
  const url = new URL(c.req.url);
  const page = normalizePage({
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 25),
  });
  const clauses: string[] = ["s.audience = 'platform'"];
  const params: (string | number)[] = [];

  // Pasta Arquivados: padrao operacional exclui arquivados; `archived=1` ou
  // `situation=finished` lista so `archived_at IS NOT NULL`.
  const archivedParam = url.searchParams.get("archived")?.trim();
  const situation = url.searchParams.get("situation")?.trim();
  if (situation) {
    if (!["open", "pending", "in_progress", "finished"].includes(situation)) {
      throw badRequest("Situação inválida.");
    }
    const statuses = SUPPORT_SITUATION_STATUSES[situation as SupportSituation];
    clauses.push(`s.platform_status IN (${statuses.map(() => "?").join(",")})`);
    params.push(...statuses);
    if (situation === "finished") {
      clauses.push("s.archived_at IS NOT NULL");
    } else {
      clauses.push("s.archived_at IS NULL");
    }
  } else if (archivedParam === "1" || archivedParam === "true") {
    clauses.push("s.archived_at IS NOT NULL");
  } else {
    clauses.push("s.archived_at IS NULL");
  }

  const status = url.searchParams.get("platformStatus")?.trim();
  if (status) {
    if (!(SUPPORT_PLATFORM_STATUSES as readonly string[]).includes(status)) {
      throw badRequest("Status inválido.");
    }
    if (status === "open") {
      clauses.push("s.platform_status IN ('new','in_progress','waiting_customer','waiting_internal')");
    } else {
      clauses.push("s.platform_status = ?");
      params.push(status);
    }
  }
  const priority = url.searchParams.get("priority")?.trim();
  if (priority) {
    if (!(SUPPORT_PRIORITIES as readonly string[]).includes(priority)) {
      throw badRequest("Prioridade inválida.");
    }
    clauses.push("s.priority = ?");
    params.push(priority);
  }
  const category = url.searchParams.get("category")?.trim();
  if (category) {
    if (!(SUPPORT_PLATFORM_CATEGORIES as readonly string[]).includes(category)) {
      throw badRequest("Categoria inválida.");
    }
    clauses.push("s.category = ?");
    params.push(category);
  }
  const companyId = url.searchParams.get("companyId")?.trim();
  if (companyId) {
    clauses.push("s.company_id = ?");
    params.push(companyId);
  }
  const assigneeId = url.searchParams.get("assigneeId")?.trim();
  if (assigneeId) {
    if (assigneeId === "me") {
      clauses.push("s.assignee_id = ?");
      params.push(currentUser(c).id);
    } else {
      clauses.push("s.assignee_id = ?");
      params.push(assigneeId);
    }
  }
  const search = url.searchParams.get("q")?.trim();
  if (search) {
    if (search.length > 120) throw badRequest("Termo de busca muito longo.");
    const like = `%${search.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
    clauses.push(
      "(s.code LIKE ? ESCAPE '\\' OR COALESCE(s.protocol,'') LIKE ? ESCAPE '\\' OR COALESCE(s.subject,'') LIKE ? ESCAPE '\\' OR s.requester_name LIKE ? ESCAPE '\\' OR s.requester_email LIKE ? ESCAPE '\\')",
    );
    params.push(like, like, like, like, like);
  }

  const where = `WHERE ${clauses.join(" AND ")}`;
  const total = await countRows(
    c.env.DB,
    `SELECT COUNT(*) ${LIST_FROM} ${where}`,
    params,
  );
  const rows = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT ${LIST_COLUMNS} ${LIST_FROM} ${where}
      ORDER BY CASE s.platform_status
                 WHEN 'new' THEN 0 WHEN 'in_progress' THEN 1
                 WHEN 'waiting_internal' THEN 2 WHEN 'waiting_customer' THEN 3
                 WHEN 'resolved' THEN 4 ELSE 5 END,
               CASE s.priority WHEN 'p0' THEN 0 WHEN 'p1' THEN 1 WHEN 'p2' THEN 2 ELSE 3 END,
               s.updated_at DESC, s.id DESC
      LIMIT ? OFFSET ?`,
    [...params, page.pageSize, offsetOf(page)],
  );

  const facetRows = await allRows<{
    platform_status: string | null;
    archived_at: string | null;
    total: number;
  }>(
    c.env.DB,
    `SELECT platform_status, archived_at, COUNT(*) AS total FROM support_requests
      WHERE audience = 'platform' ${companyId ? "AND company_id = ?" : ""}
      GROUP BY platform_status, archived_at`,
    companyId ? [companyId] : [],
  );
  // Contagens por situacao (e por status legado), sempre sobre o universo
  // filtrado por empresa: Abertos=new; Pendentes=waiting_*;
  // Em atendimento=in_progress; Finalizados=resolved+closed; Arquivados=archived_at.
  const counts: Record<string, number> = {
    new: 0,
    in_progress: 0,
    waiting_customer: 0,
    waiting_internal: 0,
    resolved: 0,
    closed: 0,
    open: 0,
    pending: 0,
    finished: 0,
    archived: 0,
    activeTotal: 0,
  };
  for (const facet of facetRows) {
    const key = facet.platform_status ?? "new";
    const total = Number(facet.total);
    counts[key] = (counts[key] ?? 0) + total;
    if (key === "waiting_customer" || key === "waiting_internal") {
      counts.pending = (counts.pending ?? 0) + total;
    }
    if (key === "resolved" || key === "closed") {
      counts.finished = (counts.finished ?? 0) + total;
    }
    if (facet.archived_at) counts.archived = (counts.archived ?? 0) + total;
    else counts.activeTotal = (counts.activeTotal ?? 0) + total;
  }
  counts.open = counts.new ?? 0;

  const nowMs = Date.now();
  return c.json({
    items: rows.map((row) => mapListItem(row, nowMs)),
    total,
    page: page.page,
    pageSize: page.pageSize,
    counts,
  });
});

/* -------------------------------------------------------------------------- */
/* Detalhe (metadados + conversa, inclusive notas internas)                   */
/* -------------------------------------------------------------------------- */

interface AttachmentRow {
  id: string;
  entity_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
}

router.get("/requests/:id", async (c) => {
  const id = c.req.param("id");
  const row = await findPlatformRequest(c.env.DB, id);
  const nowMs = Date.now();

  const [company, requester, assignee, messages, attachments, operators] = await Promise.all([
    oneRow<{ id: string; slug: string; trade_name: string; status: string; plan: string }>(
      c.env.DB,
      `SELECT id, slug, trade_name, status, plan FROM companies WHERE id = ?`,
      [row.company_id],
    ),
    row.user_id
      ? oneRow<{ id: string; name: string; email: string; is_active: number; role_code: string | null }>(
          c.env.DB,
          `SELECT u.id, u.name, u.email, u.is_active, r.code AS role_code
             FROM users u LEFT JOIN roles r ON r.id = u.role_id
            WHERE u.id = ? AND u.company_id = ?`,
          [row.user_id, row.company_id],
        )
      : Promise.resolve(null),
    row.assignee_id
      ? oneRow<{ id: string; name: string; email: string }>(
          c.env.DB,
          `SELECT id, name, email FROM users WHERE id = ? AND company_id = ?`,
          [row.assignee_id, PLATFORM_COMPANY_ID],
        )
      : Promise.resolve(null),
    allRows<Record<string, unknown>>(
      c.env.DB,
      `SELECT id, author_type, author_name, user_id, body, visibility, created_at
         FROM support_messages WHERE request_id = ? ORDER BY created_at, id`,
      [id],
    ),
    allRows<AttachmentRow>(
      c.env.DB,
      `SELECT a.id, a.entity_id, a.filename, a.mime_type, a.size_bytes
         FROM attachments a
         JOIN support_messages m ON m.id = a.entity_id
        WHERE a.entity_type = 'support_message' AND m.request_id = ? AND a.company_id = ? AND a.deleted_at IS NULL
        ORDER BY a.created_at`,
      [id, row.company_id],
    ),
    allRows<{ id: string; name: string; email: string; role_code: string }>(
      c.env.DB,
      `SELECT u.id, u.name, u.email, r.code AS role_code
         FROM users u JOIN roles r ON r.id = u.role_id
        WHERE u.company_id = ? AND u.is_platform_admin = 1 AND u.is_active = 1
          AND r.code IN ('platform_owner','platform_admin','platform_support')
        ORDER BY u.name`,
      [PLATFORM_COMPANY_ID],
    ),
  ]);

  const attachmentsByMessage = new Map<string, AttachmentRow[]>();
  for (const item of attachments) {
    const list = attachmentsByMessage.get(item.entity_id) ?? [];
    list.push(item);
    attachmentsByMessage.set(item.entity_id, list);
  }

  const base = mapListItem(
    {
      ...row,
      company_name: company?.trade_name ?? row.company_id,
      company_slug: company?.slug ?? "",
      assignee_name: assignee?.name ?? null,
    },
    nowMs,
  );

  return c.json({
    request: {
      ...base,
      reason: row.reason,
      requesterUser: requester
        ? {
            id: requester.id,
            name: requester.name,
            email: requester.email,
            isActive: requester.is_active === 1,
            roleCode: requester.role_code,
          }
        : null,
      company: company
        ? {
            id: company.id,
            slug: company.slug,
            tradeName: company.trade_name,
            status: company.status,
            plan: company.plan,
          }
        : null,
    },
    messages: messages.map((message) => ({
      id: String(message.id),
      authorType: String(message.author_type),
      authorName: String(message.author_name),
      visibility: String(message.visibility ?? "public"),
      body: String(message.body),
      createdAt: String(message.created_at),
      attachments: (attachmentsByMessage.get(String(message.id)) ?? []).map((item) => ({
        id: item.id,
        filename: item.filename,
        mimeType: item.mime_type,
        sizeBytes: Number(item.size_bytes),
        url: `/api/platform/support/requests/${encodeURIComponent(id)}/attachments/${encodeURIComponent(item.id)}`,
      })),
    })),
    operators: operators.map((operator) => ({
      id: operator.id,
      name: operator.name,
      email: operator.email,
      roleCode: operator.role_code,
    })),
  });
});

/* -------------------------------------------------------------------------- */
/* Resposta pública / nota interna                                            */
/* -------------------------------------------------------------------------- */

router.post("/requests/:id/messages", requirePlatformRole(...SUPPORT_RESPONDER_ROLES), async (c) => {
  const actor: AuthUser = currentUser(c);
  const id = c.req.param("id");
  const body = await parseBody(c, messageBody);
  const row = await findPlatformRequest(c.env.DB, id);
  const info = clientInfo(c);
  const ts = nowIso();
  const isPublic = body.visibility === "public";
  const status = String(row.platform_status ?? "new");
  const isArchived = row.archived_at !== null || status === "resolved" || status === "closed";

  // Chamado arquivado/finalizado: conversa somente leitura para resposta
  // pública (é preciso Reabrir); notas internas continuam permitidas à equipe.
  if (isPublic && isArchived) {
    throw conflict("Chamado finalizado/arquivado: reabra o chamado para responder publicamente.");
  }

  const messageId = uuid();
  let update: Record<string, unknown> | null = null;
  let requesterMail: QueuedPlatformMail | null = null;
  const reopenFromWaiting = status === "waiting_customer" && isPublic;

  if (isPublic) {
    // 1ª resposta pública grava `first_response_at`; `new` passa a
    // `in_progress`; `waiting_customer` sai da espera (acumula pausa).
    update = buildPublicReplyUpdate(row, ts);
    const mailCtx = await platformMailContexts(c.env.DB, row, new URL(c.req.url).origin);
    requesterMail = requesterReplyMail(c.env.DB, mailCtx, false);
  }

  await c.env.DB.batch([
    insertStatement(c.env.DB, "support_messages", {
      id: messageId,
      request_id: id,
      author_type: "staff",
      author_name: actor.name,
      user_id: actor.id,
      body: body.body,
      visibility: body.visibility,
      created_at: ts,
    }),
    update
      ? updateStatement(c.env.DB, "support_requests", id, update, row.company_id)
      : c.env.DB
          .prepare(`UPDATE support_requests SET updated_at = ? WHERE id = ? AND company_id = ?`)
          .bind(ts, id, row.company_id),
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: isPublic ? "platform.support.reply" : "platform.support.note",
      entityType: "support_request",
      entityId: id,
      after: {
        code: row.code,
        protocol: row.protocol,
        companyId: row.company_id,
        visibility: body.visibility,
      },
      ip: info.ip,
      userAgent: info.userAgent,
    }),
    ...(requesterMail?.statements ?? []),
  ]);

  if (requesterMail && requesterMail.ids.length > 0) {
    await deliverOutbox(c.env.DB, row.company_id, requesterMail.ids, c.env);
  }
  // Só mensagem PÚBLICA vai para a sala do solicitante; nota interna nunca.
  if (isPublic) {
    await broadcastRoom(c.env, id, {
      type: "message",
      requestId: id,
      messageId,
      authorType: "staff",
      authorName: actor.name,
      at: ts,
    });
  }

  return c.json(
    {
      id: messageId,
      visibility: body.visibility,
      firstResponseAt: isPublic ? row.first_response_at ?? ts : row.first_response_at,
      platformStatus: update ? String(update.platform_status) : status,
      reopenedFromWaiting: reopenFromWaiting,
    },
    201,
  );
});

/* -------------------------------------------------------------------------- */
/* Anexo enviado pela equipe (resposta pública com arquivo)                   */
/* -------------------------------------------------------------------------- */

router.post("/requests/:id/attachments", requirePlatformRole(...SUPPORT_RESPONDER_ROLES), async (c) => {
  const actor: AuthUser = currentUser(c);
  const id = c.req.param("id");
  const row = await findPlatformRequest(c.env.DB, id);
  const status = String(row.platform_status ?? "new");
  const isArchived = row.archived_at !== null || status === "resolved" || status === "closed";
  if (isArchived) {
    throw conflict("Chamado finalizado/arquivado: reabra o chamado para responder publicamente.");
  }

  const contentType = c.req.header("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    throw badRequest("Envie o anexo como multipart/form-data (campo files e body opcional).");
  }

  const limit = await attachmentLimits(c.env.DB, row.company_id, false);
  const input = await parseMessageInput(c, limit);
  if (input.visibility === "internal") {
    throw badRequest("Anexo não é aceito em nota interna nesta versão: use uma resposta pública.");
  }
  if (input.files.length === 0) {
    throw badRequest("Selecione ao menos um arquivo para anexar.");
  }
  await validateAttachments(c.env.DB, row.company_id, id, input.files, false);

  const ts = nowIso();
  const origin = new URL(c.req.url).origin;
  const info = clientInfo(c);
  const messageId = uuid();
  const update = buildPublicReplyUpdate(row, ts);
  const mailCtx = await platformMailContexts(c.env.DB, row, origin);
  const requesterMail = requesterReplyMail(c.env.DB, mailCtx, true);
  const stored = await storeAttachments(
    c.env,
    row.company_id,
    messageId,
    input.files,
    { userId: actor.id, name: actor.name },
    ts,
  );

  try {
    await c.env.DB.batch([
      insertStatement(c.env.DB, "support_messages", {
        id: messageId,
        request_id: id,
        author_type: "staff",
        author_name: actor.name,
        user_id: actor.id,
        body: input.text,
        visibility: "public",
        created_at: ts,
      }),
      updateStatement(c.env.DB, "support_requests", id, update, row.company_id),
      auditStatement(c.env.DB, {
        companyId: PLATFORM_COMPANY_ID,
        actor: { id: actor.id, name: actor.name },
        module: "platform",
        action: "platform.support.attachment_upload",
        entityType: "support_request",
        entityId: id,
        after: {
          code: row.code,
          protocol: row.protocol,
          companyId: row.company_id,
          attachmentCount: input.files.length,
        },
        ip: info.ip,
        userAgent: info.userAgent,
      }),
      ...requesterMail.statements,
      ...stored.statements,
    ]);
  } catch (error) {
    await Promise.allSettled(stored.keys.map((key) => optionalBucket(c.env)?.delete(key)));
    throw error;
  }

  await deliverOutbox(c.env.DB, row.company_id, requesterMail.ids, c.env);
  await broadcastRoom(c.env, id, {
    type: "message",
    requestId: id,
    messageId,
    authorType: "staff",
    authorName: actor.name,
    at: ts,
  });

  return c.json({ id: messageId, visibility: "public", attachmentCount: input.files.length }, 201);
});

/* -------------------------------------------------------------------------- */
/* Atualização de status / prioridade / categoria / responsável               */
/* -------------------------------------------------------------------------- */

async function assertAssignee(db: D1Database, assigneeId: string): Promise<void> {
  const row = await oneRow<{ id: string }>(
    db,
    `SELECT u.id
       FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.id = ? AND u.company_id = ? AND u.is_platform_admin = 1 AND u.is_active = 1
        AND r.code IN ('platform_owner','platform_admin','platform_support')`,
    [assigneeId, PLATFORM_COMPANY_ID],
  );
  if (!row) throw badRequest("Responsável precisa ser um operador staff ativo da plataforma.");
}

router.patch("/requests/:id", requirePlatformRole(...SUPPORT_RESPONDER_ROLES), async (c) => {
  const actor = currentUser(c);
  const id = c.req.param("id");
  const body = await parseBody(c, patchBody);
  if (
    body.platformStatus === undefined &&
    body.priority === undefined &&
    body.category === undefined &&
    body.assigneeId === undefined
  ) {
    throw badRequest("Informe ao menos um campo para atualizar.");
  }
  const row = await findPlatformRequest(c.env.DB, id);
  const info = clientInfo(c);
  const ts = nowIso();

  const currentStatus = String(row.platform_status ?? "new") as SupportPlatformStatus;
  let nextStatus: SupportPlatformStatus = currentStatus;
  let slaColumns: WaitingColumns = {
    platformStatus: currentStatus,
    waitingStartedAt: row.waiting_started_at,
    waitingSeconds: Number(row.waiting_seconds ?? 0),
    slaDueFirstResponseAt: row.sla_due_first_response_at,
    slaDueResolutionAt: row.sla_due_resolution_at,
  };

  if (body.platformStatus !== undefined && body.platformStatus !== currentStatus) {
    const allowed = SUPPORT_PLATFORM_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(body.platformStatus)) {
      throw conflict(
        `Transição de status inválida: ${currentStatus} → ${body.platformStatus}.`,
        { from: currentStatus, to: body.platformStatus, allowed },
      );
    }
    nextStatus = body.platformStatus;
    slaColumns = applyStatusToSla(slaColumns, nextStatus, ts);
  }

  const nextPriority = (body.priority ?? row.priority) as SupportPriority;
  if (body.priority !== undefined && body.priority !== row.priority) {
    // Mudança de prioridade recalcula os prazos a partir de `created_at`,
    // somando a espera acumulada (`waiting_seconds`), inclusive a pausa em curso
    // se o chamado segue em `waiting_customer`.
    let waitingSeconds = slaColumns.waitingSeconds;
    if (slaColumns.platformStatus === "waiting_customer" && slaColumns.waitingStartedAt) {
      const started = new Date(slaColumns.waitingStartedAt).getTime();
      if (Number.isFinite(started)) waitingSeconds += Math.max(0, Math.round((Date.now() - started) / 1000));
    }
    const recalculated = computeSlaDue(row.created_at, nextPriority, waitingSeconds);
    slaColumns = {
      ...slaColumns,
      slaDueFirstResponseAt: recalculated.firstResponseDueAt,
      slaDueResolutionAt: recalculated.resolutionDueAt,
    };
  }

  if (body.assigneeId !== undefined && body.assigneeId !== null) {
    await assertAssignee(c.env.DB, body.assigneeId);
  }

  const resolvedNow = nextStatus === "resolved" || nextStatus === "closed";
  const wasResolved = currentStatus === "resolved" || currentStatus === "closed";
  const update: Record<string, unknown> = {
    platform_status: nextStatus,
    status: legacyStatusForPlatformStatus(nextStatus),
    priority: nextPriority,
    category: body.category !== undefined ? body.category : row.category,
    assignee_id: body.assigneeId !== undefined ? body.assigneeId : row.assignee_id,
    waiting_started_at: slaColumns.waitingStartedAt,
    waiting_seconds: slaColumns.waitingSeconds,
    sla_due_first_response_at: slaColumns.slaDueFirstResponseAt,
    sla_due_resolution_at: slaColumns.slaDueResolutionAt,
    updated_at: ts,
  };
  if (resolvedNow && !wasResolved) {
    update.resolved_at = ts;
    update.resolved_by = actor.id;
  } else if (!resolvedNow && wasResolved) {
    update.resolved_at = null;
    update.resolved_by = null;
  }
  // Arquivamento automático ao finalizar; reabertura (in_progress) limpa
  // também os dados de encerramento pelo cliente.
  if (resolvedNow) {
    update.archived_at = row.archived_at ?? ts;
  } else {
    if (row.archived_at !== null || wasResolved) update.archived_at = null;
    update.cancel_reason = null;
    update.cancelled_by = null;
    update.cancelled_at = null;
  }

  // E-mail por transição visível ao cliente (aguardando cliente, resolvido,
  // fechado, em atendimento/reaberto). `waiting_internal` e mudanças só
  // internas (prioridade/categoria/atribuição) NÃO geram e-mail.
  const statusChanged = nextStatus !== currentStatus;
  let transitionMail: QueuedPlatformMail | null = null;
  if (statusChanged && ["in_progress", "waiting_customer", "resolved", "closed"].includes(nextStatus)) {
    const reopened = nextStatus === "in_progress" && (wasResolved || row.cancelled_at !== null);
    const lines: Record<string, { subjectTail: string; line: string }> = {
      waiting_customer: {
        subjectTail: "Aguardando sua resposta",
        line: "A equipe Facil está aguardando uma resposta sua no chamado.",
      },
      resolved: {
        subjectTail: "Chamado resolvido",
        line: "O seu chamado foi resolvido pela equipe Facil.",
      },
      closed: {
        subjectTail: "Chamado encerrado",
        line: "O seu chamado foi encerrado pela equipe Facil.",
      },
      in_progress: reopened
        ? { subjectTail: "Chamado reaberto", line: "O seu chamado foi reaberto pela equipe Facil." }
        : { subjectTail: "Chamado em atendimento", line: "O seu chamado está em atendimento pela equipe Facil." },
    };
    const chosen = lines[nextStatus];
    if (chosen) {
      const companyName = await companyDisplayName(c.env.DB, row.company_id);
      transitionMail = queuePlatformRequesterEvent(
        c.env.DB,
        {
          tenantCompanyId: row.company_id,
          requestId: id,
          code: row.code,
          protocol: row.protocol,
          companyName,
          origin: new URL(c.req.url).origin,
        },
        {
          requesterName: row.requester_name,
          requesterEmail: row.requester_email,
          subjectTail: chosen.subjectTail,
          line: chosen.line,
        },
      );
    }
  }

  await c.env.DB.batch([
    updateStatement(c.env.DB, "support_requests", id, update, row.company_id),
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: "platform.support.updated",
      entityType: "support_request",
      entityId: id,
      before: {
        platformStatus: currentStatus,
        priority: row.priority,
        category: row.category,
        assigneeId: row.assignee_id,
      },
      after: {
        code: row.code,
        protocol: row.protocol,
        companyId: row.company_id,
        platformStatus: nextStatus,
        priority: nextPriority,
        category: body.category !== undefined ? body.category : row.category,
        assigneeId: body.assigneeId !== undefined ? body.assigneeId : row.assignee_id,
      },
      reason: body.reason ?? null,
      ip: info.ip,
      userAgent: info.userAgent,
    }),
    ...(transitionMail?.statements ?? []),
  ]);

  if (transitionMail && transitionMail.ids.length > 0) {
    await deliverOutbox(c.env.DB, row.company_id, transitionMail.ids, c.env);
  }

  return c.json({
    ok: true,
    platformStatus: nextStatus,
    priority: nextPriority,
    category: body.category !== undefined ? body.category : row.category,
    assigneeId: body.assigneeId !== undefined ? body.assigneeId : row.assignee_id,
    firstResponseAt: row.first_response_at,
    slaDueFirstResponseAt: slaColumns.slaDueFirstResponseAt,
    slaDueResolutionAt: slaColumns.slaDueResolutionAt,
    waitingSeconds: slaColumns.waitingSeconds,
    waitingStartedAt: slaColumns.waitingStartedAt,
    archivedAt: resolvedNow ? (row.archived_at ?? ts) : null,
  });
});

/* -------------------------------------------------------------------------- */
/* Download de anexo (staff autenticado)                                      */
/* -------------------------------------------------------------------------- */

function safeInlineDisposition(mimeType: string): "inline" | "attachment" {
  const normalized = normalizeMimeType(mimeType);
  const inlineSafe = normalized === "application/pdf" || (normalized.startsWith("image/") && !normalized.includes("svg"));
  return inlineSafe ? "inline" : "attachment";
}

router.get("/requests/:id/attachments/:attachmentId", async (c) => {
  const actor = currentUser(c);
  const id = c.req.param("id");
  const attachmentId = c.req.param("attachmentId");
  const requestRow = await findPlatformRequest(c.env.DB, id);

  const attachment = await oneRow<{
    id: string;
    entity_id: string;
    filename: string;
    mime_type: string;
    size_bytes: number;
    storage: string;
    r2_key: string | null;
    content: ArrayBuffer | Uint8Array | number[] | null;
  }>(
    c.env.DB,
    `SELECT a.id, a.entity_id, a.filename, a.mime_type, a.size_bytes, a.storage, a.r2_key, a.content
       FROM attachments a
       JOIN support_messages m ON m.id = a.entity_id
      WHERE a.id = ? AND a.entity_type = 'support_message' AND m.request_id = ? AND a.company_id = ?
        AND a.deleted_at IS NULL`,
    [attachmentId, id, requestRow.company_id],
  );
  if (!attachment) throw notFound("Anexo não encontrado.");

  const headers: Record<string, string> = {
    "content-type": attachment.mime_type,
    "content-disposition": `${safeInlineDisposition(attachment.mime_type)}; filename="${encodeURIComponent(attachment.filename)}"`,
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  };

  const info = clientInfo(c);
  await recordAudit(c.env.DB, {
    companyId: PLATFORM_COMPANY_ID,
    actor: { id: actor.id, name: actor.name },
    module: "platform",
    action: "platform.support.attachment_downloaded",
    entityType: "support_request",
    entityId: id,
    after: {
      attachmentId,
      code: requestRow.code,
      protocol: requestRow.protocol,
      companyId: requestRow.company_id,
    },
    ip: info.ip,
    userAgent: info.userAgent,
  });

  if (attachment.storage === "r2" && attachment.r2_key) {
    const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS;
    if (!bucket) {
      throw new ApiError(503, "R2_UNAVAILABLE", "Armazenamento de anexos indisponível.");
    }
    const object = await bucket.get(attachment.r2_key);
    if (!object) throw notFound("Arquivo não encontrado no armazenamento.");
    return new Response(object.body, {
      headers: { ...headers, "content-length": String(object.size), etag: object.httpEtag },
    });
  }

  if (attachment.content === null) throw notFound("Arquivo não encontrado.");
  const bytes =
    attachment.content instanceof ArrayBuffer
      ? new Uint8Array(attachment.content)
      : attachment.content instanceof Uint8Array
        ? attachment.content
        : new Uint8Array(attachment.content);
  return new Response(bytes, { headers: { ...headers, "content-length": String(bytes.byteLength) } });
});

export default router;
