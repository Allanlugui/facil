import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import {
  countRows,
  createProduct,
  createStructure,
  queryAll,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * 29: Fundação SaaS multi-tenant (migration 0035).
 *
 * Prova que a migração sobe do zero, cria a empresa padrão CorpServices,
 * preenche `company_id` em todas as tabelas de dados por empresa, mantém a
 * classificação (global/derivadas sem coluna), preserva as leituras/escritas
 * legadas de `settings` e mantém os triggers de estoque funcionando.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";

/** Tabelas de dados por empresa que recebem `company_id` (migration 0035). */
const COMPANY_TABLES = [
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

/** Derivadas via FK (escopo pelo pai) e catálogo global: NÃO recebem coluna. */
const NO_COMPANY_COLUMN_TABLES = [
  "asset_movements",
  "consumption_items",
  "department_managers",
  "inventory_counts",
  "inventory_items",
  "notifications",
  "purchase_order_items",
  "purchase_quote_items",
  "purchase_receipt_items",
  "purchase_request_items",
  "role_permissions",
  "sessions",
  "support_messages",
  "ticket_comments",
  "user_location_scopes",
  "work_order_checklist_items",
  "work_order_events",
  "permissions",
] as const;

/** Tabelas com dados de referência criados pelas migrations 0002..0034. */
const SEEDED_TABLES = [
  "roles",
  "settings",
  "uoms",
  "location_types",
  "ticket_categories",
  "product_categories",
  "asset_categories",
  "legal_bases",
  "payment_methods",
] as const;

async function tableColumns(table: string): Promise<Array<{ name: string; pk: number }>> {
  return queryAll<{ name: string; pk: number }>(
    `SELECT name, pk FROM pragma_table_info(?) ORDER BY cid`,
    [table],
  );
}

describe("29: fundação SaaS multi-tenant (migration 0035)", () => {
  /* ------------------------------------------------------------------------ */
  /* Estado recém-migrado (empresa padrão + backfill)                         */
  /* ------------------------------------------------------------------------ */

  it("cria a empresa padrão CorpServices e faz backfill de company_id nas tabelas alteradas", async () => {
    const companies = await queryAll<{
      id: string;
      slug: string;
      legal_name: string;
      trade_name: string;
      status: string;
    }>(
      // 0037 somou a empresa pseudo-tenant `cmp_platform` (D-84): 1 empresa
      // cliente + 1 empresa da plataforma. A tenant e o alvo deste caso.
      "SELECT id, slug, legal_name, trade_name, status FROM companies WHERE id = ?",
      [DEFAULT_COMPANY_ID],
    );
    expect(companies).toHaveLength(1);
    expect(companies[0]).toMatchObject({
      id: DEFAULT_COMPANY_ID,
      slug: "corpservices",
      legal_name: "Minha Empresa",
      trade_name: "Minha Empresa",
      status: "active",
    });
    const platform = await queryOne<{ id: string; slug: string; status: string }>(
      "SELECT id, slug, status FROM companies WHERE id = 'cmp_platform'",
    );
    expect(platform).toEqual({ id: "cmp_platform", slug: "platform", status: "active" });

    for (const table of COMPANY_TABLES) {
      const columns = await tableColumns(table);
      expect(
        columns.some((column) => column.name === "company_id"),
        `${table} deve ter company_id`,
      ).toBe(true);
      // 0037 cria a empresa pseudo-tenant `cmp_platform` com perfil e settings
      // proprios (D-84). Ela nao e empresa cliente; fora dela, so a padrao.
      const outside = await countRows(
        `SELECT COUNT(*) AS total FROM "${table}"
          WHERE company_id IS NULL OR (company_id <> ? AND company_id <> 'cmp_platform')`,
        [DEFAULT_COMPANY_ID],
      );
      expect(outside, `${table} tem linha fora da empresa padrão`).toBe(0);
    }

    for (const table of NO_COMPANY_COLUMN_TABLES) {
      const columns = await tableColumns(table);
      expect(
        columns.some((column) => column.name === "company_id"),
        `${table} não deve ter company_id`,
      ).toBe(false);
    }

    for (const table of SEEDED_TABLES) {
      const total = await countRows(`SELECT COUNT(*) AS total FROM "${table}"`);
      expect(total, `${table} sem dados de referência após migrar`).toBeGreaterThan(0);
    }

    const companyName = await queryOne<{ company_id: string; value: string }>(
      "SELECT company_id, value FROM settings WHERE key = 'company.name'",
    );
    expect(companyName).toEqual({ company_id: DEFAULT_COMPANY_ID, value: "Minha Empresa" });

    // Índice por empresa em cada tabela alterada (settings usa a PK composta).
    const indexes = await queryAll<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%_company_id'",
    );
    expect(indexes).toHaveLength(COMPANY_TABLES.length);

    // settings: PK composta (company_id, key); counters (0036): PK (company_id, name).
    const settingsPk = (await tableColumns("settings"))
      .filter((column) => column.pk > 0)
      .sort((a, b) => a.pk - b.pk)
      .map((column) => column.name);
    expect(settingsPk).toEqual(["company_id", "key"]);

    const countersPk = (await tableColumns("counters"))
      .filter((column) => column.pk > 0)
      .sort((a, b) => a.pk - b.pk)
      .map((column) => column.name);
    expect(countersPk).toEqual(["company_id", "name"]);

    // Triggers de estoque recriados apontando para a tabela `settings` atual.
    const triggers = await queryAll<{ name: string; sql: string }>(
      `SELECT name, sql FROM sqlite_master
        WHERE type = 'trigger'
          AND name IN ('trg_stock_no_negative_insert', 'trg_stock_no_negative_update')`,
    );
    expect(triggers).toHaveLength(2);
    for (const trigger of triggers) {
      expect(trigger.sql).toContain("FROM settings");
      expect(trigger.sql).not.toContain("settings_new");
    }
  });

  /* ------------------------------------------------------------------------ */
  /* Compatibilidade das rotas legadas de settings/estoque                    */
  /* ------------------------------------------------------------------------ */

  describe("compatibilidade legada após a migration 0035", () => {
    let admin: Actor;

    beforeEach(async () => {
      await resetDatabase();
      admin = await setupAdmin();
    });

    it("setup e PATCH de settings continuam gravando e lendo pela empresa padrão", async () => {
      const setupRow = await queryOne<{ company_id: string; value: string }>(
        "SELECT company_id, value FROM settings WHERE key = 'company.name'",
      );
      expect(setupRow).toEqual({ company_id: DEFAULT_COMPANY_ID, value: "Empresa Teste" });

      const patched = await admin.api.patch("/api/settings", {
        values: { "stock.low_stock_scope": "global" },
      });
      expect(patched.status).toBe(200);

      const list = await admin.api.get<{ items: Array<{ key: string; value: string }> }>(
        "/api/settings",
      );
      expect(list.status).toBe(200);
      // 0.31.3: GET devolve o catálogo completo projetado (26 chaves —
      // `company.name` saiu do catálogo editável), com defaults para as que
      // ainda não têm linha no banco (sem gravar nada).
      expect(list.body.items.length).toBe(26);

      const lowScope = await queryOne<{ company_id: string; value: string }>(
        "SELECT company_id, value FROM settings WHERE key = 'stock.low_stock_scope'",
      );
      expect(lowScope).toEqual({ company_id: DEFAULT_COMPANY_ID, value: "global" });
    });

    it("INSERT legado sem company_id cai na empresa padrão e a PK composta isola chaves por empresa", async () => {
      const ts = "2026-01-01T00:00:00.000Z";
      await env.DB.prepare(
        `INSERT INTO settings (key, value, description, updated_at)
         VALUES ('teste.legado', 'sim', 'teste', ?)`,
      )
        .bind(ts)
        .run();

      const legado = await queryOne<{ company_id: string }>(
        "SELECT company_id FROM settings WHERE key = 'teste.legado'",
      );
      expect(legado?.company_id).toBe(DEFAULT_COMPANY_ID);

      await env.DB.prepare(
        `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
         VALUES ('cmp_teste_b', 'teste-b', 'Empresa B', 'Empresa B', 'trial', 'standard', ?, ?)`,
      )
        .bind(ts, ts)
        .run();
      await env.DB.prepare(
        `INSERT INTO settings (company_id, key, value, description, updated_at)
         VALUES ('cmp_teste_b', 'teste.legado', 'sim-b', 'teste', ?)`,
      )
        .bind(ts)
        .run();
      expect(
        await countRows("SELECT COUNT(*) AS total FROM settings WHERE key = 'teste.legado'"),
      ).toBe(2);

      await expect(
        env.DB.prepare(
          `INSERT INTO settings (company_id, key, value, description, updated_at)
           VALUES (?, 'teste.legado', 'duplicado', 'teste', ?)`,
        )
          .bind(DEFAULT_COMPANY_ID, ts)
          .run(),
      ).rejects.toThrow();

      await env.DB.prepare("DELETE FROM settings WHERE key = 'teste.legado'").run();
      await env.DB.prepare("DELETE FROM companies WHERE id = 'cmp_teste_b'").run();
    });

    it("triggers de estoque recriados continuam respeitando stock.allow_negative", async () => {
      const structure = await createStructure(admin);
      const productId = await createProduct(admin, { name: "Produto Trigger SaaS" });
      const ts = "2026-01-01T00:00:00.000Z";
      // 0036: o trigger le `settings` da empresa da linha (`NEW.company_id`);
      // sem company_id o COALESCE cai em 'false' e bloquearia sempre.
      const insertNegative = () =>
        env.DB.prepare(
          "INSERT INTO stock (company_id, product_id, location_id, qty_milli, updated_at) VALUES (?, ?, ?, -1, ?)",
        )
          .bind(DEFAULT_COMPANY_ID, productId, structure.warehouseId, ts)
          .run();

      await expect(insertNegative()).rejects.toThrow(/INSUFFICIENT_STOCK/);

      const enabled = await admin.api.patch("/api/settings", {
        values: { "stock.allow_negative": "true" },
      });
      expect(enabled.status).toBe(200);
      await insertNegative();

      const row = await queryOne<{ qty_milli: number; company_id: string | null }>(
        "SELECT qty_milli, company_id FROM stock WHERE product_id = ? AND location_id = ?",
        [productId, structure.warehouseId],
      );
      expect(row?.qty_milli).toBe(-1);
    });
  });
});
