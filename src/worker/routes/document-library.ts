import { Hono } from "hono";
import { z } from "zod";
import { PERMISSIONS } from "@shared/permissions";
import type { AppEnv, AuthUser } from "../types";
import { currentUser, requireAuth, requirePermission } from "../auth";
import { auditStatement, clientInfo } from "../audit";
import { allRows, countRows, normalizePage, offsetOf, oneRow, updateStatement } from "../db";
import { badRequest, conflict, forbidden, notFound, parseBody } from "../errors";
import { attachmentDisposition } from "../files";
import { tenantId } from "../tenant";
import { assertEntityAccess, ENTITY_PERMISSIONS } from "./attachments";

/**
 * Central de Documentos — consulta e administração (Etapas C e D, D-79).
 *
 * Catálogo sobre a tabela `attachments` que já existe: os arquivos continuam
 * vinculados aos registros de origem, sem cópias físicas. A visibilidade de
 * cada linha espelha a regra do módulo de origem (permissão do módulo +
 * visibilidade da entidade + escopo de local), calculada no servidor.
 * Administração (Etapa D): renomear exibe nome lógico sem tocar o binário;
 * arquivar tira da visão ativa; excluir é lógico (`deleted_at`) e reversível
 * por `restore` — o conteúdo só some se o módulo de origem o apagar.
 */

const router = new Hono<AppEnv>();
router.use("*", requireAuth);

/** PDFs gerados pelo sistema (mesmo padrão do refinamento 0.17.1). */
const GENERATED_PDF_SQL =
  "(a.filename LIKE 'chamado-tck-%' ESCAPE '\\' OR a.filename LIKE 'ordem-os-%' ESCAPE '\\') AND a.mime_type = 'application/pdf'";

const LIBRARY_FROM = `
 FROM attachments a
 LEFT JOIN users up ON up.id = a.uploaded_by AND up.company_id = a.company_id
 LEFT JOIN tickets tk ON a.entity_type = 'ticket' AND tk.id = a.entity_id AND tk.company_id = a.company_id
 LEFT JOIN work_orders wo ON a.entity_type = 'work_order' AND wo.id = a.entity_id AND wo.company_id = a.company_id
 LEFT JOIN work_order_checklist_items ci ON a.entity_type = 'work_order_checklist_item' AND ci.id = a.entity_id
 LEFT JOIN work_orders woItem ON woItem.id = ci.work_order_id AND woItem.company_id = a.company_id
 LEFT JOIN purchase_requests pr ON a.entity_type = 'purchase_request' AND pr.id = a.entity_id AND pr.company_id = a.company_id
 LEFT JOIN purchase_receipts prc ON a.entity_type = 'purchase_receipt' AND prc.id = a.entity_id AND prc.company_id = a.company_id
 LEFT JOIN purchase_requests prr ON prr.id = prc.request_id AND prr.company_id = a.company_id
 LEFT JOIN inventories inv ON a.entity_type = 'inventory' AND inv.id = a.entity_id AND inv.company_id = a.company_id
 LEFT JOIN consumption_records cr ON a.entity_type = 'consumption_record' AND cr.id = a.entity_id AND cr.company_id = a.company_id
 LEFT JOIN assets ast ON a.entity_type = 'asset' AND ast.id = a.entity_id AND ast.company_id = a.company_id`;

/**
 * Condições de visibilidade por tipo de entidade, fiéis às regras de cada
 * módulo (as mesmas de `assertEntityAccess` nos downloads diretos).
 * Sempre prefixada pelo escopo da empresa da sessão.
 */
