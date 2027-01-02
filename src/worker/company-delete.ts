/**
 * Eliminação definitiva de uma empresa cliente (release 0.29.0, fecha o ciclo
 * LGPD `active -> suspended -> exportação -> eliminação` de
 * `docs/RETENCAO-LGPD.md`).
 *
 * Reusa as MESMAS listas da exportação (`COMPANY_TABLES` e `CHILD_TABLES` de
 * `company-export.ts`): exportação e eliminação nunca divergem. Toda contagem
 * e toda exclusão no D1 é sempre filtrada por `company_id`/filtro da filha —
 * nenhuma linha de outra empresa é alcançada.
 *
 * Ordem das exclusões: filhas sem `company_id` primeiro (preservam os filtros
 * por subconsulta enquanto os pais existem), depois `sessions` (por
 * subconsulta em `users`), depois as tabelas com `company_id` das mais
 * dependentes para as raízes (`users` antes de `roles`/`units`/`departments`;
 * `products` antes de `uoms`/`suppliers`/`product_categories`; `locations`
 * antes de `units`/`location_types`) e `companies` por último. O batch do D1
 * roda numa única transação: ou tudo é apagado, ou nada é.
 *
 * O R2 só é tocado DEPOIS do batch bem-sucedido, com as chaves coletadas
 * antes: objetos do prefixo `t/{company_id}/` e `r2_key` de anexos R2 da
 * própria empresa (chaves legadas fora do prefixo). Falha no R2 não desfaz a
 * eliminação já comitada: é contada em `r2Failed` e registrada na auditoria.
 */
import {
  CHILD_TABLES,
  COMPANY_TABLES,
  listAllR2Keys,
} from "./company-export";

/** Empresa alvo (campos de `companies` usados no preview e na auditoria). */
export interface DeletableCompany {
  id: string;
  slug: string;
  legal_name: string;
  trade_name: string;
  status: string;
  plan: string;
}

export interface CompanyDeletionCounts {
  tableCounts: Record<string, number>;
  totalRows: number;
}

export interface CompanyDeletionPreview {
  company: { id: string; slug: string; name: string; status: string; plan: string };
  tableCounts: Record<string, number>;
  totalRows: number;
  r2ObjectCount: number;
  attachmentCount: number;
  generatedAt: string;
}

export interface CompanyDeletionResult {
  deletedRows: number;
  r2Deleted: number;
  r2Failed: number;
}

/**
 * Ordem de exclusão das 16 tabelas-filhas (mesmo conjunto de `CHILD_TABLES`):
 * `inventory_counts` antes de `inventory_items` (é filha dele) e
 * `purchase_receipt_items` antes de `purchase_order_items`/
 * `purchase_quote_items`/`purchase_request_items` (referencia os três).
 */
const CHILD_DELETE_ORDER = [
  "asset_movements",
  "consumption_items",
  "department_managers",
  "inventory_counts",
  "inventory_items",
  "notifications",
  "purchase_receipt_items",
  "purchase_order_items",
  "purchase_quote_items",
  "purchase_request_items",
  "role_permissions",
  "support_messages",
  "ticket_comments",
  "user_location_scopes",
  "work_order_checklist_items",
  "work_order_events",
] as const;

/**
 * Ordem de exclusão das 45 tabelas com `company_id` (mesmo conjunto de
 * `COMPANY_TABLES`), das folhas lógicas para as raízes — respeita todas as
 * FKs do schema (0037/0038/0044) com `foreign_keys` ativo:
 *  - `asset_spec_values` antes de `assets` e `asset_spec_fields`; `asset_spec_fields`
 *    antes de `asset_categories`;
 *  - `attachments`/`audit_log`/`notifications`/etc. antes de `users`;
 *  - `assets` antes de `asset_categories`/`locations`/`departments`/`suppliers`;
 *  - compras: `purchase_receipts` -> `purchase_awards` -> `purchase_orders` ->
 *    `purchase_quotes` -> `purchase_requests` (pedidos/recebimentos apontam
 *    para `purchase_requests`; receipt aponta para order);
 *  - `movements`/`stock`/`consumption_records`/`inventories` antes de
 *    `products`/`locations`/`users`;
 *  - `work_orders` antes de `tickets`; `ticket_intake_events` antes de `tickets`;
 *  - `settings` antes de `users`; `users` antes de `roles`/`departments`;
 *  - `products` antes de `product_categories`/`suppliers`/`uoms`;
 *  - `locations` antes de `units`/`location_types`; `companies` por último.
 */
