import { Hono } from "hono";
import { PERMISSIONS } from "@shared/permissions";
import type { AppEnv, AuthUser } from "../types";
import { currentUser, requireAuth, requirePermission } from "../auth";
import { auditStatement, clientInfo } from "../audit";
import { allRows, countRows, normalizePage, offsetOf, oneRow } from "../db";
import { forbidden, notFound } from "../errors";
import { attachmentDisposition } from "../files";
import { assertEntityAccess, ENTITY_PERMISSIONS } from "./attachments";

/**
 * Central de Documentos — consulta (Etapa C, D-79).
 *
 * Catálogo somente-leitura sobre a tabela `attachments` que já existe: os
 * arquivos continuam vinculados aos registros de origem, sem cópias físicas.
 * A visibilidade de cada linha espelha a regra do módulo de origem
 * (permissão do módulo + visibilidade da entidade + escopo de local),
 * calculada no servidor — nunca só escondendo botões no cliente.
 * Renomear/arquivar/excluir são da Etapa D.
 */

const router = new Hono<AppEnv>();
router.use("*", requireAuth);

/** PDFs gerados pelo sistema (mesmo padrão do refinamento 0.17.1). */
const GENERATED_PDF_SQL =
  "(a.filename LIKE 'chamado-tck-%' ESCAPE '\\' OR a.filename LIKE 'ordem-os-%' ESCAPE '\\') AND a.mime_type = 'application/pdf'";

const LIBRARY_FROM = `
 FROM attachments a
 LEFT JOIN users up ON up.id = a.uploaded_by
 LEFT JOIN tickets tk ON a.entity_type = 'ticket' AND tk.id = a.entity_id
 LEFT JOIN work_orders wo ON a.entity_type = 'work_order' AND wo.id = a.entity_id
 LEFT JOIN work_order_checklist_items ci ON a.entity_type = 'work_order_checklist_item' AND ci.id = a.entity_id
 LEFT JOIN work_orders woItem ON woItem.id = ci.work_order_id
 LEFT JOIN purchase_requests pr ON a.entity_type = 'purchase_request' AND pr.id = a.entity_id
 LEFT JOIN purchase_receipts prc ON a.entity_type = 'purchase_receipt' AND prc.id = a.entity_id
 LEFT JOIN purchase_requests prr ON prr.id = prc.request_id
 LEFT JOIN inventories inv ON a.entity_type = 'inventory' AND inv.id = a.entity_id
 LEFT JOIN consumption_records cr ON a.entity_type = 'consumption_record' AND cr.id = a.entity_id
 LEFT JOIN assets ast ON a.entity_type = 'asset' AND ast.id = a.entity_id`;

/**
 * Condições de visibilidade por tipo de entidade, fiéis às regras de cada
 * módulo (as mesmas de `assertEntityAccess` nos downloads diretos).
 */
function visibilityWhere(user: AuthUser): { clause: string; params: (string | number)[] } {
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
  return { clause: conditions.join(" OR "), params };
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
    generated: GENERATED_PDF_PATTERN.test(String(row.filename)) && String(row.mime_type) === "application/pdf",
  };
}

const GENERATED_PDF_PATTERN = /^(chamado|ordem)-[a-z0-9-]+\.pdf$/i;

const LIBRARY_SELECT = `
 SELECT a.id, a.filename, a.mime_type, a.size_bytes, a.storage, a.entity_type, a.entity_id,
        a.uploaded_by, a.created_at,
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
  const vis = visibilityWhere(user);
  const stats = await oneRow<Record<string, unknown>>(
    c.env.DB,
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(a.size_bytes), 0) AS total_bytes,
            SUM(CASE WHEN ${GENERATED_PDF_SQL} THEN 1 ELSE 0 END) AS generated_count
       ${LIBRARY_FROM}
      WHERE ${vis.clause}`,
    vis.params,
  );
  const byType = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT a.entity_type, COUNT(*) AS total FROM attachments a
      LEFT JOIN tickets tk ON a.entity_type = 'ticket' AND tk.id = a.entity_id
      LEFT JOIN work_orders wo ON a.entity_type = 'work_order' AND wo.id = a.entity_id
      LEFT JOIN work_order_checklist_items ci ON a.entity_type = 'work_order_checklist_item' AND ci.id = a.entity_id
      LEFT JOIN work_orders woItem ON woItem.id = ci.work_order_id
      LEFT JOIN purchase_requests pr ON a.entity_type = 'purchase_request' AND pr.id = a.entity_id
      LEFT JOIN purchase_receipts prc ON a.entity_type = 'purchase_receipt' AND prc.id = a.entity_id
      LEFT JOIN purchase_requests prr ON prr.id = prc.request_id
      LEFT JOIN inventories inv ON a.entity_type = 'inventory' AND inv.id = a.entity_id
      LEFT JOIN consumption_records cr ON a.entity_type = 'consumption_record' AND cr.id = a.entity_id
      LEFT JOIN assets ast ON a.entity_type = 'asset' AND ast.id = a.entity_id
     WHERE ${vis.clause}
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
    totalBytes: Number(stats?.total_bytes ?? 0),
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

  const vis = visibilityWhere(user);
  const clauses: string[] = [`(${vis.clause})`];
  const params: (string | number)[] = [...vis.params];

  const search = url.searchParams.get("search")?.trim();
  if (search) {
    clauses.push("a.filename LIKE ?");
    params.push(`%${search}%`);
  }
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

router.get("/:id", async (c) => {
  const user = currentUser(c);
  const isDownload = new URL(c.req.url).searchParams.get("download") === "1";
  const permission = isDownload ? PERMISSIONS.DOCUMENTS_DOWNLOAD : PERMISSIONS.DOCUMENTS_VIEW;
  if (!user.permissions.has(permission)) {
    throw forbidden(`Permissão necessária: ${permission}.`);
  }

  const row = await oneRow<{
    id: string;
    entity_type: string;
    entity_id: string;
    filename: string;
    mime_type: string;
    size_bytes: number;
    content: ArrayBuffer | Uint8Array | number[] | null;
    storage: string;
    r2_key: string | null;
  }>(
    c.env.DB,
    `SELECT id, entity_type, entity_id, filename, mime_type, size_bytes, content, storage, r2_key
       FROM attachments WHERE id = ?`,
    [c.req.param("id")],
  );
  if (!row) throw notFound("Arquivo não encontrado.");

  if (row.entity_type === "support_message") {
    if (!user.permissions.has(PERMISSIONS.SUPPORT_MANAGE)) {
      throw forbidden("Anexos do suporte exigem suporte.manage.");
    }
  } else {
    const modulePermission = ENTITY_PERMISSIONS[row.entity_type];
    if (!modulePermission || !user.permissions.has(modulePermission)) {
      throw forbidden(`Permissão necessária: ${modulePermission ?? "documents.view"}.`);
    }
    await assertEntityAccess(c.env.DB, user, row.entity_type, row.entity_id);
  }

  let bytes: Uint8Array | null = null;
  if (row.storage === "r2" && row.r2_key) {
    const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS;
    const object = bucket ? await bucket.get(row.r2_key) : null;
    if (!object) throw notFound("O conteúdo do arquivo não está disponível.");
    bytes = new Uint8Array(await object.arrayBuffer());
  } else if (row.content) {
    bytes =
      row.content instanceof ArrayBuffer
        ? new Uint8Array(row.content)
        : row.content instanceof Uint8Array
          ? row.content
          : new Uint8Array(row.content);
  }
  if (!bytes) throw notFound("O conteúdo do arquivo não está disponível neste módulo.");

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