function visibilityWhere(user: AuthUser, companyId: string): { clause: string; params: (string | number)[] } {
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  const has = (permission: string) => user.permissions.has(permission);
  const scope = user.locationScope;
  const locClause = (expr: string): string => {
    if (scope.length === 0) return "1 = 1";
    params.push(...scope);
    return `(${expr} IS NULL OR ${expr} IN (${scope.map(() => "?").join(", ")}))`;
  };

  if (has(PERMISSIONS.SUPPORT_MANAGE)) {
    conditions.push("a.entity_type = 'support_message'");
  }
  if (has(PERMISSIONS.TICKETS_VIEW)) {
    const parts = ["a.entity_type = 'ticket'", "tk.id IS NOT NULL"];
    if (!has(PERMISSIONS.TICKETS_VIEW_ALL)) {
      parts.push("(tk.requester_id = ? OR tk.assignee_id = ?)");
      params.push(user.id, user.id);
    }
    parts.push(locClause("tk.location_id"));
    conditions.push(`(${parts.join(" AND ")})`);
  }
  if (has(PERMISSIONS.WORKORDERS_VIEW)) {
    conditions.push(`(a.entity_type = 'work_order' AND wo.id IS NOT NULL AND ${locClause("wo.location_id")})`);
    conditions.push(
      `(a.entity_type = 'work_order_checklist_item' AND woItem.id IS NOT NULL AND ${locClause("woItem.location_id")})`,
    );
  }
  if (has(PERMISSIONS.PURCHASES_VIEW)) {
    conditions.push(`(a.entity_type = 'purchase_request' AND pr.id IS NOT NULL AND ${locClause("pr.location_id")})`);
    conditions.push(`(a.entity_type = 'purchase_receipt' AND prc.id IS NOT NULL AND ${locClause("prr.location_id")})`);
  }
  if (has(PERMISSIONS.INVENTORY_VIEW)) {
    conditions.push(`(a.entity_type = 'inventory' AND inv.id IS NOT NULL AND ${locClause("inv.location_id")})`);
  }
  if (has(PERMISSIONS.CONSUMPTION_VIEW)) {
    conditions.push(
      `(a.entity_type = 'consumption_record' AND cr.id IS NOT NULL AND ${locClause("cr.location_id")})`,
    );
  }
  if (has(PERMISSIONS.CATALOG_VIEW)) {
    conditions.push("a.entity_type = 'product'");
  }
  if (has(PERMISSIONS.STRUCTURE_VIEW)) {
    conditions.push(`(a.entity_type = 'location' AND ${locClause("a.entity_id")})`);
  }
  if (has(PERMISSIONS.ASSETS_VIEW)) {
    conditions.push(`(a.entity_type = 'asset' AND ast.id IS NOT NULL AND ${locClause("ast.location_id")})`);
  }

  if (conditions.length === 0) return { clause: "1 = 0", params };
  return { clause: `a.company_id = ? AND (${conditions.join(" OR ")})`, params: [companyId, ...params] };
}

function originOf(row: Record<string, unknown>): { code: string | null; title: string | null; linkId: string | null } {
  const s = (value: unknown) => (value ? String(value) : null);
  switch (String(row.entity_type)) {
    case "ticket":
      return { code: s(row.ticket_code), title: s(row.ticket_title), linkId: s(row.entity_id) };
    case "work_order":
      return { code: s(row.wo_code), title: s(row.wo_title), linkId: s(row.entity_id) };
    case "work_order_checklist_item":
      return { code: s(row.wo_item_code), title: s(row.wo_item_title), linkId: s(row.wo_item_id) };
    case "purchase_request":
      return { code: s(row.purchase_code), title: null, linkId: s(row.entity_id) };
    case "purchase_receipt":
      return { code: s(row.receipt_code), title: null, linkId: s(row.receipt_request_id) };
    case "inventory":
      return { code: s(row.inventory_code), title: null, linkId: s(row.entity_id) };
    case "consumption_record":
      return { code: s(row.consumption_code), title: null, linkId: s(row.entity_id) };
    case "asset":
      return { code: s(row.asset_code), title: s(row.asset_name), linkId: s(row.entity_id) };
    default:
      return { code: null, title: null, linkId: null };
  }
}

