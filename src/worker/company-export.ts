/**
 * Exportação completa de uma empresa (Fase F6, release 0.28.0).
 *
 * Rotina de plataforma para o ciclo de desligamento (LGPD art. 18, portabilidade
 * e eliminação): monta um ZIP com TODOS os dados da empresa em `company_id`,
 * tabelas-filhas vinculadas pelos pais, anexos (D1 e R2) e demais objetos do
 * tenant no R2 (`t/{company_id}/`). Não altera nem apaga nada.
 *
 * Exclusões deliberadas (documentadas em `docs/RETENCAO-LGPD.md`):
 *  - `sessions` (credenciais efêmeras) e os hashes de senha de `users`;
 *  - valores de configurações marcadas como `secret` no catálogo;
 *  - tabelas globais (`permissions`, `companies`, `d1_migrations`).
 */
import { SETTINGS_CATALOG } from "./routes/settings";
import { buildZip, type ZipEntry } from "./zip";

/**
 * Tabelas com `company_id` (ordem alfabética; fonte: schema 0037/0038).
 * Exportadas para a eliminação (`company-delete.ts`) usar exatamente a mesma
 * lista: exportação e eliminação nunca podem divergir.
 */
export const COMPANY_TABLES = [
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

/**
 * Tabelas-filhas sem `company_id`: pertencem à empresa pelo pai. `filter` é o
 * predicado SQL com um único parâmetro (o `company_id`), sempre via subconsulta
 * escopada — nunca JOIN solto que possa cruzar empresas.
 */
export const CHILD_TABLES: ReadonlyArray<{ table: string; filter: string }> = [
  { table: "asset_movements", filter: "asset_id IN (SELECT id FROM assets WHERE company_id = ?)" },
  {
    table: "consumption_items",
    filter: "consumption_id IN (SELECT id FROM consumption_records WHERE company_id = ?)",
  },
  {
    table: "department_managers",
    filter: "department_id IN (SELECT id FROM departments WHERE company_id = ?)",
  },
  {
    table: "inventory_counts",
    filter:
      "inventory_item_id IN (SELECT id FROM inventory_items WHERE inventory_id IN (SELECT id FROM inventories WHERE company_id = ?))",
  },
  { table: "inventory_items", filter: "inventory_id IN (SELECT id FROM inventories WHERE company_id = ?)" },
  { table: "notifications", filter: "user_id IN (SELECT id FROM users WHERE company_id = ?)" },
  { table: "purchase_order_items", filter: "order_id IN (SELECT id FROM purchase_orders WHERE company_id = ?)" },
  { table: "purchase_quote_items", filter: "quote_id IN (SELECT id FROM purchase_quotes WHERE company_id = ?)" },
  {
    table: "purchase_receipt_items",
    filter: "receipt_id IN (SELECT id FROM purchase_receipts WHERE company_id = ?)",
  },
  {
    table: "purchase_request_items",
    filter: "request_id IN (SELECT id FROM purchase_requests WHERE company_id = ?)",
  },
  { table: "role_permissions", filter: "role_id IN (SELECT id FROM roles WHERE company_id = ?)" },
  { table: "support_messages", filter: "request_id IN (SELECT id FROM support_requests WHERE company_id = ?)" },
  { table: "ticket_comments", filter: "ticket_id IN (SELECT id FROM tickets WHERE company_id = ?)" },
  { table: "user_location_scopes", filter: "user_id IN (SELECT id FROM users WHERE company_id = ?)" },
  {
    table: "work_order_checklist_items",
    filter: "work_order_id IN (SELECT id FROM work_orders WHERE company_id = ?)",
  },
  { table: "work_order_events", filter: "work_order_id IN (SELECT id FROM work_orders WHERE company_id = ?)" },
];

const SECRET_SETTING_KEYS = new Set(
  SETTINGS_CATALOG.filter((item) => item.secret).map((item) => item.key),
);

const USER_CREDENTIAL_FIELDS = ["password_hash", "password_salt", "password_iterations"] as const;
const ATTACHMENT_CONTENT_FIELD = "content";
const PAGE_SIZE = 500;

export interface ExportCompanyInfo {
  id: string;
  slug: string;
  tradeName: string;
  status: string;
  plan: string;
}

export interface CompanyExportResult {
  fileName: string;
  bytes: Uint8Array;
  tableCounts: Record<string, number>;
  attachmentFiles: number;
  r2Objects: number;
}

function safeFileName(value: string, fallback: string): string {
  const cleaned = value.replace(/[\u0000-\u001f/\\:*?"<>|]+/g, "_").trim();
  return (cleaned || fallback).slice(0, 120);
}

/** Lê todas as linhas de uma tabela paginando por `rowid`. */
async function readTableRows(
  db: D1Database,
  table: string,
  where: string,
  params: unknown[],
): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const result = await db
      .prepare(`SELECT * FROM ${table} WHERE ${where} ORDER BY rowid LIMIT ? OFFSET ?`)
      .bind(...params, PAGE_SIZE, offset)
      .all<Record<string, unknown>>();
    const rows = result.results ?? [];
    out.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return out;
}

function sanitizeRows(table: string, rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map((row) => {
    const copy: Record<string, unknown> = { ...row };
    if (table === "attachments") delete copy[ATTACHMENT_CONTENT_FIELD];
    if (table === "users") for (const field of USER_CREDENTIAL_FIELDS) delete copy[field];
    if (table === "settings" && SECRET_SETTING_KEYS.has(String(copy.key))) {
      copy.value = "";
      copy.redacted = true;
    }
    return copy;
  });
}

function jsonBytes(value: unknown): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(value, null, 2)}\n`);
}

/** Lista todas as chaves do prefixo no bucket (paginado), sem baixar conteúdo. */
export async function listAllR2Keys(bucket: R2Bucket, prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await bucket.list(cursor ? { prefix, cursor } : { prefix });
    for (const object of page.objects) keys.push(object.key);
    if (!page.truncated) break;
    cursor = page.cursor;
  }
  return keys;
}

export async function exportCompanyArchive(
  db: D1Database,
  bucket: R2Bucket | null,
  company: ExportCompanyInfo,
  generatedAt: string,
): Promise<CompanyExportResult> {
  const entries: ZipEntry[] = [];
  const tableCounts: Record<string, number> = {};

  for (const table of COMPANY_TABLES) {
    const rows = await readTableRows(db, table, "company_id = ?", [company.id]);
    tableCounts[table] = rows.length;
    entries.push({ name: `data/${table}.json`, bytes: jsonBytes(sanitizeRows(table, rows)) });
  }
  for (const child of CHILD_TABLES) {
    const rows = await readTableRows(db, child.table, child.filter, [company.id]);
    tableCounts[child.table] = rows.length;
    entries.push({ name: `data/${child.table}.json`, bytes: jsonBytes(rows) });
  }

  // Anexos: metadados já foram no data/attachments.json; aqui vão os binários.
  const attachmentRows = await db
    .prepare(
      `SELECT id, filename, display_name, storage, r2_key
         FROM attachments WHERE company_id = ? ORDER BY created_at, id`,
    )
    .bind(company.id)
    .all<{
      id: string;
      filename: string;
      display_name: string | null;
      storage: string;
      r2_key: string | null;
    }>();

  const includedR2Keys = new Set<string>();
  let attachmentFiles = 0;
  for (const row of attachmentRows.results ?? []) {
    let bytes: Uint8Array | null = null;
    if (row.storage === "r2" && row.r2_key) {
      includedR2Keys.add(row.r2_key);
      const object = bucket ? await bucket.get(row.r2_key) : null;
      if (object) bytes = new Uint8Array(await object.arrayBuffer());
    } else {
      const contentRow = await db
        .prepare(
          `SELECT content FROM attachments WHERE id = ? AND company_id = ?`,
        )
        .bind(row.id, company.id)
        .first<{ content: ArrayBuffer | Uint8Array | number[] | null }>();
      const content = contentRow?.content;
      if (content instanceof ArrayBuffer) bytes = new Uint8Array(content);
      else if (content instanceof Uint8Array) bytes = content;
      else if (Array.isArray(content)) bytes = new Uint8Array(content);
    }
    if (!bytes) continue;
    const name = `attachments/${row.id}-${safeFileName(row.display_name || row.filename, "arquivo")}`;
    entries.push({ name, bytes });
    attachmentFiles += 1;
  }

  // Demais objetos do tenant no R2 (branding, suporte): prefixo `t/{company_id}/`.
  let r2Objects = 0;
  if (bucket) {
    for (const key of await listAllR2Keys(bucket, `t/${company.id}/`)) {
      if (includedR2Keys.has(key)) continue;
      const object = await bucket.get(key);
      if (!object) continue;
      entries.push({ name: `r2/${key}`, bytes: new Uint8Array(await object.arrayBuffer()) });
      r2Objects += 1;
    }
  }

  const manifest = {
    product: "Facil",
    generatedAt,
    company: {
      id: company.id,
      slug: company.slug,
      tradeName: company.tradeName,
      status: company.status,
      plan: company.plan,
    },
    tableCounts,
    attachmentFiles,
    r2Objects,
    excluded: {
      tables: ["sessions", "permissions", "companies", "d1_migrations"],
      fields: [
        "attachments.content (binário vai em attachments/<id>-<nome>)",
        "users.password_hash, users.password_salt, users.password_iterations",
        "settings.value das chaves secretas (marcadas com redacted: true)",
      ],
    },
  };
  entries.unshift({ name: "manifest.json", bytes: jsonBytes(manifest) });
  const bytes = buildZip(entries);

  const slug = safeFileName(company.slug, "empresa");
  const stamp = generatedAt.slice(0, 10);
  return {
    fileName: `facil-export-${slug}-${stamp}.zip`,
    bytes,
    tableCounts,
    attachmentFiles,
    r2Objects,
  };
}