const COMPANY_DELETE_ORDER = [
  "audit_log",
  "email_outbox",
  "integration_outbox",
  "attachments",
  "counters",
  "consents",
  "data_subject_requests",
  "data_processing_operations",
  "data_protection_officers",
  "legal_bases",
  "data_subjects",
  "security_incidents",
  "security_measures",
  "support_requests",
  "support_articles",
  "asset_spec_values",
  "assets",
  "asset_spec_fields",
  "asset_categories",
  "purchase_receipts",
  "purchase_awards",
  "purchase_orders",
  "purchase_quotes",
  "purchase_requests",
  "consumption_records",
  "inventories",
  "movements",
  "stock",
  "work_orders",
  "ticket_intake_events",
  "tickets",
  "ticket_categories",
  "settings",
  "users",
  "roles",
  "departments",
  "products",
  "product_categories",
  "suppliers",
  "locations",
  "location_types",
  "units",
  "uoms",
  "payment_methods",
  "cost_centers",
] as const;

/**
 * Guarda de manutenção: as ordens de exclusão têm de cobrir exatamente as
 * listas da exportação e todo filtro de filha tem de ter um único bind (`?`).
 * Roda uma vez na carga do módulo — tabela nova sem ordem definida falha
 * cedo (testes e deploy) em vez de deixar linha órfã.
 */
function assertDeletionPlan(): void {
  const childByTable = new Map(CHILD_TABLES.map((child) => [child.table, child.filter]));
  if (CHILD_DELETE_ORDER.length !== CHILD_TABLES.length) {
    throw new Error("Ordem de exclusão das tabelas-filhas divergente de CHILD_TABLES.");
  }
  for (const table of CHILD_DELETE_ORDER) {
    const filter = childByTable.get(table);
    if (!filter) throw new Error(`Tabela-filha sem filtro definido: ${table}.`);
    const binds = (filter.match(/\?/g) ?? []).length;
    if (binds !== 1) {
      throw new Error(`Filtro da tabela-filha ${table} deve ter exatamente 1 parâmetro (tem ${binds}).`);
    }
  }
  if (COMPANY_DELETE_ORDER.length !== COMPANY_TABLES.length) {
    throw new Error("Ordem de exclusão das tabelas de tenant divergente de COMPANY_TABLES.");
  }
  const expected = new Set<string>(COMPANY_TABLES);
  for (const table of COMPANY_DELETE_ORDER) {
    if (!expected.delete(table)) {
      throw new Error(`Ordem de exclusão traz tabela desconhecida/duplicada: ${table}.`);
    }
  }
  if (expected.size > 0) {
    throw new Error(`Tabelas sem ordem de exclusão: ${[...expected].join(", ")}.`);
  }
}

assertDeletionPlan();

/**
 * Conta linhas da empresa em todas as COMPANY_TABLES + CHILD_TABLES +
 * `sessions` (via `users`). Um único batch de SELECT COUNT — leitura pura.
 */
