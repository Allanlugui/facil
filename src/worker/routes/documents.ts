import { Hono } from "hono";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { PERMISSIONS } from "@shared/permissions";
import {
  PRIORITY_LABEL,
  TICKET_STATUS_LABEL,
  WORK_ORDER_STATUS_LABEL,
  type Priority,
  type TicketStatus,
  type WorkOrderStatus,
} from "@shared/types";
import type { AppEnv, AuthUser } from "../types";
import { assertLocationAllowed, currentUser, requireAuth, requirePermission } from "../auth";
import { auditStatement, clientInfo } from "../audit";
import { allRows, oneRow } from "../db";
import { forbidden, notFound } from "../errors";
import { humanSize } from "../files";
import { listMaterialUse } from "../materials";
import { getSetting } from "./settings";
import { tenantId } from "../tenant";
import { nowIso, uuid } from "../util";

/**
 * Geração de documentos em PDF (Etapa A, D-79).
 *
 * O PDF nasce estruturado no servidor (pdf-lib, layout próprio — nunca
 * captura de tela) a partir dos dados do registro, já filtrados pelas
 * mesmas regras de visibilidade da tela: comentário interno de chamado só
 * entra para quem tem `tickets.view_all`. A cópia gerada é salva como anexo
 * do próprio registro (reaproveitando download, permissões e auditoria do
 * módulo de anexos) e a geração fica em `audit_log` (`document.generate`).
 */

const router = new Hono<AppEnv>();
router.use("*", requireAuth);

/* -------------------------------------------------------------------------- */
/* Identidade institucional                                                   */
/* -------------------------------------------------------------------------- */

interface Identity {
  name: string;
  legalName: string;
  tradeName: string;
  cnpj: string;
  address: string;
  phone: string;
  email: string;
  timezone: string;
}

async function loadIdentity(db: D1Database, companyId: string): Promise<Identity> {
  const get = (key: string, fallback: string) => getSetting(db, companyId, key, fallback);
  return {
    name: (await get("company.name", "")).trim(),
    legalName: (await get("company.legal_name", "")).trim(),
    tradeName: (await get("company.trade_name", "")).trim(),
    cnpj: (await get("company.cnpj", "")).trim(),
    address: (await get("company.address", "")).trim(),
    phone: (await get("company.phone", "")).trim(),
    email: (await get("company.email", "")).trim(),
    timezone: (await get("company.timezone", "America/Sao_Paulo")).trim() || "America/Sao_Paulo",
  };
}

/* -------------------------------------------------------------------------- */
/* Layout do PDF                                                              */
/* -------------------------------------------------------------------------- */

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;
const COLOR_TITLE = rgb(0.05, 0.32, 0.28);
const COLOR_BODY = rgb(0.13, 0.16, 0.23);
const COLOR_MUTED = rgb(0.42, 0.47, 0.55);
const COLOR_RULE = rgb(0.82, 0.85, 0.88);

/**
 * pdf-lib usa fontes padrão WinAnsi: acentos latinos passam, símbolos fora
 * dessa tabela (setas, check, emoji) quebrariam a geração. Traduzimos os
 * conhecidos e removemos o restante — o texto do usuário nunca é executado.
 */
