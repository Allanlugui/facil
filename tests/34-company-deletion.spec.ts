import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/worker/util";
import {
  Api,
  assert,
  login,
  queryAll,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * 34: Eliminacao definitiva de empresa cliente (release 0.29.0, fecha o ciclo
 * LGPD active -> suspended -> exportacao -> eliminacao de PLANO-SAAS 8.2/8.4).
 *
 * Cobre:
 *  - seguranca das duas rotas novas (anonimo 401; admin de tenant 403);
 *  - `cmp_platform` e empresa inexistente recusadas;
 *  - empresa ATIVA nao e eliminada (409) e dados ficam intactos;
 *  - confirmacao invalida (slug/frase) 400 e contagem divergente 409 sem
 *    apagar nada (inclusive corrida entre previa e DELETE);
 *  - fluxo feliz com FKs reais: empresa provisionada com chamado, OS,
 *    comentario, produto, movimento de estoque, anexo D1, anexo R2 legado,
 *    branding R2 e DPO -> suspender -> previa confere com o banco -> DELETE
 *    apaga TODAS as tabelas do tenant, sessoes, objetos R2 do prefixo e a
 *    chave legada, preserva a empresa A, audita `company.delete` na empresa
 *    de plataforma e permite re-provisionar o mesmo slug sem orfaos.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const PLATFORM_COMPANY_ID = "cmp_platform";
const PLATFORM_EMAIL = "plataforma@facil.test";
const PLATFORM_PASSWORD = "PlataformaAdmin#2026";
const PLATFORM_USER_ID = "user_platform_test";
const BASE_TS = "2026-01-01T00:00:00.000Z";

/** Tabelas com company_id (45) — schema 0037/0038/0044 (mesma lista da exportacao). */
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

/** Filhas sem company_id (16), com o filtro escopado ao pai. */
const CHILD_FILTERS: Record<string, string> = {
  asset_movements: "asset_id IN (SELECT id FROM assets WHERE company_id = ?)",
  consumption_items: "consumption_id IN (SELECT id FROM consumption_records WHERE company_id = ?)",
  department_managers: "department_id IN (SELECT id FROM departments WHERE company_id = ?)",
  inventory_counts:
    "inventory_item_id IN (SELECT id FROM inventory_items WHERE inventory_id IN (SELECT id FROM inventories WHERE company_id = ?))",
  inventory_items: "inventory_id IN (SELECT id FROM inventories WHERE company_id = ?)",
  notifications: "user_id IN (SELECT id FROM users WHERE company_id = ?)",
  purchase_order_items: "order_id IN (SELECT id FROM purchase_orders WHERE company_id = ?)",
  purchase_quote_items: "quote_id IN (SELECT id FROM purchase_quotes WHERE company_id = ?)",
  purchase_receipt_items: "receipt_id IN (SELECT id FROM purchase_receipts WHERE company_id = ?)",
  purchase_request_items: "request_id IN (SELECT id FROM purchase_requests WHERE company_id = ?)",
  role_permissions: "role_id IN (SELECT id FROM roles WHERE company_id = ?)",
  support_messages: "request_id IN (SELECT id FROM support_requests WHERE company_id = ?)",
  ticket_comments: "ticket_id IN (SELECT id FROM tickets WHERE company_id = ?)",
  user_location_scopes: "user_id IN (SELECT id FROM users WHERE company_id = ?)",
  work_order_checklist_items: "work_order_id IN (SELECT id FROM work_orders WHERE company_id = ?)",
  work_order_events: "work_order_id IN (SELECT id FROM work_orders WHERE company_id = ?)",
};

const CHILD_TABLES = Object.keys(CHILD_FILTERS);

/** Ordem de limpeza do teste (independente do modulo de producao). */
const CLEAN_CHILD_ORDER = [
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
];

const CLEAN_COMPANY_ORDER = [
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
];

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

let slugCounter = 0;

function uniqueSlug(prefix: string): string {
  slugCounter += 1;
  return `del-${prefix}-${Date.now().toString(36)}-${slugCounter}`;
}

async function listPrefixKeys(prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await env.ATTACHMENTS.list(cursor ? { prefix, cursor } : { prefix });
    for (const object of page.objects) keys.push(object.key);
    if (!page.truncated) break;
    cursor = page.cursor;
  }
  return keys;
}