function mapLibraryRow(row: Record<string, unknown>) {
  const origin = originOf(row);
  return {
    id: String(row.id),
    filename: String(row.filename),
    displayName: row.display_name ? String(row.display_name) : null,
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    storage: String(row.storage ?? "d1"),
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    originCode: origin.code,
    originTitle: origin.title,
    originLinkId: origin.linkId,
    uploadedBy: row.uploaded_by ? String(row.uploaded_by) : null,
    uploadedByName: row.uploaded_by_name ? String(row.uploaded_by_name) : null,
    createdAt: String(row.created_at),
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    generated: GENERATED_PDF_PATTERN.test(String(row.filename)) && String(row.mime_type) === "application/pdf",
  };
}

const GENERATED_PDF_PATTERN = /^(chamado|ordem)-[a-z0-9-]+\.pdf$/i;

const LIBRARY_SELECT = `
 SELECT a.id, a.filename, a.display_name, a.mime_type, a.size_bytes, a.storage, a.entity_type, a.entity_id,
        a.uploaded_by, a.created_at, a.archived_at, a.deleted_at,
        COALESCE(up.name, a.author_name) AS uploaded_by_name,
        tk.code AS ticket_code, tk.title AS ticket_title,
        wo.code AS wo_code, wo.title AS wo_title,
        woItem.code AS wo_item_code, woItem.title AS wo_item_title, woItem.id AS wo_item_id,
        pr.code AS purchase_code,
        prc.code AS receipt_code, prc.request_id AS receipt_request_id,
        inv.code AS inventory_code,
        cr.code AS consumption_code,
        ast.code AS asset_code, ast.name AS asset_name
 ${LIBRARY_FROM}`;

router.get("/stats", requirePermission(PERMISSIONS.DOCUMENTS_VIEW), async (c) => {
  const user = currentUser(c);
  const vis = visibilityWhere(user, tenantId(c));
  const activeWhere = `(${vis.clause}) AND a.deleted_at IS NULL`;
  const stats = await oneRow<Record<string, unknown>>(
    c.env.DB,
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(a.size_bytes), 0) AS total_bytes,
            SUM(CASE WHEN ${GENERATED_PDF_SQL} THEN 1 ELSE 0 END) AS generated_count,
            SUM(CASE WHEN a.archived_at IS NOT NULL THEN 1 ELSE 0 END) AS archived_count,
            COALESCE(SUM(CASE WHEN a.storage = 'r2' THEN a.size_bytes ELSE 0 END), 0) AS r2_bytes,
            COALESCE(SUM(CASE WHEN a.storage = 'd1' THEN a.size_bytes ELSE 0 END), 0) AS d1_bytes
       ${LIBRARY_FROM}
      WHERE ${activeWhere}`,
    vis.params,
  );
  const deletedCount = await countRows(
    c.env.DB,
    `SELECT COUNT(*) ${LIBRARY_FROM} WHERE (${vis.clause}) AND a.deleted_at IS NOT NULL`,
    vis.params,
  );
  const byType = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT a.entity_type, COUNT(*) AS total FROM attachments a
      LEFT JOIN tickets tk ON a.entity_type = 'ticket' AND tk.id = a.entity_id AND tk.company_id = a.company_id
      LEFT JOIN work_orders wo ON a.entity_type = 'work_order' AND wo.id = a.entity_id AND wo.company_id = a.company_id
      LEFT JOIN work_order_checklist_items ci ON a.entity_type = 'work_order_checklist_item' AND ci.id = a.entity_id
      LEFT JOIN work_orders woItem ON woItem.id = ci.work_order_id AND woItem.company_id = a.company_id
      LEFT JOIN purchase_requests pr ON a.entity_type = 'purchase_request' AND pr.id = a.entity_id AND pr.company_id = a.company_id
      LEFT JOIN purchase_receipts prc ON a.entity_type = 'purchase_receipt' AND prc.id = a.entity_id AND prc.company_id = a.company_id
      LEFT JOIN purchase_requests prr ON prr.id = prc.request_id AND prr.company_id = a.company_id
      LEFT JOIN inventories inv ON a.entity_type = 'inventory' AND inv.id = a.entity_id AND inv.company_id = a.company_id
      LEFT JOIN consumption_records cr ON a.entity_type = 'consumption_record' AND cr.id = a.entity_id AND cr.company_id = a.company_id
      LEFT JOIN assets ast ON a.entity_type = 'asset' AND ast.id = a.entity_id AND ast.company_id = a.company_id
     WHERE ${activeWhere}
     GROUP BY a.entity_type
     ORDER BY total DESC`,
    vis.params,
  );
  const total = Number(stats?.total ?? 0);
  const generated = Number(stats?.generated_count ?? 0);
  return c.json({
    total,
    generatedCount: generated,
    uploadedCount: total - generated,
    archivedCount: Number(stats?.archived_count ?? 0),
    deletedCount,
    totalBytes: Number(stats?.total_bytes ?? 0),
    storageBytes: { d1: Number(stats?.d1_bytes ?? 0), r2: Number(stats?.r2_bytes ?? 0) },
    byType: byType.map((row) => ({ entityType: String(row.entity_type), count: Number(row.total) })),
  });
});