function sanitizePdfText(value: string): string {
  const replacements: Record<string, string> = {
    "→": "->",
    "←": "<-",
    "✓": "OK",
    "•": "-",
    "—": "-",
    "–": "-",
    "‘": "'",
    "’": "'",
    "“": '"',
    "”": '"',
    "…": "...",
  };
  let out = "";
  for (const ch of value) {
    if (replacements[ch]) {
      out += replacements[ch];
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if (code === 9 || code === 10 || (code >= 32 && code <= 255)) out += ch;
    else if (code > 255) out += "?";
  }
  return out;
}

class PdfBuilder {
  doc!: PDFDocument;
  private regular!: PDFFont;
  private boldFont!: PDFFont;
  private page!: PDFPage;
  private pages: PDFPage[] = [];
  private y = PAGE_H - MARGIN;

  async init(): Promise<void> {
    this.doc = await PDFDocument.create();
    this.regular = await this.doc.embedFont(StandardFonts.Helvetica);
    this.boldFont = await this.doc.embedFont(StandardFonts.HelveticaBold);
    this.newPage();
  }

  private newPage(): void {
    this.page = this.doc.addPage([PAGE_W, PAGE_H]);
    this.pages.push(this.page);
    this.y = PAGE_H - MARGIN;
  }

  private ensure(space: number): void {
    if (this.y - space < MARGIN + 8) this.newPage();
  }

  private wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
    const lines: string[] = [];
    for (const paragraph of sanitizePdfText(text).split("\n")) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push("");
        continue;
      }
      let current = "";
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth || current === "") {
          current = candidate;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }

  private drawLines(
    lines: string[],
    x: number,
    size: number,
    font: PDFFont,
    color: ReturnType<typeof rgb>,
    lineHeight = 1.35,
  ): void {
    for (const line of lines) {
      this.ensure(size * lineHeight + 2);
      if (line) this.page.drawText(line, { x, y: this.y - size, size, font, color });
      this.y -= size * lineHeight;
    }
  }

  text(
    value: string,
    opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; gapAfter?: number } = {},
  ): void {
    const size = opts.size ?? 10;
    const font = opts.bold ? this.boldFont : this.regular;
    const lines = this.wrap(value, font, size, CONTENT_W);
    this.drawLines(lines, MARGIN, size, font, opts.color ?? COLOR_BODY);
    this.y -= opts.gapAfter ?? 4;
  }

  section(title: string): void {
    this.ensure(36);
    this.y -= 6;
    const font = this.boldFont;
    const size = 11.5;
    this.page.drawText(sanitizePdfText(title.toUpperCase()), {
      x: MARGIN,
      y: this.y - size,
      size,
      font,
      color: COLOR_TITLE,
    });
    this.y -= size * 1.35;
    this.rule();
    this.y -= 2;
  }

  rule(): void {
    this.ensure(14);
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: PAGE_W - MARGIN, y: this.y },
      thickness: 0.7,
      color: COLOR_RULE,
    });
    this.y -= 10;
  }

  keyValue(label: string, value: string | null | undefined): void {
    if (!value) return;
    const labelW = 150;
    const font = this.regular;
    const bold = this.boldFont;
    const size = 10;
    const lines = this.wrap(value, font, size, CONTENT_W - labelW - 10);
    this.ensure(lines.length * size * 1.35 + 4);
    this.page.drawText(sanitizePdfText(label), {
      x: MARGIN,
      y: this.y - size,
      size,
      font: bold,
      color: COLOR_BODY,
    });
    this.drawLines(lines, MARGIN + labelW, size, font, COLOR_BODY);
    this.y -= 2;
  }

  bullet(value: string): void {
    const size = 10;
    const font = this.regular;
    const lines = this.wrap(`- ${value}`, font, size, CONTENT_W - 14);
    this.drawLines(lines, MARGIN + 14, size, font, COLOR_BODY);
    this.y -= 2;
  }

  /** Tabela simples do documento operacional (cabeçalho + linhas divisórias). */
  table(headers: string[], widths: number[], rows: string[][]): void {
    const size = 9.5;
    const drawRow = (cells: string[], isHeader: boolean) => {
      const font = isHeader ? this.boldFont : this.regular;
      const cellLines = cells.map((cell, i) => this.wrap(cell, font, size, (widths[i] ?? 0) - 8));
      const height = Math.max(...cellLines.map((lines) => lines.length)) * size * 1.3 + 8;
      this.ensure(height);
      let x = MARGIN;
      cells.forEach((_, i) => {
        let cy = this.y;
        for (const line of cellLines[i] ?? []) {
          if (line) {
            this.page.drawText(line, {
              x: x + 4,
              y: cy - size,
              size,
              font,
              color: isHeader ? COLOR_TITLE : COLOR_BODY,
            });
          }
          cy -= size * 1.3;
        }
        x += widths[i] ?? 0;
      });
      this.y -= height;
      this.page.drawLine({
        start: { x: MARGIN, y: this.y + 2 },
        end: { x: PAGE_W - MARGIN, y: this.y + 2 },
        thickness: 0.5,
        color: COLOR_RULE,
      });
      this.y -= 4;
    };
    drawRow(headers, true);
    for (const row of rows) drawRow(row, false);
    this.y -= 2;
  }

  header(args: {
    identity: Identity;
    logo: PDFImage | null;
    kindTitle: string;
    code: string;
    statusLabel: string;
    emittedAtText: string;
  }): void {
    const { identity, logo } = args;
    const textX = logo ? MARGIN + 54 : MARGIN;
    if (logo) {
      const top = this.y;
      this.page.drawImage(logo, { x: MARGIN, y: top - 42, width: 42, height: 42 });
      this.y = top;
    }
    const startY = this.y;
    const drawRight = (line: string, size: number, font: PDFFont, yPos: number) => {
      const clean = sanitizePdfText(line);
      const w = font.widthOfTextAtSize(clean, size);
      this.page.drawText(clean, { x: PAGE_W - MARGIN - w, y: yPos, size, font, color: COLOR_MUTED });
    };
    const companyTitle = identity.legalName || identity.tradeName || identity.name || "Facil";
    this.page.drawText(sanitizePdfText(companyTitle), {
      x: textX,
      y: this.y - 14,
      size: 14,
      font: this.boldFont,
      color: COLOR_TITLE,
    });
    this.y -= 20;
    const secondary = [identity.tradeName, identity.name].filter(
      (v, i, arr) => v && v !== companyTitle && arr.indexOf(v) === i,
    )[0];
    if (secondary) {
      this.page.drawText(sanitizePdfText(secondary), {
        x: textX,
        y: this.y - 10,
        size: 10,
        font: this.regular,
        color: COLOR_BODY,
      });
      this.y -= 16;
    }
    const contact = [
      identity.cnpj ? `CNPJ ${identity.cnpj}` : "",
      identity.phone,
      identity.email,
    ]
      .filter(Boolean)
      .join("  ·  ");
    if (contact) {
      this.page.drawText(sanitizePdfText(contact), {
        x: textX,
        y: this.y - 9,
        size: 8.5,
        font: this.regular,
        color: COLOR_MUTED,
      });
      this.y -= 15;
    }
    if (identity.address) {
      const addrLines = this.wrap(identity.address, this.regular, 8.5, PAGE_W - MARGIN - textX);
      for (const line of addrLines) {
        this.page.drawText(line, { x: textX, y: this.y - 9, size: 8.5, font: this.regular, color: COLOR_MUTED });
        this.y -= 13;
      }
    }
    this.y = Math.min(this.y, startY - 42) ;
    drawRight("Gerado pelo Facil", 9, this.boldFont, PAGE_H - MARGIN - 12);
    drawRight("Gestao de Facilities", 8.5, this.regular, PAGE_H - MARGIN - 26);
    this.y -= 8;
    this.rule();
    this.text(args.kindTitle, { size: 17, bold: true, color: COLOR_TITLE, gapAfter: 2 });
    this.text(`${args.code}   |   ${args.statusLabel}   |   Emitido em ${args.emittedAtText}`, {
      size: 9.5,
      color: COLOR_MUTED,
      gapAfter: 8,
    });
  }

  footer(companyLabel: string, generatedBy: string, generatedAtText: string): void {
    const total = this.pages.length;
    this.pages.forEach((page, index) => {
      page.drawLine({
        start: { x: MARGIN, y: 44 },
        end: { x: PAGE_W - MARGIN, y: 44 },
        thickness: 0.7,
        color: COLOR_RULE,
      });
      const left = sanitizePdfText("Gerado pelo Facil - Gestao de Facilities");
      page.drawText(left, { x: MARGIN, y: 32, size: 7.5, font: this.regular, color: COLOR_MUTED });
      const right = sanitizePdfText(`Pagina ${index + 1} de ${total}`);
      const w = this.regular.widthOfTextAtSize(right, 7.5);
      page.drawText(right, { x: PAGE_W - MARGIN - w, y: 32, size: 7.5, font: this.regular, color: COLOR_MUTED });
      const detail = sanitizePdfText(
        [companyLabel, generatedBy ? `por ${generatedBy}` : "", generatedAtText].filter(Boolean).join("  ·  "),
      );
      page.drawText(detail, { x: MARGIN, y: 21, size: 7.5, font: this.regular, color: COLOR_MUTED });
    });
  }

  async save(): Promise<Uint8Array> {
    return this.doc.save({ useObjectStreams: false });
  }
}