export async function computeDeletionCounts(
  db: D1Database,
  companyId: string,
): Promise<CompanyDeletionCounts> {
  const labels: string[] = [];
  const statements: D1PreparedStatement[] = [];
  for (const table of COMPANY_TABLES) {
    labels.push(table);
    statements.push(
      db.prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE company_id = ?`).bind(companyId),
    );
  }
  for (const child of CHILD_TABLES) {
    labels.push(child.table);
    statements.push(
      db
        .prepare(`SELECT COUNT(*) AS total FROM ${child.table} WHERE ${child.filter}`)
        .bind(companyId),
    );
  }
  labels.push("sessions");
  statements.push(
    db
      .prepare(
        `SELECT COUNT(*) AS total FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)`,
      )
      .bind(companyId),
  );

  const results = await db.batch<{ total: number }>(statements);
  const tableCounts: Record<string, number> = {};
  let totalRows = 0;
  for (let index = 0; index < labels.length; index += 1) {
    const label = labels[index];
    if (!label) continue;
    const count = results[index]?.results?.[0]?.total ?? 0;
    tableCounts[label] = count;
    totalRows += count;
  }
  return { tableCounts, totalRows };
}

/**
 * Chaves do R2 pertencentes à empresa, sem duplicar: objetos do prefixo
 * `t/{company_id}/` (branding, anexos, suporte...) + `r2_key` de anexos R2 da
 * empresa (inclui chaves legadas fora do prefixo). Somente leitura.
 */
export async function collectCompanyR2Keys(
  db: D1Database,
  bucket: R2Bucket | null,
  companyId: string,
): Promise<string[]> {
  const keys = new Set<string>();
  const rows = await db
    .prepare(
      `SELECT DISTINCT r2_key FROM attachments
        WHERE company_id = ? AND storage = 'r2' AND r2_key IS NOT NULL`,
    )
    .bind(companyId)
    .all<{ r2_key: string }>();
  for (const row of rows.results ?? []) {
    if (row.r2_key) keys.add(row.r2_key);
  }
  if (bucket) {
    for (const key of await listAllR2Keys(bucket, `t/${companyId}/`)) keys.add(key);
  }
  return [...keys];
}

/** Prévia de impacto da eliminação (somente-leitura, não baixa binários). */
export async function previewCompanyDeletion(
  db: D1Database,
  bucket: R2Bucket | null,
  company: DeletableCompany,
  generatedAt: string,
): Promise<CompanyDeletionPreview> {
  const counts = await computeDeletionCounts(db, company.id);
  const r2Keys = await collectCompanyR2Keys(db, bucket, company.id);
  return {
    company: {
      id: company.id,
      slug: company.slug,
      name: company.trade_name,
      status: company.status,
      plan: company.plan,
    },
    tableCounts: counts.tableCounts,
    totalRows: counts.totalRows,
    r2ObjectCount: r2Keys.length,
    attachmentCount: counts.tableCounts.attachments ?? 0,
    generatedAt,
  };
}

/**
 * Apaga no D1, num único batch atômico: filhas -> sessions -> tabelas com
 * `company_id` (ordem segura de FKs) -> `companies`. Lança erro (rollback
 * total) se qualquer passo falhar.
 */
export async function deleteCompanyRows(db: D1Database, companyId: string): Promise<void> {
  const childFilter = new Map(CHILD_TABLES.map((child) => [child.table, child.filter]));
  const statements: D1PreparedStatement[] = [];

  for (const table of CHILD_DELETE_ORDER) {
    const filter = childFilter.get(table);
    if (!filter) throw new Error(`Tabela-filha sem filtro definido: ${table}.`);
    statements.push(db.prepare(`DELETE FROM ${table} WHERE ${filter}`).bind(companyId));
  }

  statements.push(
    db
      .prepare(
        `DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)`,
      )
      .bind(companyId),
  );

  for (const table of COMPANY_DELETE_ORDER) {
    statements.push(db.prepare(`DELETE FROM ${table} WHERE company_id = ?`).bind(companyId));
  }

  statements.push(db.prepare(`DELETE FROM companies WHERE id = ?`).bind(companyId));

  await db.batch(statements);
}

/**
 * Apaga as chaves coletadas no R2 em lotes de 1000. Se um lote falhar, cai
 * para exclusão chave a chave para contar quantas saíram e quantas falharam.
 * Nunca lança: a eliminação no D1 já foi comitada.
 */
export async function deleteR2Keys(
  bucket: R2Bucket | null,
  keys: string[],
): Promise<{ deleted: number; failed: number }> {
  if (keys.length === 0) return { deleted: 0, failed: 0 };
  if (!bucket) return { deleted: 0, failed: keys.length };

  let deleted = 0;
  let failed = 0;
  const CHUNK = 1000;
  for (let start = 0; start < keys.length; start += CHUNK) {
    const chunk = keys.slice(start, start + CHUNK);
    try {
      await bucket.delete(chunk);
      deleted += chunk.length;
    } catch {
      for (const key of chunk) {
        try {
          await bucket.delete(key);
          deleted += 1;
        } catch {
          failed += 1;
        }
      }
    }
  }
  return { deleted, failed };
}