router.get("/", requirePermission(PERMISSIONS.DOCUMENTS_VIEW), async (c) => {
  const user = currentUser(c);
  const url = new URL(c.req.url);
  const page = normalizePage({
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 25),
  });

  const vis = visibilityWhere(user, tenantId(c));
  const clauses: string[] = [`(${vis.clause})`];
  const params: (string | number)[] = [...vis.params];

  const search = url.searchParams.get("search")?.trim();
  if (search) {
    // Busca pelo nome original e pelo nome de exibição (renomeado na Central).
    clauses.push("(a.filename LIKE ? OR a.display_name LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  const status = url.searchParams.get("status")?.trim() || "active";
  if (status === "archived") clauses.push("a.archived_at IS NOT NULL AND a.deleted_at IS NULL");
  else if (status === "deleted") clauses.push("a.deleted_at IS NOT NULL");
  else if (status === "all") clauses.push("a.deleted_at IS NULL");
  else clauses.push("a.deleted_at IS NULL AND a.archived_at IS NULL");
  const entityType = url.searchParams.get("entityType")?.trim();
  if (entityType) {
    clauses.push("a.entity_type = ?");
    params.push(entityType);
  }
  const kind = url.searchParams.get("kind")?.trim();
  if (kind === "image") clauses.push("a.mime_type LIKE 'image/%'");
  else if (kind === "pdf") clauses.push("a.mime_type = 'application/pdf'");
  else if (kind === "doc") clauses.push("(a.mime_type NOT LIKE 'image/%' AND a.mime_type <> 'application/pdf')");
  const uploadedBy = url.searchParams.get("uploadedBy")?.trim();
  if (uploadedBy) {
    clauses.push("a.uploaded_by = ?");
    params.push(uploadedBy);
  }
  const from = url.searchParams.get("from")?.trim();
  if (from) {
    clauses.push("a.created_at >= ?");
    params.push(from);
  }
  const to = url.searchParams.get("to")?.trim();
  if (to) {
    clauses.push("a.created_at <= ?");
    params.push(to.length === 10 ? `${to}T23:59:59.999Z` : to);
  }
  const generatedOnly = url.searchParams.get("generated") === "true";
  if (generatedOnly) clauses.push(GENERATED_PDF_SQL);

  const where = `WHERE ${clauses.join(" AND ")}`;
  const total = await countRows(c.env.DB, `SELECT COUNT(*) ${LIBRARY_FROM} ${where}`, params);
  const rows = await allRows<Record<string, unknown>>(
    c.env.DB,
    `${LIBRARY_SELECT} ${where} ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`,
    [...params, page.pageSize, offsetOf(page)],
  );

  return c.json({ items: rows.map(mapLibraryRow), total, page: page.page, pageSize: page.pageSize });
});

/* -------------------------------------------------------------------------- */
/* Administração (Etapa D)                                                    */
/* -------------------------------------------------------------------------- */

interface LibraryFullRow {
  id: string;
  entity_type: string;
  entity_id: string;
  filename: string;
  display_name: string | null;
  mime_type: string;
  size_bytes: number;
  content: ArrayBuffer | Uint8Array | number[] | null;
  storage: string;
  r2_key: string | null;
  archived_at: string | null;
  deleted_at: string | null;
}

async function loadLibraryRow(db: D1Database, companyId: string, id: string): Promise<LibraryFullRow> {
  const row = await oneRow<LibraryFullRow>(
    db,
    `SELECT id, entity_type, entity_id, filename, display_name, mime_type, size_bytes,
            content, storage, r2_key, archived_at, deleted_at
       FROM attachments WHERE id = ? AND company_id = ?`,
    [id, companyId],
  );
  if (!row) throw notFound("Arquivo não encontrado.");
  return row;
}

/** Mesma regra de origem do download direto (módulo + entidade + escopo). */
async function assertOriginAccess(user: AuthUser, db: D1Database, row: LibraryFullRow): Promise<void> {
  if (row.entity_type === "support_message") {
    if (!user.permissions.has(PERMISSIONS.SUPPORT_MANAGE)) {
      throw forbidden("Anexos do suporte exigem suporte.manage.");
    }
    return;
  }
  const modulePermission = ENTITY_PERMISSIONS[row.entity_type];
  if (!modulePermission || !user.permissions.has(modulePermission)) {
    throw forbidden(`Permissão necessária: ${modulePermission ?? "documents.view"}.`);
  }
  await assertEntityAccess(db, user, row.entity_type, row.entity_id);
}

async function fetchAttachmentBytes(env: AppEnv["Bindings"], row: LibraryFullRow): Promise<Uint8Array> {
  if (row.storage === "r2" && row.r2_key) {
    const bucket = (env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS;
    const object = bucket ? await bucket.get(row.r2_key) : null;
    if (!object) throw notFound("O conteúdo do arquivo não está disponível.");
    return new Uint8Array(await object.arrayBuffer());
  }
  if (row.content) {
    return row.content instanceof ArrayBuffer
      ? new Uint8Array(row.content)
      : row.content instanceof Uint8Array
        ? row.content
        : new Uint8Array(row.content);
  }
  throw notFound("O conteúdo do arquivo não está disponível neste módulo.");
}

const renameBody = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Informe o nome de exibição.")
    .max(200)
    .refine((v) => !/[/\\]/.test(v), "O nome não pode conter barras."),
});