async function wipeBucket(): Promise<void> {
  for (const key of await listPrefixKeys("")) {
    await env.ATTACHMENTS.delete(key).catch(() => undefined);
  }
}

/** Remove tudo de uma empresa extra (usado antes/depois de cada caso). */
async function forceCleanupCompany(companyId: string): Promise<void> {
  try {
    const rows = await queryAll<{ r2_key: string }>(
      "SELECT r2_key FROM attachments WHERE company_id = ? AND r2_key IS NOT NULL",
      [companyId],
    );
    for (const row of rows) await env.ATTACHMENTS.delete(row.r2_key).catch(() => undefined);
    for (const key of await listPrefixKeys(`t/${companyId}/`)) {
      await env.ATTACHMENTS.delete(key).catch(() => undefined);
    }
    for (const table of CLEAN_CHILD_ORDER) {
      try {
        await env.DB.prepare(`DELETE FROM ${table} WHERE ${CHILD_FILTERS[table]}`).bind(companyId).run();
      } catch {
        // segue: a proxima tabela pode liberar a FK
      }
    }
    try {
      await env.DB.prepare(
        "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
      )
        .bind(companyId)
        .run();
    } catch {
      // idem
    }
    for (const table of CLEAN_COMPANY_ORDER) {
      try {
        await env.DB.prepare(`DELETE FROM ${table} WHERE company_id = ?`).bind(companyId).run();
      } catch {
        // idem
      }
    }
    await env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(companyId).run();
  } catch {
    // limpeza nunca derruba a suite
  }
}

async function cleanupExtraCompanies(): Promise<void> {
  const rows = await queryAll<{ id: string }>(
    "SELECT id FROM companies WHERE id NOT IN (?, ?)",
    [DEFAULT_COMPANY_ID, PLATFORM_COMPANY_ID],
  );
  for (const { id } of rows) await forceCleanupCompany(id);
}

/** Cria a conta de plataforma fora de banda, como o script oficial. */
async function seedPlatformAdmin(): Promise<Actor> {
  const hashed = await hashPassword(PLATFORM_PASSWORD);
  const ts = "2026-12-27T00:00:00.000Z";
  await env.DB.prepare(
    `INSERT INTO users
       (id, company_id, name, email, password_hash, password_salt, password_iterations,
        role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
     VALUES (?, ?, 'Administrador da Plataforma', ?, ?, ?, ?, 'role_platform_owner', 1, 0, 1, ?, ?)`,
  )
    .bind(
      PLATFORM_USER_ID,
      PLATFORM_COMPANY_ID,
      PLATFORM_EMAIL,
      hashed.hash,
      hashed.salt,
      hashed.iterations,
      ts,
      ts,
    )
    .run();
  const api = await login(PLATFORM_EMAIL, PLATFORM_PASSWORD);
  return {
    api,
    id: PLATFORM_USER_ID,
    email: PLATFORM_EMAIL,
    password: PLATFORM_PASSWORD,
    name: "Administrador da Plataforma",
  };
}

interface Provisioned {
  companyId: string;
  slug: string;
  name: string;
  adminEmail: string;
  temporaryPassword: string;
  adminUserId: string;
  warehouseId: string | null;
  api: Api;
}

const B_PASSWORD = "SenhaEmpresaDelta#2026";