async function loadLogoImage(doc: PDFDocument, env: AppEnv["Bindings"]): Promise<PDFImage | null> {
  const assets = (env as { ASSETS?: { fetch: (req: Request) => Promise<Response> } }).ASSETS;
  if (!assets?.fetch) return null;
  try {
    const res = await assets.fetch(new Request("http://facil.local/branding/apple-touch-icon.png"));
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0) return null;
    return await doc.embedPng(bytes);
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Formatação                                                                 */
/* -------------------------------------------------------------------------- */

function formatDateTimePdf(value: string | null | undefined, timezone: string): string {
  if (!value) return "-";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-");
    return `${d}/${m}/${y}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatQtyPdf(milli: number): string {
  const value = milli / 1000;
  const text = Number.isInteger(value) ? String(value) : value.toFixed(3).replace(/\.?0+$/, "");
  return text.replace(".", ",");
}

function priorityLabel(value: string): string {
  return PRIORITY_LABEL[value as Priority] ?? value;
}

/* -------------------------------------------------------------------------- */
/* Persistência da cópia gerada                                               */
/* -------------------------------------------------------------------------- */

interface GeneratedDocument {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

async function saveGeneratedPdf(
  user: AuthUser,
  args: {
    entityType: "ticket" | "work_order";
    entityId: string;
    filename: string;
    bytes: Uint8Array;
    kind: string;
    code: string;
    requestInfo: { ip: string | null; userAgent: string | null; companyId: string };
    db: D1Database;
  },
): Promise<GeneratedDocument> {
  const id = uuid();
  const ts = nowIso();
  await args.db.batch([
    args.db
      .prepare(
        `INSERT INTO attachments
           (id, company_id, entity_type, entity_id, filename, mime_type, size_bytes, content, storage, r2_key, uploaded_by, author_name, created_at)
         VALUES (?,?,?,?,?,?,?,?, 'd1', NULL, ?, ?, ?)`,
      )
      .bind(
        id,
        args.requestInfo.companyId,
        args.entityType,
        args.entityId,
        args.filename,
        "application/pdf",
        args.bytes.byteLength,
        args.bytes,
        user.id,
        user.name,
        ts,
      ),
    auditStatement(args.db, {
      actor: { id: user.id, name: user.name },
      module: "documents",
      action: "document.generate",
      entityType: args.entityType,
      entityId: args.entityId,
      after: { attachmentId: id, filename: args.filename, sizeBytes: args.bytes.byteLength, kind: args.kind, code: args.code },
      ...args.requestInfo,
    }),
  ]);
  return {
    id,
    filename: args.filename,
    mimeType: "application/pdf",
    sizeBytes: args.bytes.byteLength,
    url: `/api/attachments/${id}`,
  };
}

async function attachmentRows(db: D1Database, companyId: string, entityType: string, entityId: string) {
  return allRows<Record<string, unknown>>(
    db,
    `SELECT COALESCE(a.display_name, a.filename) AS filename, a.mime_type, a.size_bytes, a.created_at,
            COALESCE(u.name, a.author_name, '-') AS uploaded_by_name
       FROM attachments a LEFT JOIN users u ON u.id = a.uploaded_by AND u.company_id = a.company_id
      WHERE a.entity_type = ? AND a.entity_id = ? AND a.company_id = ? AND a.deleted_at IS NULL
      ORDER BY a.created_at ASC, a.id ASC`,
    [entityType, entityId, companyId],
  );
}

/** PDFs gerados pelo próprio documento — nunca listados como anexo de si mesmos. */
const GENERATED_PDF_PATTERN = /^(chamado|ordem)-[a-z0-9-]+\.pdf$/i;

function drawAttachments(builder: PdfBuilder, rows: Record<string, unknown>[], timezone: string): void {
  // Documento operacional: sem anexo relevante, a seção nem aparece.
  const visible = rows.filter((row) => !GENERATED_PDF_PATTERN.test(String(row.filename)));
  if (visible.length === 0) return;
  builder.section("Anexos e evidências");
  for (const row of visible) {
    builder.bullet(
      `${String(row.filename)} (${String(row.mime_type)}, ${humanSize(Number(row.size_bytes))}) - ${String(row.uploaded_by_name)} em ${formatDateTimePdf(String(row.created_at), timezone)}`,
    );
  }
}

function drawMaterials(
  builder: PdfBuilder,
  items: Awaited<ReturnType<typeof listMaterialUse>>,
  timezone: string,
): void {
  // Documento operacional: sem consumo, nenhuma seção vazia.
  if (items.length === 0) return;
  builder.section("Materiais utilizados");
  const widths = [0.42, 0.12, 0.18, 0.28].map((f) => f * CONTENT_W);
  builder.table(
    ["Material", "Qtd.", "Unidade", "Retirado de"],
    widths,
    items.map((item) => [
      item.productName,
      formatQtyPdf(item.qtyMilli),
      item.uomCode,
      item.locationName ?? "-",
    ]),
  );
  for (const item of items) {
    if (item.notes) {
      builder.bullet(`${item.productName}: ${item.notes} (${item.userName}, ${formatDateTimePdf(item.occurredAt, timezone)})`);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Documento do chamado                                                       */
/* -------------------------------------------------------------------------- */

router.post("/tickets/:id", requirePermission(PERMISSIONS.TICKETS_VIEW), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const id = c.req.param("id");
  const info = clientInfo(c);

  const ticket = await oneRow<Record<string, unknown>>(
    c.env.DB,
    `SELECT t.id, t.code, t.title, t.description, t.priority, t.status, t.resolution,
            t.resolved_at, t.cancel_reason, t.created_at, t.updated_at,
            t.requester_id, t.assignee_id, t.location_id,
            c.name AS category_name,
            l.name AS location_name, l.path AS location_path, un.name AS unit_name,
            rq.name AS requester_name, asg.name AS assignee_name, rb.name AS resolved_by_name,
            wo.code AS work_order_code, wo.title AS work_order_title, wo.status AS work_order_status
       FROM tickets t
       LEFT JOIN ticket_categories c ON c.id = t.category_id AND c.company_id = t.company_id
       LEFT JOIN locations l ON l.id = t.location_id AND l.company_id = t.company_id
       LEFT JOIN units un ON un.id = l.unit_id AND un.company_id = l.company_id
       JOIN users rq ON rq.id = t.requester_id AND rq.company_id = t.company_id
       LEFT JOIN users asg ON asg.id = t.assignee_id AND asg.company_id = t.company_id
       LEFT JOIN users rb ON rb.id = t.resolved_by AND rb.company_id = t.company_id
       LEFT JOIN work_orders wo ON wo.ticket_id = t.id AND wo.company_id = t.company_id
      WHERE t.id = ? AND t.company_id = ?`,
    [id, companyId],
  );
  if (!ticket) throw notFound("Ticket não encontrado.");

  const seesAll = user.permissions.has(PERMISSIONS.TICKETS_VIEW_ALL);
  if (
    !seesAll &&
    String(ticket.requester_id) !== user.id &&
    String(ticket.assignee_id ?? "") !== user.id
  ) {
    throw forbidden("Você só pode gerar documentos dos tickets que abriu ou que lhe foram atribuídos.");
  }
  assertLocationAllowed(user, ticket.location_id ? String(ticket.location_id) : null);

  const identity = await loadIdentity(c.env.DB, companyId);
  const ts = nowIso();
  const emittedAt = formatDateTimePdf(ts, identity.timezone);

  const comments = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT tc.body, tc.is_internal, tc.created_at, u.name AS user_name
       FROM ticket_comments tc JOIN users u ON u.id = tc.user_id AND u.company_id = (SELECT t.company_id FROM tickets t WHERE t.id = tc.ticket_id)
      WHERE tc.ticket_id = ? ORDER BY tc.created_at ASC, tc.id ASC`,
    [id],
  );
  const visibleComments = comments.filter(
    (cm) => Number(cm.is_internal) === 0 || seesAll,
  );
  const materials = await listMaterialUse(c.env.DB, companyId, "ticket", id);
  const attachments = await attachmentRows(c.env.DB, companyId, "ticket", id);

  const builder = new PdfBuilder();
  await builder.init();
  builder.header({
    identity,
    logo: await loadLogoImage(builder.doc, c.env),
    kindTitle: "REGISTRO DE CHAMADO",
    code: String(ticket.code),
    statusLabel: TICKET_STATUS_LABEL[String(ticket.status) as TicketStatus] ?? String(ticket.status),
    emittedAtText: emittedAt,
  });

  builder.section("Identificação");
  builder.keyValue("Título", String(ticket.title));
  builder.keyValue("Categoria", ticket.category_name ? String(ticket.category_name) : null);
  builder.keyValue("Prioridade", priorityLabel(String(ticket.priority)));
  builder.keyValue("Solicitante", String(ticket.requester_name));
  builder.keyValue("Responsável", ticket.assignee_name ? String(ticket.assignee_name) : null);
  builder.keyValue("Unidade", ticket.unit_name ? String(ticket.unit_name) : null);
  builder.keyValue(
    "Local",
    ticket.location_path ? String(ticket.location_path) : ticket.location_name ? String(ticket.location_name) : null,
  );
  builder.keyValue("Aberto em", formatDateTimePdf(String(ticket.created_at), identity.timezone));
  builder.keyValue("Atualizado em", formatDateTimePdf(String(ticket.updated_at), identity.timezone));
  if (ticket.resolved_at) {
    builder.keyValue("Resolvido em", formatDateTimePdf(String(ticket.resolved_at), identity.timezone));
  }

  builder.section("Descrição da solicitação");
  builder.text(ticket.description ? String(ticket.description) : "Sem descrição registrada.");

  // Atendimento só aparece com conteúdo: comentários autorizados e o
  // encaminhamento para a OS. Sem nenhum dos dois, a seção é omitida.
  if (visibleComments.length > 0 || ticket.work_order_code) {
    builder.section("Atendimento e encaminhamento");
    for (const comment of visibleComments) {
      const internal = Number(comment.is_internal) === 1;
      builder.text(
        `${String(comment.user_name)} em ${formatDateTimePdf(String(comment.created_at), identity.timezone)}${internal ? " (nota interna)" : ""}:`,
        { size: 9.5, color: COLOR_MUTED, gapAfter: 1 },
      );
      builder.text(String(comment.body), { gapAfter: 6 });
    }
    if (ticket.work_order_code) {
      builder.keyValue(
        "Ordem de serviço vinculada",
        `${String(ticket.work_order_code)} - ${String(ticket.work_order_title ?? "")}` +
          ` (${WORK_ORDER_STATUS_LABEL[String(ticket.work_order_status) as WorkOrderStatus] ?? String(ticket.work_order_status)})`,
      );
    }
  }

  drawMaterials(builder, materials, identity.timezone);
  drawAttachments(builder, attachments, identity.timezone);

  if (ticket.resolution || ticket.cancel_reason) {
    builder.section("Resolução");
    if (ticket.resolution) {
      builder.text(String(ticket.resolution));
      builder.keyValue(
        "Concluído por",
        ticket.resolved_by_name ? String(ticket.resolved_by_name) : null,
      );
    }
    if (ticket.cancel_reason) {
      builder.keyValue("Motivo do cancelamento", String(ticket.cancel_reason));
    }
  }

  builder.footer(
    identity.legalName || identity.tradeName || identity.name || "Facil",
    user.name,
    emittedAt,
  );
  const bytes = await builder.save();
  const filename = `chamado-${String(ticket.code).toLowerCase()}.pdf`;
  const saved = await saveGeneratedPdf(
    user,
    {
      entityType: "ticket",
      entityId: id,
      filename,
      bytes,
      kind: "ticket",
      code: String(ticket.code),
      requestInfo: info,
      db: c.env.DB,
    },
  );
  return c.json(saved, 201);
});