router.post("/:id/rename", requirePermission(PERMISSIONS.DOCUMENTS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const body = await parseBody(c, renameBody);
  const row = await loadLibraryRow(c.env.DB, companyId, c.req.param("id"));
  if (row.deleted_at) throw notFound("Arquivo não encontrado.");
  await assertOriginAccess(user, c.env.DB, row);

  const info = clientInfo(c);
  await c.env.DB.batch([
    updateStatement(c.env.DB, "attachments", row.id, { display_name: body.displayName }, companyId),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "documents",
      action: "document.rename",
      entityType: row.entity_type,
      entityId: row.entity_id,
      before: { attachmentId: row.id, displayName: row.display_name, filename: row.filename },
      after: { attachmentId: row.id, displayName: body.displayName },
      ...info,
    }),
  ]);
  return c.json({ id: row.id, displayName: body.displayName });
});

const archiveBody = z.object({ archived: z.boolean() });

router.post("/:id/archive", requirePermission(PERMISSIONS.DOCUMENTS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const body = await parseBody(c, archiveBody);
  const row = await loadLibraryRow(c.env.DB, companyId, c.req.param("id"));
  if (row.deleted_at) throw notFound("Arquivo não encontrado.");
  await assertOriginAccess(user, c.env.DB, row);

  const info = clientInfo(c);
  const ts = new Date().toISOString();
  await c.env.DB.batch([
    updateStatement(
      c.env.DB,
      "attachments",
      row.id,
      {
        archived_at: body.archived ? ts : null,
        archived_by: body.archived ? user.id : null,
      },
      companyId,
    ),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "documents",
      action: body.archived ? "document.archive" : "document.unarchive",
      entityType: row.entity_type,
      entityId: row.entity_id,
      before: { attachmentId: row.id, archivedAt: row.archived_at },
      after: { attachmentId: row.id, archivedAt: body.archived ? ts : null },
      ...info,
    }),
  ]);
  return c.json({ id: row.id, archivedAt: body.archived ? ts : null });
});