/** Provisiona a empresa pela rota oficial e troca a senha do admin. */
async function provisionCompany(
  platform: Actor,
  options: { slug: string; name: string; adminEmail: string; password?: string },
): Promise<Provisioned> {
  const password = options.password ?? B_PASSWORD;
  const created = await platform.api.post<{
    created: boolean;
    company: { id: string; slug: string; name: string; status: string };
    temporaryPassword: string | null;
    ids: { companyId: string; adminUserId: string | null; warehouseId: string | null };
  }>("/api/platform/companies", {
    slug: options.slug,
    name: options.name,
    admin: { name: `Admin ${options.name}`, email: options.adminEmail },
  });
  assert(created.status === 201, `provisionar empresa: ${created.status} ${JSON.stringify(created.body)}`);
  assert(created.body.temporaryPassword, "senha temporaria ausente");

  const api = new Api();
  const logged = await api.post("/api/auth/login", {
    email: options.adminEmail,
    password: created.body.temporaryPassword,
  });
  assert(logged.status === 200, `login do admin provisionado: ${logged.status} ${JSON.stringify(logged.body)}`);
  const changed = await api.post("/api/auth/change-password", {
    currentPassword: created.body.temporaryPassword,
    newPassword: password,
  });
  assert(changed.status === 200, `troca de senha: ${changed.status} ${JSON.stringify(changed.body)}`);

  return {
    companyId: created.body.ids.companyId,
    slug: created.body.company.slug,
    name: created.body.company.name,
    adminEmail: options.adminEmail,
    temporaryPassword: created.body.temporaryPassword,
    adminUserId: created.body.ids.adminUserId ?? "",
    warehouseId: created.body.ids.warehouseId,
    api,
  };
}

/** Contagem real de todas as 45 + 16 + sessions de uma empresa. */
async function countAllForCompany(companyId: string): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of COMPANY_TABLES) {
    const row = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM ${table} WHERE company_id = ?`,
      [companyId],
    );
    counts[table] = row?.total ?? 0;
  }
  for (const table of CHILD_TABLES) {
    const row = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM ${table} WHERE ${CHILD_FILTERS[table]}`,
      [companyId],
    );
    counts[table] = row?.total ?? 0;
  }
  const sessions = await queryOne<{ total: number }>(
    "SELECT COUNT(*) AS total FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
    [companyId],
  );
  counts.sessions = sessions?.total ?? 0;
  return counts;
}

async function uploadBrandingPng(api: Api, slot: string): Promise<string> {
  const form = new FormData();
  form.append("file", new File([PNG_BYTES], "logo.png", { type: "image/png" }));
  const uploaded = await api.postRaw<{ key?: string }>(`/api/settings/branding/${slot}`, form);
  assert(uploaded.status === 200 || uploaded.status === 201, `upload branding: ${uploaded.status} ${JSON.stringify(uploaded.body)}`);
  return uploaded.body.key ?? "";
}

async function uploadD1Attachment(api: Api, ticketId: string): Promise<string> {
  const form = new FormData();
  form.set("file", new File([new Uint8Array(500).fill(9)], "evidencia-b.png", { type: "image/png" }));
  form.set("entityType", "ticket");
  form.set("entityId", ticketId);
  const uploaded = await api.postRaw<{ id: string }>("/api/attachments", form);
  assert(uploaded.status === 201, `anexo D1: ${uploaded.status} ${JSON.stringify(uploaded.body)}`);
  return uploaded.body.id;
}