/* -------------------------------------------------------------------------- */
/* Documento da ordem de serviço                                              */
/* -------------------------------------------------------------------------- */

router.post("/workorders/:id", requirePermission(PERMISSIONS.WORKORDERS_VIEW), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const id = c.req.param("id");
  const info = clientInfo(c);

  const wo = await oneRow<Record<string, unknown>>(
    c.env.DB,
    `SELECT w.id, w.code, w.title, w.description, w.priority, w.status, w.requires_material,
            w.planned_at, w.started_at, w.finished_at, w.result, w.cancel_reason, w.notes,
            w.created_at, w.updated_at, w.location_id,
            c.name AS category_name,
            l.name AS location_name, l.path AS location_path, un.name AS unit_name,
            asg.name AS assignee_name, cb.name AS created_by_name,
            t.code AS ticket_code, t.title AS ticket_title, t.status AS ticket_status,
            rq.name AS ticket_requester_name,
            pw.code AS parent_code, pw.title AS parent_title, pw.status AS parent_status
       FROM work_orders w
       LEFT JOIN ticket_categories c ON c.id = w.category_id AND c.company_id = w.company_id
       LEFT JOIN locations l ON l.id = w.location_id AND l.company_id = w.company_id
       LEFT JOIN units un ON un.id = l.unit_id AND un.company_id = l.company_id
       LEFT JOIN users asg ON asg.id = w.assignee_id AND asg.company_id = w.company_id
       JOIN users cb ON cb.id = w.created_by AND cb.company_id = w.company_id
       LEFT JOIN tickets t ON t.id = w.ticket_id AND t.company_id = w.company_id
       LEFT JOIN users rq ON rq.id = t.requester_id AND rq.company_id = t.company_id
       LEFT JOIN work_orders pw ON pw.id = w.parent_work_order_id AND pw.company_id = w.company_id
      WHERE w.id = ? AND w.company_id = ?`,
    [id, companyId],
  );
  if (!wo) throw notFound("Ordem de serviço não encontrada.");
  assertLocationAllowed(user, wo.location_id ? String(wo.location_id) : null);

  const identity = await loadIdentity(c.env.DB, companyId);
  const ts = nowIso();
  const emittedAt = formatDateTimePdf(ts, identity.timezone);

  const children = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT code, title, status FROM work_orders WHERE parent_work_order_id = ? AND company_id = ? ORDER BY created_at ASC, id ASC`,
    [id, companyId],
  );
  const checklist = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT ci.id, ci.label, ci.notes, ci.is_done, ci.done_at, du.name AS done_by_name
       FROM work_order_checklist_items ci
       LEFT JOIN users du ON du.id = ci.done_by AND du.company_id = (SELECT w.company_id FROM work_orders w WHERE w.id = ci.work_order_id)
      WHERE ci.work_order_id = ? ORDER BY ci.sort_order ASC, ci.created_at ASC, ci.id ASC`,
    [id],
  );
  const photos = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT a.entity_id AS item_id, a.filename
       FROM attachments a
       JOIN work_order_checklist_items ci ON ci.id = a.entity_id AND a.company_id = (SELECT w.company_id FROM work_orders w WHERE w.id = ci.work_order_id)
      WHERE a.entity_type = 'work_order_checklist_item' AND ci.work_order_id = ?
      ORDER BY ci.sort_order ASC, a.created_at ASC, a.id ASC`,
    [id],
  );
  const photosByItem = new Map<string, string[]>();
  for (const photo of photos) {
    const itemId = String(photo.item_id);
    const list = photosByItem.get(itemId) ?? [];
    list.push(String(photo.filename));
    photosByItem.set(itemId, list);
  }
  const materials = await listMaterialUse(c.env.DB, companyId, "work_order", id);
  const attachments = await attachmentRows(c.env.DB, companyId, "work_order", id);

  const builder = new PdfBuilder();
  await builder.init();
  builder.header({
    identity,
    logo: await loadLogoImage(builder.doc, c.env),
    kindTitle: "ORDEM DE SERVIÇO",
    code: String(wo.code),
    statusLabel: WORK_ORDER_STATUS_LABEL[String(wo.status) as WorkOrderStatus] ?? String(wo.status),
    emittedAtText: emittedAt,
  });

  builder.section("Identificação da ordem");
  builder.keyValue("Título", String(wo.title));
  builder.keyValue("Categoria", wo.category_name ? String(wo.category_name) : null);
  builder.keyValue("Prioridade", priorityLabel(String(wo.priority)));
  builder.keyValue("Solicitante", wo.ticket_requester_name ? String(wo.ticket_requester_name) : null);
  builder.keyValue("Responsável", wo.assignee_name ? String(wo.assignee_name) : null);
  builder.keyValue("Unidade", wo.unit_name ? String(wo.unit_name) : null);
  builder.keyValue(
    "Local de execução",
    wo.location_path ? String(wo.location_path) : wo.location_name ? String(wo.location_name) : null,
  );
  if (Number(wo.requires_material ?? 0) === 1) {
    builder.keyValue("Material", "Depende de material do estoque");
  }
  // Relações de forma discreta: uma linha discreta por vínculo, sem virar
  // o destaque do documento operacional.
  const relations: string[] = [];
  if (wo.ticket_code) {
    relations.push(
      `Registro relacionado: chamado ${String(wo.ticket_code)} - ${String(wo.ticket_title ?? "")} (${TICKET_STATUS_LABEL[String(wo.ticket_status) as TicketStatus] ?? String(wo.ticket_status)})`,
    );
  }
  if (wo.parent_code) {
    relations.push(
      `OS pai: ${String(wo.parent_code)} - ${String(wo.parent_title ?? "")} (${WORK_ORDER_STATUS_LABEL[String(wo.parent_status) as WorkOrderStatus] ?? String(wo.parent_status)})`,
    );
  }
  for (const child of children) {
    relations.push(
      `OS filha: ${String(child.code)} - ${String(child.title)} (${WORK_ORDER_STATUS_LABEL[String(child.status) as WorkOrderStatus] ?? String(child.status)})`,
    );
  }
  for (const relation of relations) {
    builder.text(relation, { size: 9, color: COLOR_MUTED, gapAfter: 1 });
  }

  builder.section("Descrição e escopo do serviço");
  builder.text(wo.description ? String(wo.description) : "Sem descrição registrada.", { size: 10.5 });

  builder.section("Planejamento e execução");
  builder.text("Planejamento", { size: 10, bold: true, color: COLOR_MUTED, gapAfter: 2 });
  builder.keyValue("Criada em", formatDateTimePdf(String(wo.created_at), identity.timezone));
  builder.keyValue("Criada por", wo.created_by_name ? String(wo.created_by_name) : null);
  builder.keyValue("Planejada para", wo.planned_at ? formatDateTimePdf(String(wo.planned_at), identity.timezone) : null);
  builder.text("Execução efetiva", { size: 10, bold: true, color: COLOR_MUTED, gapAfter: 2 });
  builder.keyValue("Iniciada em", wo.started_at ? formatDateTimePdf(String(wo.started_at), identity.timezone) : null);
  builder.keyValue("Finalizada em", wo.finished_at ? formatDateTimePdf(String(wo.finished_at), identity.timezone) : null);

  // Checklist operacional: situação ATUAL de cada etapa, sem o histórico de
  // alterações. Sem etapas, a seção nem aparece.
  if (checklist.length > 0) {
    builder.section("Checklist de execução");
    for (const item of checklist) {
      const done = Number(item.is_done) === 1;
      const situation = done
        ? `Concluída${item.done_at ? ` em ${formatDateTimePdf(String(item.done_at), identity.timezone)}` : ""}${item.done_by_name ? ` por ${String(item.done_by_name)}` : ""}`
        : "Pendente";
      builder.bullet(`${String(item.label)} - ${situation}`);
      if (item.notes) builder.text(String(item.notes), { size: 9.5, color: COLOR_MUTED, gapAfter: 2 });
      const itemPhotos = photosByItem.get(String(item.id)) ?? [];
      if (itemPhotos.length > 0) {
        builder.text(`Evidências (${itemPhotos.length}): ${itemPhotos.join(", ")}`, {
          size: 9,
          color: COLOR_MUTED,
          gapAfter: 2,
        });
      }
    }
  }

  drawMaterials(builder, materials, identity.timezone);
  drawAttachments(builder, attachments, identity.timezone);

  // Resultado só quando existe: OS em andamento não se apresenta como concluída.
  if (wo.result || wo.cancel_reason || wo.notes) {
    builder.section("Resultado e observações finais");
    if (wo.result) {
      builder.text(String(wo.result));
    }
    if (wo.cancel_reason) {
      builder.keyValue("Cancelamento", String(wo.cancel_reason));
    }
    if (wo.notes) {
      builder.keyValue("Observações", String(wo.notes));
    }
  }

  // Responsáveis e aceite: espaço para assinatura manual — nenhuma
  // assinatura ou aprovação é inventada pelo documento.
  builder.section("Responsáveis e aceite");
  builder.keyValue("Responsável pela execução", wo.assignee_name ? String(wo.assignee_name) : null);
  builder.keyValue("Criada por", wo.created_by_name ? String(wo.created_by_name) : null);
  if (wo.ticket_requester_name) {
    builder.text("Aceite do solicitante: ________________________________________", { gapAfter: 10 });
  }
  builder.text("Assinatura do responsável: ________________________________________", { gapAfter: 10 });

  builder.footer(
    identity.legalName || identity.tradeName || identity.name || "Facil",
    user.name,
    emittedAt,
  );
  const bytes = await builder.save();
  const filename = `ordem-${String(wo.code).toLowerCase()}.pdf`;
  const saved = await saveGeneratedPdf(
    user,
    {
      entityType: "work_order",
      entityId: id,
      filename,
      bytes,
      kind: "work_order",
      code: String(wo.code),
      requestInfo: info,
      db: c.env.DB,
    },
  );
  return c.json(saved, 201);
});

export default router;