/**
 * Exclusão consciente: o arquivo continua vinculado ao registro de origem,
 * então a primeira chamada devolve 409 com o vínculo; só com `force: true`
 * a exclusão lógica é aplicada (binário preservado, restaurável).
 */
router.delete("/:id", requirePermission(PERMISSIONS.DOCUMENTS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const row = await loadLibraryRow(c.env.DB, companyId, c.req.param("id"));
  if (row.deleted_at) throw notFound("Arquivo não encontrado.");
  await assertOriginAccess(user, c.env.DB, row);

  const raw: unknown = await c.req.json().catch(() => ({}));
  const force = (raw as { force?: unknown } | null)?.force === true;
  if (!force) {
    throw conflict(
      `Arquivo vinculado a ${row.entity_type}/${row.entity_id}. Confirme a exclusão consciente para continuar (ela é reversível pela Central).`,
      { attachmentId: row.id, entityType: row.entity_type, entityId: row.entity_id, filename: row.filename },
    );
  }

  const info = clientInfo(c);
  const ts = new Date().toISOString();
  await c.env.DB.batch([
    updateStatement(c.env.DB, "attachments", row.id, { deleted_at: ts, deleted_by: user.id }, companyId),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "documents",
      action: "document.delete",
      entityType: row.entity_type,
      entityId: row.entity_id,
      before: { attachmentId: row.id, filename: row.filename },
      after: { attachmentId: row.id, deletedAt: ts },
      ...info,
    }),
  ]);
  return c.json({ ok: true });
});

router.post("/:id/restore", requirePermission(PERMISSIONS.DOCUMENTS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const row = await loadLibraryRow(c.env.DB, companyId, c.req.param("id"));
  if (!row.deleted_at) throw conflict("Arquivo não está excluído.");
  await assertOriginAccess(user, c.env.DB, row);

  const info = clientInfo(c);
  await c.env.DB.batch([
    updateStatement(c.env.DB, "attachments", row.id, { deleted_at: null, deleted_by: null }, companyId),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "documents",
      action: "document.restore",
      entityType: row.entity_type,
      entityId: row.entity_id,
      before: { attachmentId: row.id, deletedAt: row.deleted_at },
      after: { attachmentId: row.id, deletedAt: null },
      ...info,
    }),
  ]);
  return c.json({ ok: true });
});