describe("34: eliminacao definitiva de empresa cliente (0.29.0)", () => {
  let adminA: Actor;
  let platform: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupExtraCompanies();
    await wipeBucket();
    adminA = await setupAdmin();
    platform = await seedPlatformAdmin();
  });

  afterEach(async () => {
    try {
      await resetDatabase();
    } catch {
      // best-effort
    }
    await cleanupExtraCompanies();
    await wipeBucket();
  });

  /* ------------------------------------------------------------------------ */
  /* Seguranca das rotas novas                                                */
  /* ------------------------------------------------------------------------ */

  it("anonimo recebe 401 e admin de tenant recebe 403 em preview e DELETE sem apagar nada", async () => {
    const before = await countAllForCompany(DEFAULT_COMPANY_ID);
    const body = {
      confirmSlug: "corpservices",
      expectedTotalRows: 0,
      confirmPhrase: "ELIMINAR",
      reason: "Teste de eliminação",
    };

    const anonPreview = await new Api().get(`/api/platform/companies/${DEFAULT_COMPANY_ID}/deletion-preview`);
    expect(anonPreview.status).toBe(401);
    const anonDelete = await new Api().request("DELETE", `/api/platform/companies/${DEFAULT_COMPANY_ID}`, {
      body,
    });
    expect(anonDelete.status).toBe(401);

    const tenantPreview = await adminA.api.get(
      `/api/platform/companies/${DEFAULT_COMPANY_ID}/deletion-preview`,
    );
    expect(tenantPreview.status).toBe(403);
    const tenantDelete = await adminA.api.request(
      "DELETE",
      `/api/platform/companies/${DEFAULT_COMPANY_ID}`,
      { body },
    );
    expect(tenantDelete.status).toBe(403);

    // Nada apagado; as duas negativas do tenant entram na auditoria dele.
    const after = await countAllForCompany(DEFAULT_COMPANY_ID);
    const { audit_log: auditBefore, ...beforeRest } = before;
    const { audit_log: auditAfter, ...afterRest } = after;
    expect(afterRest).toEqual(beforeRest);
    expect(auditAfter).toBe(auditBefore + 2);
    const company = await queryOne<{ id: string }>("SELECT id FROM companies WHERE id = ?", [
      DEFAULT_COMPANY_ID,
    ]);
    expect(company?.id).toBe(DEFAULT_COMPANY_ID);
    const denied = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM audit_log WHERE company_id = ? AND action = 'platform_access_denied'",
      [DEFAULT_COMPANY_ID],
    );
    expect(denied?.total).toBeGreaterThanOrEqual(2);
  });

  it("cmp_platform e empresa inexistente sao recusadas nas duas rotas (400/404)", async () => {
    const body = { confirmSlug: "platform", expectedTotalRows: 0, confirmPhrase: "ELIMINAR", reason: "Teste de eliminação" };

    const platformPreview = await platform.api.get(
      `/api/platform/companies/${PLATFORM_COMPANY_ID}/deletion-preview`,
    );
    expect(platformPreview.status).toBe(400);
    const platformDelete = await platform.api.request(
      "DELETE",
      `/api/platform/companies/${PLATFORM_COMPANY_ID}`,
      { body },
    );
    expect(platformDelete.status).toBe(400);

    expect(
      (await platform.api.get("/api/platform/companies/cmp_inexistente/deletion-preview")).status,
    ).toBe(404);
    const missingDelete = await platform.api.request("DELETE", "/api/platform/companies/cmp_inexistente", {
      body: { ...body, confirmSlug: "inexistente" },
    });
    expect(missingDelete.status).toBe(404);

    // A conta de plataforma continua intacta.
    const still = await queryOne<{ id: string }>("SELECT id FROM companies WHERE id = ?", [
      PLATFORM_COMPANY_ID,
    ]);
    expect(still?.id).toBe(PLATFORM_COMPANY_ID);
  });

  /* ------------------------------------------------------------------------ */
  /* Guardas: ativa, confirmacao e contagem                                   */
  /* ------------------------------------------------------------------------ */

  it("empresa ATIVA com dados nao e eliminada: 409 e contagens intactas", async () => {
    const slug = uniqueSlug("ativa");
    const company = await provisionCompany(platform, {
      slug,
      name: "Empresa Ativa",
      adminEmail: `${slug}@facil.test`,
    });
    const ticket = await company.api.post<{ id: string }>("/api/tickets", {
      title: "Chamado de empresa ativa",
    });
    expect(ticket.status).toBe(201);

    const beforeCounts = await countAllForCompany(company.companyId);
    const totalRows = Object.values(beforeCounts).reduce((sum, value) => sum + value, 0);
    expect(beforeCounts.tickets).toBe(1);

    const blocked = await platform.api.request("DELETE", `/api/platform/companies/${company.companyId}`, {
      body: { confirmSlug: slug, expectedTotalRows: totalRows, confirmPhrase: "ELIMINAR", reason: "Teste de eliminação" },
    });
    expect(blocked.status).toBe(409);
    expect((blocked.body as { error?: { code?: string } }).error?.code).toBe("COMPANY_ACTIVE_PROTECTED");

    expect(await countAllForCompany(company.companyId)).toEqual(beforeCounts);
    const row = await queryOne<{ status: string }>("SELECT status FROM companies WHERE id = ?", [
      company.companyId,
    ]);
    expect(row?.status).toBe("active");
  });

  it("confirmacao invalida (slug/frase) da 400 e contagem errada da 409, sem apagar nada", async () => {
    const slug = uniqueSlug("guarda");
    const company = await provisionCompany(platform, {
      slug,
      name: "Empresa Guarda",
      adminEmail: `${slug}@facil.test`,
    });
    await company.api.post("/api/tickets", { title: "Chamado de guarda" });
    const suspended = await platform.api.patch(`/api/platform/companies/${company.companyId}/status`, {
      status: "suspended",
      reason: "Teste de suspensão",
    });
    expect(suspended.status).toBe(200);

    const beforeCounts = await countAllForCompany(company.companyId);
    const totalRows = Object.values(beforeCounts).reduce((sum, value) => sum + value, 0);

    const wrongSlug = await platform.api.request("DELETE", `/api/platform/companies/${company.companyId}`, {
      body: { confirmSlug: "slug-errado", expectedTotalRows: totalRows, confirmPhrase: "ELIMINAR", reason: "Teste de eliminação" },
    });
    expect(wrongSlug.status).toBe(400);

    const wrongPhrase = await platform.api.request("DELETE", `/api/platform/companies/${company.companyId}`, {
      body: { confirmSlug: slug, expectedTotalRows: totalRows, confirmPhrase: "APAGAR", reason: "Teste de eliminação" },
    });
    expect(wrongPhrase.status).toBe(400);

    const wrongTotal = await platform.api.request("DELETE", `/api/platform/companies/${company.companyId}`, {
      body: { confirmSlug: slug, expectedTotalRows: totalRows + 3, confirmPhrase: "ELIMINAR", reason: "Teste de eliminação" },
    });
    expect(wrongTotal.status).toBe(409);
    const wrongTotalBody = wrongTotal.body as {
      error?: { code?: string; details?: { currentTotalRows?: number } };
    };
    expect(wrongTotalBody.error?.code).toBe("CONFLICT");
    expect(wrongTotalBody.error?.details?.currentTotalRows).toBe(totalRows);

    // Nada foi apagado em nenhuma das tentativas.
    expect(await countAllForCompany(company.companyId)).toEqual(beforeCounts);
    const row = await queryOne<{ status: string }>("SELECT status FROM companies WHERE id = ?", [
      company.companyId,
    ]);
    expect(row?.status).toBe("suspended");
  });

  it("corrida: registro criado depois da previa faz o DELETE da contagem antiga recusar com 409", async () => {
    const slug = uniqueSlug("corrida");
    const company = await provisionCompany(platform, {
      slug,
      name: "Empresa Corrida",
      adminEmail: `${slug}@facil.test`,
    });
    await platform.api.patch(`/api/platform/companies/${company.companyId}/status`, { status: "suspended", reason: "Teste de suspensão" });

    const preview = await platform.api.get<{ totalRows: number }>(
      `/api/platform/companies/${company.companyId}/deletion-preview`,
    );
    expect(preview.status).toBe(200);
    const staleTotal = preview.body.totalRows;

    // Um registro novo entra entre a previa e o DELETE (ex.: fila/outbox).
    await env.DB.prepare(
      `INSERT INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'test.race', '1', NULL, ?)`,
    )
      .bind(company.companyId, BASE_TS)
      .run();

    const raced = await platform.api.request("DELETE", `/api/platform/companies/${company.companyId}`, {
      body: { confirmSlug: slug, expectedTotalRows: staleTotal, confirmPhrase: "ELIMINAR", reason: "Teste de eliminação" },
    });
    expect(raced.status).toBe(409);
    const racedBody = raced.body as { error?: { details?: { currentTotalRows?: number } } };
    expect(racedBody.error?.details?.currentTotalRows).toBe(staleTotal + 1);

    // Nada apagado: a empresa e o registro novo continuam la.
    const exists = await queryOne<{ id: string }>("SELECT id FROM companies WHERE id = ?", [
      company.companyId,
    ]);
    expect(exists?.id).toBe(company.companyId);
    const setting = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'test.race'",
      [company.companyId],
    );
    expect(setting?.value).toBe("1");
  });

  /* ------------------------------------------------------------------------ */
  /* Fluxo feliz com FKs reais                                                */
  /* ------------------------------------------------------------------------ */

  it("elimina empresa suspensa com dados e FKs reais: D1 zerado, R2 apagado, A intacta, auditoria e re-provisao do slug", async () => {
    const slug = uniqueSlug("delta");
    const adminEmail = `${slug}@facil.test`;
    const company = await provisionCompany(platform, {
      slug,
      name: "Empresa Delta",
      adminEmail,
    });
    const companyId = company.companyId;

    // --- Popular a empresa B pela API oficial, com FKs reais ---------------
    const ticket = await company.api.post<{ id: string; code: string }>("/api/tickets", {
      title: "Chamado da Delta para eliminar",
    });
    assert(ticket.status === 201, `chamado B: ${ticket.status} ${JSON.stringify(ticket.body)}`);
    const comment = await company.api.post(`/api/tickets/${ticket.body.id}/comments`, {
      body: "Comentario da Delta",
    });
    assert(comment.status === 201 || comment.status === 200, `comentario B: ${comment.status} ${JSON.stringify(comment.body)}`);
    const converted = await company.api.post<{ workOrder?: { id: string } }>(
      `/api/tickets/${ticket.body.id}/convert`,
      {},
    );
    assert(converted.status === 201 || converted.status === 200, `converter B: ${converted.status} ${JSON.stringify(converted.body)}`);
    await uploadD1Attachment(company.api, ticket.body.id);

    // Empresa provisionada nasce mínima (0.31.0): estrutura, UOM e produto
    // são criados pela API oficial, exercitando as FKs reais na eliminação.
    const unit = await company.api.post<{ id: string }>("/api/structure/units", {
      name: "Unidade Delta",
      code: "UNI-DELTA",
    });
    assert(unit.status === 201, `unidade B: ${unit.status} ${JSON.stringify(unit.body)}`);
    const locationType = await company.api.post<{ id: string }>("/api/structure/location-types", {
      name: "Almoxarifado Delta",
      code: "almox_delta",
    });
    assert(locationType.status === 201, `tipo local B: ${locationType.status} ${JSON.stringify(locationType.body)}`);
    const location = await company.api.post<{ id: string }>("/api/structure/locations", {
      unitId: unit.body.id,
      typeId: locationType.body.id,
      name: "Almoxarifado Delta",
      code: "ALM-D",
    });
    assert(location.status === 201, `local B: ${location.status} ${JSON.stringify(location.body)}`);
    const uom = await company.api.post<{ id: string }>("/api/catalog/uoms", {
      code: "UNDELTA",
      name: "Unidade Delta",
    });
    assert(uom.status === 201, `UOM B: ${uom.status} ${JSON.stringify(uom.body)}`);
    const product = await company.api.post<{ id: string }>("/api/catalog/products", {
      name: "Produto Delta",
      sku: `SKU-${slug}`,
      uomId: uom.body.id,
      minQty: 0,
      tracksStock: true,
    });
    assert(product.status === 201, `produto B: ${product.status} ${JSON.stringify(product.body)}`);
    const movement = await company.api.post("/api/stock/movements", {
      type: "return",
      requestKey: `carga-${slug}-inicial`,
      toLocationId: location.body.id,
      reason: "Carga inicial da Delta",
      items: [{ productId: product.body.id, qty: 5 }],
    });
    assert(movement.status === 201, `movimento B: ${movement.status} ${JSON.stringify(movement.body)}`);

    const dpo = await company.api.post("/api/dpo/", {
      code: "DPO-DELTA",
      name: "Encarregado Delta",
      email: "dpo@delta.test",
      active_from: "2026-01-01",
    });
    assert(dpo.status === 201, `DPO B: ${dpo.status} ${JSON.stringify(dpo.body)}`);

    // Objeto R2 do tenant via API (branding) e chave R2 legada de anexo.
    await uploadBrandingPng(company.api, "logo-light");
    const legacyKey = `legacy-delta/${companyId}/evidencia-antiga.png`;
    await env.ATTACHMENTS.put(legacyKey, new Uint8Array([1, 2, 3, 4]));
    await env.DB.prepare(
      `INSERT INTO attachments
         (id, company_id, entity_type, entity_id, filename, mime_type, size_bytes, content,
          storage, r2_key, uploaded_by, created_at)
       VALUES (?, ?, 'ticket', ?, 'antiga.png', 'image/png', 4, NULL, 'r2', ?, ?, ?)`,
    )
      .bind(
        `att_legacy_${companyId}`,
        companyId,
        ticket.body.id,
        legacyKey,
        company.adminUserId,
        BASE_TS,
      )
      .run();

    // Objeto da empresa A (não pode ser tocado) e snapshot da A.
    const keyA = `t/${DEFAULT_COMPANY_ID}/branding/keep-a.png`;
    await env.ATTACHMENTS.put(keyA, new Uint8Array([9, 9, 9]));
    const brandKeys = await listPrefixKeys(`t/${companyId}/`);
    expect(brandKeys.length).toBeGreaterThanOrEqual(1);

    // --- Suspender a empresa B -------------------------------------------
    const suspended = await platform.api.patch(`/api/platform/companies/${companyId}/status`, {
      status: "suspended",
      reason: "Teste de suspensão",
    });
    expect(suspended.status).toBe(200);
    // Login de B bloqueado e sessão antiga negada.
    expect((await company.api.get("/api/tickets")).status).toBe(401);
    const blockedLogin = await new Api().post("/api/auth/login", {
      email: adminEmail,
      password: B_PASSWORD,
    });
    expect(blockedLogin.status).toBe(403);

    // --- Prévia confere com o banco --------------------------------------
    const dbCountsB = await countAllForCompany(companyId);
    const dbTotalB = Object.values(dbCountsB).reduce((sum, value) => sum + value, 0);
    expect(dbCountsB.tickets).toBe(1);
    expect(dbCountsB.work_orders).toBe(1);
    expect(dbCountsB.ticket_comments).toBe(1);
    expect(dbCountsB.products).toBe(1);
    expect(dbCountsB.movements).toBe(1);
    expect(dbCountsB.stock).toBe(1);
    expect(dbCountsB.attachments).toBe(2);
    expect(dbCountsB.data_protection_officers).toBe(1);
    expect(dbCountsB.sessions).toBe(0);

    const preview = await platform.api.get<{
      company: { id: string; slug: string; name: string; status: string; plan: string };
      tableCounts: Record<string, number>;
      totalRows: number;
      r2ObjectCount: number;
      attachmentCount: number;
      generatedAt: string;
    }>(`/api/platform/companies/${companyId}/deletion-preview`);
    expect(preview.status).toBe(200);
    expect(preview.body.company).toMatchObject({
      id: companyId,
      slug,
      name: "Empresa Delta",
      status: "suspended",
    });
    expect(Object.keys(preview.body.tableCounts).sort()).toEqual(
      [...COMPANY_TABLES, ...CHILD_TABLES, "sessions"].sort(),
    );
    for (const [table, count] of Object.entries(preview.body.tableCounts)) {
      expect(count, `contagem de ${table}`).toBe(dbCountsB[table]);
    }
    expect(preview.body.totalRows).toBe(dbTotalB);
    expect(preview.body.attachmentCount).toBe(2);
    // brandKeys (branding, >=1) + chave legada do anexo R2.
    expect(preview.body.r2ObjectCount).toBe(brandKeys.length + 1);
    expect(typeof preview.body.generatedAt).toBe("string");

    // Snapshot da empresa A logo antes do DELETE (nada dela pode mudar).
    const countsABefore = await countAllForCompany(DEFAULT_COMPANY_ID);

    // --- DELETE confirmado ------------------------------------------------
    const deleted = await platform.api.request<{
      deleted: boolean;
      company: { id: string; slug: string; name: string };
      deletedRows: number;
      r2Deleted: number;
      r2Failed: number;
    }>("DELETE", `/api/platform/companies/${companyId}`, {
      body: {
        confirmSlug: `  ${slug.toUpperCase()}  `,
        expectedTotalRows: preview.body.totalRows,
        confirmPhrase: "ELIMINAR",
      reason: "Teste de eliminação",
      },
    });
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
    expect(deleted.body).toEqual({
      deleted: true,
      company: { id: companyId, slug, name: "Empresa Delta" },
      deletedRows: preview.body.totalRows,
      r2Deleted: preview.body.r2ObjectCount,
      r2Failed: 0,
    });

    // --- Verificação no D1: zero linhas da B em TODAS as tabelas ---------
    const afterCountsB = await countAllForCompany(companyId);
    for (const [table, count] of Object.entries(afterCountsB)) {
      expect(count, `${table} deveria ficar vazia para a empresa B`).toBe(0);
    }
    expect(
      await queryOne<{ id: string }>("SELECT id FROM companies WHERE id = ?", [companyId]),
    ).toBeNull();
    expect(
      await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM sessions WHERE user_id = ?", [
        company.adminUserId,
      ]),
    ).toEqual({ total: 0 });

    // --- R2: prefixo da B e chave legada apagados; objeto da A intacto ----
    expect(await listPrefixKeys(`t/${companyId}/`)).toEqual([]);
    expect(await env.ATTACHMENTS.head(legacyKey)).toBeNull();
    expect(await env.ATTACHMENTS.head(keyA)).not.toBeNull();

    // --- Empresa A intacta em todas as tabelas -----------------------------
    expect(await countAllForCompany(DEFAULT_COMPANY_ID)).toEqual(countsABefore);

    // --- Auditoria na empresa de plataforma --------------------------------
    const audit = await queryOne<{
      actor_id: string;
      entity_id: string;
      before_json: string;
      after_json: string;
    }>(
      `SELECT actor_id, entity_id, before_json, after_json FROM audit_log
        WHERE company_id = ? AND module = 'platform' AND action = 'company.delete'`,
      [PLATFORM_COMPANY_ID],
    );
    assert(audit, "auditoria company.delete ausente na empresa de plataforma");
    expect(audit.actor_id).toBe(PLATFORM_USER_ID);
    expect(audit.entity_id).toBe(companyId);
    const auditBefore = JSON.parse(audit.before_json) as {
      slug: string;
      trade_name: string;
      totalRows: number;
    };
    expect(auditBefore.slug).toBe(slug);
    expect(auditBefore.trade_name).toBe("Empresa Delta");
    expect(auditBefore.totalRows).toBe(preview.body.totalRows);
    const auditAfter = JSON.parse(audit.after_json) as {
      deleted: boolean;
      r2Deleted: number;
      r2Failed: number;
    };
    expect(auditAfter).toEqual({
      deleted: true,
      r2Deleted: preview.body.r2ObjectCount,
      r2Failed: 0,
      reason: "Teste de eliminação",
    });

    // --- Re-provisionar o MESMO slug cria empresa nova vazia ---------------
    const again = await provisionCompany(platform, {
      slug,
      name: "Empresa Delta Nova",
      adminEmail: `novo-${adminEmail}`,
      password: "SenhaNovaDelta#2026",
    });
    expect(again.companyId).not.toBe(companyId);
    const freshCounts = await countAllForCompany(again.companyId);
    expect(freshCounts.tickets).toBe(0);
    expect(freshCounts.work_orders).toBe(0);
    expect(freshCounts.attachments).toBe(0);
    expect(freshCounts.users).toBe(1);
    expect(freshCounts.products).toBe(0);
    expect(await queryOne<{ status: string }>("SELECT status FROM companies WHERE id = ?", [again.companyId])).toEqual({
      status: "active",
    });

    // A empresa A continua operando normalmente.
    expect((await adminA.api.get("/api/tickets")).status).toBe(200);
  });
});