/* -------------------------------------------------------------------------- */
/* Download em lote (ZIP sem compressão)                                      */
/* -------------------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries: { name: string; bytes: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const push = (arr: Uint8Array) => {
    chunks.push(arr);
    offset += arr.length;
  };
  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, entry.bytes.length, true);
    local.setUint32(22, entry.bytes.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    const localOffset = offset;
    push(new Uint8Array(local.buffer));
    push(nameBytes);
    push(entry.bytes);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, 0, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, entry.bytes.length, true);
    cen.setUint32(24, entry.bytes.length, true);
    cen.setUint16(28, nameBytes.length, true);
    cen.setUint32(42, localOffset, true);
    central.push(new Uint8Array(cen.buffer));
    central.push(nameBytes);
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const all = new Uint8Array(offset + centralSize + 22);
  let pos = 0;
  for (const chunk of chunks) {
    all.set(chunk, pos);
    pos += chunk.length;
  }
  for (const chunk of central) {
    all.set(chunk, pos);
    pos += chunk.length;
  }
  all.set(new Uint8Array(end.buffer), pos);
  return all;
}

const batchBody = z.object({ ids: z.array(z.string().min(1)).min(1).max(50) });
const MAX_BATCH_BYTES = 64 * 1024 * 1024;

router.post("/batch-download", requirePermission(PERMISSIONS.DOCUMENTS_DOWNLOAD), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const body = await parseBody(c, batchBody);

  const entries: { name: string; bytes: Uint8Array }[] = [];
  const usedNames = new Map<string, number>();
  let totalBytes = 0;
  for (const id of body.ids) {
    const row = await loadLibraryRow(c.env.DB, companyId, id);
    if (row.deleted_at) throw notFound("Arquivo não encontrado.");
    await assertOriginAccess(user, c.env.DB, row);
    totalBytes += row.size_bytes;
    if (totalBytes > MAX_BATCH_BYTES) {
      throw badRequest("A seleção excede 64 MB; baixe em lotes menores.");
    }
    const bytes = await fetchAttachmentBytes(c.env, row);
    const baseName = (row.display_name || row.filename).replace(/[/\\]/g, "-") || "arquivo";
    const seen = usedNames.get(baseName) ?? 0;
    usedNames.set(baseName, seen + 1);
    const name =
      seen === 0
        ? baseName
        : baseName.replace(/(\.[^.]+)$/, ` (${seen + 1})$1`);
    entries.push({ name, bytes });
  }

  const info = clientInfo(c);
  await c.env.DB.batch([
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "documents",
      action: "document.download_batch",
      entityType: "attachment",
      entityId: null,
      after: { count: entries.length, totalBytes, ids: body.ids },
      ...info,
    }),
  ]);

  const zip = buildZip(entries);
  return new Response(zip, {
    headers: {
      "content-type": "application/zip",
      "content-length": String(zip.byteLength),
      "content-disposition": 'attachment; filename="documentos-selecionados.zip"',
      "cache-control": "private, no-store",
    },
  });
});

router.get("/:id", async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const isDownload = new URL(c.req.url).searchParams.get("download") === "1";
  const permission = isDownload ? PERMISSIONS.DOCUMENTS_DOWNLOAD : PERMISSIONS.DOCUMENTS_VIEW;
  if (!user.permissions.has(permission)) {
    throw forbidden(`Permissão necessária: ${permission}.`);
  }

  const row = await loadLibraryRow(c.env.DB, companyId, c.req.param("id"));
  if (row.deleted_at) throw notFound("Arquivo não encontrado.");
  await assertOriginAccess(user, c.env.DB, row);
  const bytes = await fetchAttachmentBytes(c.env, row);

  if (isDownload) {
    const info = clientInfo(c);
    await c.env.DB.batch([
      auditStatement(c.env.DB, {
        actor: { id: user.id, name: user.name },
        module: "documents",
        action: "document.download",
        entityType: row.entity_type,
        entityId: row.entity_id,
        after: { attachmentId: row.id, filename: row.filename },
        ...info,
      }),
    ]);
  }

  return new Response(bytes, {
    headers: {
      "content-type": row.mime_type,
      "content-length": String(bytes.byteLength),
      "content-disposition": `${isDownload ? "attachment" : attachmentDisposition(row.mime_type)}; filename="${encodeURIComponent(row.filename)}"`,
      "cache-control": "private, no-store",
    },
  });
});

export default router;
