import { env } from "cloudflare:test";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildCode, hashPassword, nextCounter } from "../src/worker/util";
import {
  ADMIN_PASSWORD,
  Api,
  assert,
  createProduct,
  login,
  queryAll,
  queryOne,
  resetDatabase,
  seedStock,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * 30: Isolamento multi-tenant (Fase F2 — migration 0036).
 *
 * Prova que a empresa (tenant) e derivada da sessao no servidor e que toda
 * leitura/escrita e escopada por `company_id`: listas nao vazam, detalhe de
 * outra empresa responde 404 (nunca 403 ou dado parcial), criacoes gravam a
 * empresa da sessao, anexos (D1 e R2) sao isolados, settings/me/dashboard/
 * relatorios/counters/estoque sao por empresa.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const COMPANY_B_ID = "cmp_teste_b";
const ROLE_B_ID = "role_admin_b";
const USER_B_ID = "user_admin_b";
const USER_B_EMAIL = "admin-b@facil.test";
const BASE_TS = "2026-01-01T00:00:00.000Z";

interface StructureB {
  unitId: string;
  warehouseId: string;
  roomId: string;
}

interface ProductB {
  productId: string;
  uomId: string;
}

/** Remove tudo o que pertence a empresa B (usado antes/depois de cada caso). */
async function cleanupCompanyB(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM counters WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id = ?)")
      .bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM roles WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM uoms WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM location_types WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM ticket_categories WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM product_categories WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM asset_categories WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM legal_bases WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM payment_methods WHERE company_id = ?").bind(COMPANY_B_ID),
    // Modulos LGPD (F6): filhos antes dos pais.
    env.DB.prepare("DELETE FROM consents WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM data_subject_requests WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM data_subjects WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM data_processing_operations WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM data_protection_officers WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM security_incidents WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM security_measures WHERE company_id = ?").bind(COMPANY_B_ID),
    env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(COMPANY_B_ID),
  ]);
}

/** Semeia a empresa B com perfil equivalente ao admin e devolve sessao logada. */
async function seedCompanyB(): Promise<Actor> {
  const hashed = await hashPassword(ADMIN_PASSWORD);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO companies (id, slug, legal_name, trade_name, status, plan, created_at, updated_at)
       VALUES (?, 'teste-b', 'Empresa B', 'Empresa B', 'active', 'standard', ?, ?)`,
    ).bind(COMPANY_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
       SELECT ?, ?, name, 'admin_b', 'Administrador da Empresa B', 0, 1, ?, ? FROM roles WHERE id = 'role_admin'`,
    ).bind(ROLE_B_ID, COMPANY_B_ID, BASE_TS, BASE_TS),
    env.DB.prepare(
      `INSERT INTO role_permissions (role_id, permission_code)
       SELECT ?, permission_code FROM role_permissions WHERE role_id = 'role_admin'`,
    ).bind(ROLE_B_ID),
    env.DB.prepare(
      `INSERT INTO users
         (id, company_id, name, email, password_hash, password_salt, password_iterations, role_id,
          is_active, must_change_password, created_at, updated_at)
       VALUES (?, ?, 'Administrador B', ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    ).bind(
      USER_B_ID,
      COMPANY_B_ID,
      USER_B_EMAIL,
      hashed.hash,
      hashed.salt,
      hashed.iterations,
      ROLE_B_ID,
      BASE_TS,
      BASE_TS,
    ),
    env.DB.prepare(
      `INSERT INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'company.name', 'Empresa B', 'Nome exibido no topo da aplicação', ?)`,
    ).bind(COMPANY_B_ID, BASE_TS),
  ]);

  return {
    api: await login(USER_B_EMAIL, ADMIN_PASSWORD),
    id: USER_B_ID,
    email: USER_B_EMAIL,
    password: ADMIN_PASSWORD,
    name: "Administrador B",
  };
}

/** Estrutura minima da empresa B via API (tipos e codigos proprios). */
async function createStructureB(adminB: Actor): Promise<StructureB> {
  const warehouseType = await adminB.api.post<{ id: string }>("/api/structure/location-types", {
    name: "Almoxarifado B",
    code: "almox_b",
  });
  assert(warehouseType.status === 201, `tipo almox_b: ${warehouseType.status} ${JSON.stringify(warehouseType.body)}`);
  const roomType = await adminB.api.post<{ id: string }>("/api/structure/location-types", {
    name: "Sala B",
    code: "sala_b",
  });
  assert(roomType.status === 201, `tipo sala_b: ${roomType.status} ${JSON.stringify(roomType.body)}`);

  const unit = await adminB.api.post<{ id: string }>("/api/structure/units", {
    name: "Unidade B",
    code: "UNT-B",
  });
  assert(unit.status === 201, `unidade B: ${unit.status} ${JSON.stringify(unit.body)}`);

  const warehouse = await adminB.api.post<{ id: string }>("/api/structure/locations", {
    unitId: unit.body.id,
    name: "Almoxarifado B",
    code: "ALM-B",
    typeId: warehouseType.body.id,
  });
  assert(
    warehouse.status === 201,
    `almoxarifado B: ${warehouse.status} ${JSON.stringify(warehouse.body)}`,
  );

  const room = await adminB.api.post<{ id: string }>("/api/structure/locations", {
    unitId: unit.body.id,
    name: "Sala B",
    code: "SALA-B",
    typeId: roomType.body.id,
  });
  assert(room.status === 201, `sala B: ${room.status} ${JSON.stringify(room.body)}`);

  return { unitId: unit.body.id, warehouseId: warehouse.body.id, roomId: room.body.id };
}

/** Produto da empresa B com UOM propria (codigos globais nao podem repetir). */
async function createProductB(adminB: Actor, name = "Produto B"): Promise<ProductB> {
  const uom = await adminB.api.post<{ id: string }>("/api/catalog/uoms", {
    code: "UNB",
    name: "Unidade B",
  });
  assert(uom.status === 201, `uom B: ${uom.status} ${JSON.stringify(uom.body)}`);

  const product = await adminB.api.post<{ id: string }>("/api/catalog/products", {
    name,
    uomId: uom.body.id,
    minQty: 0,
    tracksStock: true,
  });
  assert(product.status === 201, `produto B: ${product.status} ${JSON.stringify(product.body)}`);

  return { productId: product.body.id, uomId: uom.body.id };
}

async function createTicket(actor: Actor, title: string): Promise<{ id: string; code: string }> {
  const created = await actor.api.post<{ id: string; code: string }>("/api/tickets", { title });
  assert(created.status === 201, `ticket "${title}": ${created.status} ${JSON.stringify(created.body)}`);
  return created.body;
}

describe("30: isolamento multi-tenant (Fase F2)", () => {
  let adminA: Actor;
  let adminB: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupCompanyB();
    adminA = await setupAdmin();
    adminB = await seedCompanyB();
  });

  afterEach(async () => {
    await resetDatabase();
    await cleanupCompanyB();
  });

  afterAll(async () => {
    await cleanupCompanyB();
  });

  /* ------------------------------------------------------------------------ */
  /* Listagens e detalhes                                                     */
  /* ------------------------------------------------------------------------ */

  it("listagens nao vazam dados da outra empresa e detalhe alheio responde 404", async () => {
    // F3: os contadores sao independentes por empresa e a unicidade de
    // `tickets.code` e composta (company_id, code). As duas empresas geram o
    // MESMO codigo sequencial sem colisao (nao ha mais deslocamento de contador).
    const ticketA = await createTicket(adminA, "Chamado da Empresa A");
    const ticketB = await createTicket(adminB, "Chamado da Empresa B");
    expect(ticketA.code).toBe(ticketB.code);
    const structureB = await createStructureB(adminB);

    const listA = await adminA.api.get<{ items: Array<{ id: string }>; total: number }>("/api/tickets");
    expect(listA.status).toBe(200);
    expect(listA.body.total).toBe(1);
    expect(listA.body.items.map((item) => item.id)).toEqual([ticketA.id]);

    const listB = await adminB.api.get<{ items: Array<{ id: string }>; total: number }>("/api/tickets");
    expect(listB.status).toBe(200);
    expect(listB.body.total).toBe(1);
    expect(listB.body.items.map((item) => item.id)).toEqual([ticketB.id]);

    // Detalhe de ticket de outra empresa: 404 (nunca 403 nem dado parcial).
    const crossDetailA = await adminB.api.get(`/api/tickets/${ticketA.id}`);
    expect(crossDetailA.status).toBe(404);
    const crossDetailB = await adminA.api.get(`/api/tickets/${ticketB.id}`);
    expect(crossDetailB.status).toBe(404);

    // Usuarios: cada empresa so lista as proprias contas.
    const usersA = await adminA.api.get<{ items: Array<{ id: string; email: string }> }>(
      "/api/users/users?pageSize=100",
    );
    expect(usersA.status).toBe(200);
    expect(usersA.body.items.some((u) => u.id === adminA.id)).toBe(true);
    expect(usersA.body.items.some((u) => u.id === adminB.id)).toBe(false);

    const usersB = await adminB.api.get<{ items: Array<{ id: string; email: string }> }>(
      "/api/users/users?pageSize=100",
    );
    expect(usersB.status).toBe(200);
    expect(usersB.body.items.every((u) => u.id === adminB.id)).toBe(true);

    // Unidades: a unidade da B nao aparece para a A e vice-versa.
    const unitsA = await adminA.api.get<{ items: Array<{ id: string }> }>("/api/structure/units");
    expect(unitsA.status).toBe(200);
    expect(unitsA.body.items.some((u) => u.id === structureB.unitId)).toBe(false);

    const unitsB = await adminB.api.get<{ items: Array<{ id: string }> }>("/api/structure/units");
    expect(unitsB.status).toBe(200);
    expect(unitsB.body.items.map((u) => u.id)).toEqual([structureB.unitId]);
  });

  /* ------------------------------------------------------------------------ */
  /* Update/delete cruzados                                                   */
  /* ------------------------------------------------------------------------ */

  it("atualizacao e exclusao sobre registro de outra empresa respondem 404 sem alterar dados", async () => {
    const ticketA = await createTicket(adminA, "Chamado protegido A");
    const productA = await createProduct(adminA, { name: "Produto protegido A", sku: "SKU-A-30" });

    const unitA = await queryOne<{ id: string }>(
      "SELECT id FROM units WHERE company_id = ? ORDER BY created_at LIMIT 1",
      [DEFAULT_COMPANY_ID],
    );
    assert(unitA, "unidade padrao do admin A");
    const locationA = await queryOne<{ id: string; name: string }>(
      "SELECT id, name FROM locations WHERE company_id = ? AND deleted_at IS NULL ORDER BY created_at LIMIT 1",
      [DEFAULT_COMPANY_ID],
    );
    assert(locationA, "local padrao do admin A");

    // Ticket: PATCH e comentario cruzados.
    const patchTicket = await adminB.api.patch(`/api/tickets/${ticketA.id}`, {
      title: "Titulo sequestrado pela B",
    });
    expect(patchTicket.status).toBe(404);
    const commentTicket = await adminB.api.post(`/api/tickets/${ticketA.id}/comments`, {
      body: "Comentario da B",
    });
    expect(commentTicket.status).toBe(404);

    // Produto: PATCH cruzado.
    const patchProduct = await adminB.api.patch(`/api/catalog/products/${productA}`, {
      name: "Produto sequestrado pela B",
    });
    expect(patchProduct.status).toBe(404);

    // Estrutura: PATCH de unidade e DELETE de local cruzados.
    const patchUnit = await adminB.api.patch(`/api/structure/units/${unitA.id}`, {
      name: "Unidade sequestrada pela B",
    });
    expect(patchUnit.status).toBe(404);
    const deleteLocation = await adminB.api.delete(`/api/structure/locations/${locationA.id}`);
    expect(deleteLocation.status).toBe(404);
    const getLocation = await adminB.api.get(`/api/structure/locations/${locationA.id}`);
    expect(getLocation.status).toBe(404);

    // Usuario: PATCH e GET cruzados.
    const patchUser = await adminB.api.patch(`/api/users/users/${adminA.id}`, {
      name: "Admin sequestrado pela B",
    });
    expect(patchUser.status).toBe(404);
    const getUser = await adminB.api.get(`/api/users/users/${adminA.id}`);
    expect(getUser.status).toBe(404);
    const resetPassword = await adminB.api.post(`/api/users/users/${adminA.id}/reset-password`, {});
    expect(resetPassword.status).toBe(404);

    // Nada da empresa A foi alterado.
    const ticketRow = await queryOne<{ title: string; company_id: string }>(
      "SELECT title, company_id FROM tickets WHERE id = ?",
      [ticketA.id],
    );
    expect(ticketRow).toEqual({ title: "Chamado protegido A", company_id: DEFAULT_COMPANY_ID });

    const productRow = await queryOne<{ name: string; company_id: string }>(
      "SELECT name, company_id FROM products WHERE id = ?",
      [productA],
    );
    expect(productRow).toEqual({ name: "Produto protegido A", company_id: DEFAULT_COMPANY_ID });

    const unitRow = await queryOne<{ name: string; company_id: string }>(
      "SELECT name, company_id FROM units WHERE id = ?",
      [unitA.id],
    );
    expect(unitRow?.company_id).toBe(DEFAULT_COMPANY_ID);
    expect(unitRow?.name).not.toBe("Unidade sequestrada pela B");

    const locationRow = await queryOne<{ id: string; is_active: number; deleted_at: string | null }>(
      "SELECT id, is_active, deleted_at FROM locations WHERE id = ? AND company_id = ?",
      [locationA.id, DEFAULT_COMPANY_ID],
    );
    assert(locationRow, "local da A continua existindo");
    expect(locationRow.deleted_at).toBeNull();

    const userRow = await queryOne<{ name: string; company_id: string; is_active: number }>(
      "SELECT name, company_id, is_active FROM users WHERE id = ?",
      [adminA.id],
    );
    expect(userRow?.company_id).toBe(DEFAULT_COMPANY_ID);
    expect(userRow?.name).toBe(adminA.name);
    expect(userRow?.is_active).toBe(1);
  });

  /* ------------------------------------------------------------------------ */
  /* Criacao grava company_id da sessao                                       */
  /* ------------------------------------------------------------------------ */

  it("criacoes pela empresa B gravam company_id B em todas as tabelas e na auditoria", async () => {
    const structureB = await createStructureB(adminB);
    const productB = await createProductB(adminB);
    const ticketB = await createTicket(adminB, "Chamado gravado na Empresa B");
    await seedStock(adminB, structureB.warehouseId, productB.productId, 3);

    const ticketRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM tickets WHERE id = ?",
      [ticketB.id],
    );
    expect(ticketRow?.company_id).toBe(COMPANY_B_ID);

    const unitRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM units WHERE id = ?",
      [structureB.unitId],
    );
    expect(unitRow?.company_id).toBe(COMPANY_B_ID);

    const locationRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM locations WHERE id = ?",
      [structureB.warehouseId],
    );
    expect(locationRow?.company_id).toBe(COMPANY_B_ID);

    const productRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM products WHERE id = ?",
      [productB.productId],
    );
    expect(productRow?.company_id).toBe(COMPANY_B_ID);

    const uomRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM uoms WHERE id = ?",
      [productB.uomId],
    );
    expect(uomRow?.company_id).toBe(COMPANY_B_ID);

    const movementRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM movements WHERE product_id = ? AND company_id = ?",
      [productB.productId, COMPANY_B_ID],
    );
    expect(movementRow?.company_id).toBe(COMPANY_B_ID);

    const stockRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM stock WHERE product_id = ? AND location_id = ?",
      [productB.productId, structureB.warehouseId],
    );
    expect(stockRow?.company_id).toBe(COMPANY_B_ID);

    const auditRow = await queryOne<{ company_id: string }>(
      `SELECT company_id FROM audit_log
        WHERE action = 'ticket.create' AND entity_id = ? ORDER BY created_at DESC LIMIT 1`,
      [ticketB.id],
    );
    expect(auditRow?.company_id).toBe(COMPANY_B_ID);

    // A empresa A nao enxerga nenhum desses registros.
    const crossProducts = await queryAll<{ id: string }>(
      "SELECT id FROM products WHERE id = ? AND company_id = ?",
      [productB.productId, DEFAULT_COMPANY_ID],
    );
    expect(crossProducts).toHaveLength(0);
  });

  /* ------------------------------------------------------------------------ */
  /* Anexos (D1 generico e suporte em R2)                                     */
  /* ------------------------------------------------------------------------ */

  it("anexos de uma empresa respondem 404 para a outra (D1 e R2) sem apagar o arquivo", async () => {
    const ticketA = await createTicket(adminA, "Chamado A com anexo");

    const formA = new FormData();
    formA.set("file", new File([new Uint8Array(500).fill(1)], "evidencia.png", { type: "image/png" }));
    formA.set("entityType", "ticket");
    formA.set("entityId", ticketA.id);
    const uploadA = await adminA.api.postRaw<{ id: string }>("/api/attachments", formA);
    expect(uploadA.status).toBe(201);
    const attachmentA = uploadA.body.id;

    // B nao baixa, nao lista, nao remove e nao anexa no ticket da A.
    const crossGet = await adminB.api.get(`/api/attachments/${attachmentA}`);
    expect(crossGet.status).toBe(404);
    const crossDelete = await adminB.api.delete(`/api/attachments/${attachmentA}`);
    expect(crossDelete.status).toBe(404);
    const crossList = await adminB.api.get(
      `/api/attachments?entityType=ticket&entityId=${ticketA.id}`,
    );
    expect(crossList.status).toBe(404);

    const formB = new FormData();
    formB.set("file", new File([new Uint8Array(300).fill(2)], "intruso.png", { type: "image/png" }));
    formB.set("entityType", "ticket");
    formB.set("entityId", ticketA.id);
    const crossUpload = await adminB.api.postRaw("/api/attachments", formB);
    expect(crossUpload.status).toBe(404);

    // O anexo da A continua intacto e A continua baixando.
    const rowA = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM attachments WHERE id = ?",
      [attachmentA],
    );
    expect(rowA?.company_id).toBe(DEFAULT_COMPANY_ID);
    const downloadA = await adminA.api.fetchRaw("GET", `/api/attachments/${attachmentA}`);
    expect(downloadA.status).toBe(200);
    expect(new Uint8Array(await downloadA.arrayBuffer()).length).toBe(500);

    // Suporte (R2): pedido publico cai na empresa padrao; anexo fica em t/{company}/...
    const anon = new Api();
    const support = await anon.post<{ id: string; token: string }>("/api/support/requests", {
      kind: "help",
      name: "Maria Souza",
      email: "maria@exemplo.test",
      sector: "Recepção",
      registration: "MAT-1234",
      reason: "Preciso de ajuda com a impressora do setor.",
    });
    expect(support.status).toBe(201);

    const messageForm = new FormData();
    messageForm.append("files", new File([new Uint8Array(700).fill(80)], "print.png", { type: "image/png" }));
    const sent = await anon.postRaw<{ id: string }>(
      `/api/support/track/${support.body.token}/messages`,
      messageForm,
    );
    expect(sent.status).toBe(201);

    const supportAttachment = await queryOne<{ id: string; company_id: string; r2_key: string }>(
      "SELECT id, company_id, r2_key FROM attachments WHERE entity_type = 'support_message' AND entity_id = ?",
      [sent.body.id],
    );
    assert(supportAttachment, "anexo R2 do suporte gravado");
    expect(supportAttachment.company_id).toBe(DEFAULT_COMPANY_ID);
    expect(supportAttachment.r2_key).toBe(
      `t/${DEFAULT_COMPANY_ID}/support/${supportAttachment.id}`,
    );
    expect(await env.ATTACHMENTS.get(supportAttachment.r2_key)).not.toBeNull();

    // Staff da empresa B nao acessa o pedido nem o anexo da empresa padrao.
    const crossRequest = await adminB.api.get(`/api/support/requests/${support.body.id}`);
    expect(crossRequest.status).toBe(404);
    const crossSupportAttachment = await adminB.api.fetchRaw(
      "GET",
      `/api/support/attachments/${supportAttachment.id}`,
    );
    expect(crossSupportAttachment.status).toBe(404);
    const crossSupportDelete = await adminB.api.delete(
      `/api/support/attachments/${supportAttachment.id}`,
    );
    expect(crossSupportDelete.status).toBe(404);

    // O objeto continua no R2 e o staff da empresa padrao baixa normalmente.
    expect(await env.ATTACHMENTS.get(supportAttachment.r2_key)).not.toBeNull();
    const ownSupportDownload = await adminA.api.fetchRaw(
      "GET",
      `/api/support/attachments/${supportAttachment.id}`,
    );
    expect(ownSupportDownload.status).toBe(200);
    expect(new Uint8Array(await ownSupportDownload.arrayBuffer()).length).toBe(700);
  });

  /* ------------------------------------------------------------------------ */
  /* Settings e /me por empresa                                               */
  /* ------------------------------------------------------------------------ */

  it("settings e /api/auth/me sao isolados por empresa", async () => {
    const meA = await adminA.api.get<{ app: { companyName: string | null; timezone: string } }>(
      "/api/auth/me",
    );
    expect(meA.status).toBe(200);
    expect(meA.body.app.companyName).toBe("Empresa Teste");

    const meB = await adminB.api.get<{ app: { companyName: string | null; timezone: string } }>(
      "/api/auth/me",
    );
    expect(meB.status).toBe(200);
    expect(meB.body.app.companyName).toBe("Empresa B");

    // 0.31.3: company.name nao e mais configuravel pela API; o isolamento
    // por empresa passa a ser provado com company.timezone (catalogo) e
    // stock.allow_negative, mantendo company.name interno intacto.
    const patchA = await adminA.api.patch("/api/settings", {
      values: { "company.timezone": "America/Manaus" },
    });
    expect(patchA.status).toBe(200);
    const afterA = await adminA.api.get<{ app: { companyName: string | null; timezone: string } }>(
      "/api/auth/me",
    );
    expect(afterA.body.app.timezone).toBe("America/Manaus");
    expect(afterA.body.app.companyName).toBe("Empresa Teste");
    expect(
      (await adminB.api.get<{ app: { timezone: string } }>("/api/auth/me")).body.app.timezone,
    ).toBe("America/Sao_Paulo");

    // Alterar a B nao muda a A.
    const patchB = await adminB.api.patch("/api/settings", {
      values: { "company.timezone": "America/Belem", "stock.allow_negative": "true" },
    });
    expect(patchB.status).toBe(200);
    expect(
      (await adminA.api.get<{ app: { companyName: string | null; timezone: string } }>("/api/auth/me"))
        .body.app,
    ).toMatchObject({ companyName: "Empresa Teste", timezone: "America/Manaus" });
    expect(
      (await adminB.api.get<{ app: { companyName: string | null; timezone: string } }>("/api/auth/me"))
        .body.app,
    ).toMatchObject({ companyName: "Empresa B", timezone: "America/Belem" });

    // Duas linhas em settings para company.name, uma por empresa (intocadas).
    const rows = await queryAll<{ company_id: string; value: string }>(
      "SELECT company_id, value FROM settings WHERE key = 'company.name' AND company_id IN (?, ?) ORDER BY company_id",
      [DEFAULT_COMPANY_ID, COMPANY_B_ID],
    );
    expect(rows).toEqual([
      { company_id: DEFAULT_COMPANY_ID, value: "Empresa Teste" },
      { company_id: COMPANY_B_ID, value: "Empresa B" },
    ]);

    // Setting alterada na B nao muda o valor da A (que permanece no padrao).
    const settingsA = await adminA.api.get<{ items: Array<{ key: string; value: string }> }>(
      "/api/settings",
    );
    expect(settingsA.status).toBe(200);
    expect(settingsA.body.items.find((item) => item.key === "stock.allow_negative")?.value).toBe(
      "false",
    );
    expect(settingsA.body.items.find((item) => item.key === "company.timezone")?.value).toBe(
      "America/Manaus",
    );
    expect(settingsA.body.items.find((item) => item.key === "company.name")).toBeUndefined();

    const settingsB = await adminB.api.get<{ items: Array<{ key: string; value: string }> }>(
      "/api/settings",
    );
    expect(settingsB.status).toBe(200);
    expect(settingsB.body.items.find((item) => item.key === "stock.allow_negative")?.value).toBe("true");
    expect(settingsB.body.items.find((item) => item.key === "company.timezone")?.value).toBe(
      "America/Belem",
    );
    expect(settingsB.body.items.find((item) => item.key === "company.name")).toBeUndefined();
  });

  /* ------------------------------------------------------------------------ */
  /* Dashboard e relatorios                                                   */
  /* ------------------------------------------------------------------------ */

  it("dashboard e relatorios contam somente os dados da propria empresa", async () => {
    const locationA = await queryOne<{ id: string }>(
      "SELECT id FROM locations WHERE company_id = ? AND deleted_at IS NULL ORDER BY created_at LIMIT 1",
      [DEFAULT_COMPANY_ID],
    );
    assert(locationA, "local da empresa A");
    const productA = await createProduct(adminA, { name: "Produto A" });
    await seedStock(adminA, locationA.id, productA, 5);
    await createTicket(adminA, "Chamado unico da Empresa A");

    const structureB = await createStructureB(adminB);
    const productB = await createProductB(adminB);
    await seedStock(adminB, structureB.warehouseId, productB.productId, 7);
    await createTicket(adminB, "Chamado 1 da Empresa B");
    await createTicket(adminB, "Chamado 2 da Empresa B");

    const summaryA = await adminA.api.get<{
      stock: { itemCount: number; totalQtyMilli: number };
      tickets: { openCount: number };
    }>("/api/dashboard/summary");
    expect(summaryA.status).toBe(200);
    expect(summaryA.body.stock.itemCount).toBe(1);
    expect(summaryA.body.stock.totalQtyMilli).toBe(5000);
    expect(summaryA.body.tickets.openCount).toBe(1);

    const summaryB = await adminB.api.get<{
      stock: { itemCount: number; totalQtyMilli: number };
      tickets: { openCount: number };
    }>("/api/dashboard/summary");
    expect(summaryB.status).toBe(200);
    expect(summaryB.body.stock.itemCount).toBe(1);
    expect(summaryB.body.stock.totalQtyMilli).toBe(7000);
    expect(summaryB.body.tickets.openCount).toBe(2);

    // Relatorio de posicao de estoque.
    const stockA = await adminA.api.get<{
      items: Array<{ productName: string }>;
      totals: { lines: number; qtyMilli: number };
    }>("/api/reports/stock");
    expect(stockA.status).toBe(200);
    expect(stockA.body.totals).toEqual({ lines: 1, qtyMilli: 5000 });
    expect(stockA.body.items.map((item) => item.productName)).toEqual(["Produto A"]);

    const stockB = await adminB.api.get<{
      items: Array<{ productName: string }>;
      totals: { lines: number; qtyMilli: number };
    }>("/api/reports/stock");
    expect(stockB.status).toBe(200);
    expect(stockB.body.totals).toEqual({ lines: 1, qtyMilli: 7000 });
    expect(stockB.body.items.map((item) => item.productName)).toEqual(["Produto B"]);

    // Relatorio de movimentacoes.
    const movementsA = await adminA.api.get<{ items: Array<{ productName: string }>; total: number }>(
      "/api/reports/movements",
    );
    expect(movementsA.status).toBe(200);
    expect(movementsA.body.total).toBe(1);
    expect(movementsA.body.items.map((item) => item.productName)).toEqual(["Produto A"]);

    const movementsB = await adminB.api.get<{ items: Array<{ productName: string }>; total: number }>(
      "/api/reports/movements",
    );
    expect(movementsB.status).toBe(200);
    expect(movementsB.body.total).toBe(1);
    expect(movementsB.body.items.map((item) => item.productName)).toEqual(["Produto B"]);

    // Relatorio de chamados.
    const ticketsA = await adminA.api.get<{ byStatus: Array<{ count: number }> }>("/api/reports/tickets");
    expect(ticketsA.status).toBe(200);
    expect(ticketsA.body.byStatus.reduce((sum, row) => sum + row.count, 0)).toBe(1);

    const ticketsB = await adminB.api.get<{ byStatus: Array<{ count: number }> }>("/api/reports/tickets");
    expect(ticketsB.status).toBe(200);
    expect(ticketsB.body.byStatus.reduce((sum, row) => sum + row.count, 0)).toBe(2);
  });

  /* ------------------------------------------------------------------------ */
  /* Counters por empresa                                                     */
  /* ------------------------------------------------------------------------ */

  it("counters sao por empresa: o mesmo codigo sequencial e gerado nas duas", async () => {
    // nextCounter e independente por company_id: cada empresa comeca em 1 e
    // buildCode produz exatamente o mesmo codigo nas duas.
    const seqA = await nextCounter(env.DB, DEFAULT_COMPANY_ID, "ticket");
    const seqB = await nextCounter(env.DB, COMPANY_B_ID, "ticket");
    expect(seqA).toBe(1);
    expect(seqB).toBe(1);
    expect(buildCode("TCK", seqA)).toBe(buildCode("TCK", seqB));

    // Consumir a sequencia da A nao mexe na da B.
    expect(await nextCounter(env.DB, DEFAULT_COMPANY_ID, "ticket")).toBe(2);
    expect(await nextCounter(env.DB, COMPANY_B_ID, "ticket")).toBe(2);

    const rows = await queryAll<{ company_id: string; name: string; value: number }>(
      "SELECT company_id, name, value FROM counters WHERE name = 'ticket' AND company_id IN (?, ?) ORDER BY company_id",
      [DEFAULT_COMPANY_ID, COMPANY_B_ID],
    );
    expect(rows).toEqual([
      { company_id: DEFAULT_COMPANY_ID, name: "ticket", value: 2 },
      { company_id: COMPANY_B_ID, name: "ticket", value: 2 },
    ]);

    // A criacao HTTP usa a sequencia da propria empresa. F3: sem deslocamento
    // de contador, as duas empresas geram o mesmo codigo (TCK-...-0003) e o
    // UNIQUE composto (company_id, code) aceita os dois.
    const ticketA = await createTicket(adminA, "Chamado A com contador proprio");
    expect(ticketA.code).toBe(buildCode("TCK", 3));

    const ticketB = await createTicket(adminB, "Chamado B com contador proprio");
    expect(ticketB.code).toBe(ticketA.code);

    const stored = await queryAll<{ id: string; code: string; company_id: string }>(
      "SELECT id, code, company_id FROM tickets WHERE id IN (?, ?) ORDER BY company_id",
      [ticketA.id, ticketB.id],
    );
    expect(stored).toEqual([
      { id: ticketA.id, code: ticketA.code, company_id: DEFAULT_COMPANY_ID },
      { id: ticketB.id, code: ticketB.code, company_id: COMPANY_B_ID },
    ]);
  });

  /* ------------------------------------------------------------------------ */
  /* Mesmo codigo de OS e de SKU nas duas empresas (unicidade composta, F3)  */
  /* ------------------------------------------------------------------------ */

  it("gera a mesma OS e o mesmo SKU em empresas diferentes sem colisao", async () => {
    // SKU igual nas duas empresas: o UNIQUE composto (company_id, sku) aceita.
    const productA = await createProduct(adminA, { name: "Produto SKU igual A", sku: "SKU-IGUAL-30" });
    const structureB = await createStructureB(adminB);
    const uomB = await adminB.api.post<{ id: string }>("/api/catalog/uoms", { code: "UNB2", name: "Unidade B2" });
    expect(uomB.status).toBe(201);
    const productB = await adminB.api.post<{ id: string }>("/api/catalog/products", {
      name: "Produto SKU igual B",
      sku: "SKU-IGUAL-30",
      uomId: uomB.body.id,
      minQty: 0,
      tracksStock: true,
    });
    expect(productB.status).toBe(201);
    const storedSkus = await queryAll<{ company_id: string; sku: string }>(
      "SELECT company_id, sku FROM products WHERE sku = 'SKU-IGUAL-30' ORDER BY company_id",
    );
    expect(storedSkus).toEqual([
      { company_id: DEFAULT_COMPANY_ID, sku: "SKU-IGUAL-30" },
      { company_id: COMPANY_B_ID, sku: "SKU-IGUAL-30" },
    ]);

    // OS igual nas duas empresas: converter o ticket de cada empresa em OS
    // gera o mesmo codigo sequencial, sem colisao no UNIQUE por empresa.
    async function convertToWorkOrder(actor: Actor, title: string): Promise<string> {
      const ticket = await createTicket(actor, title);
      const converted = await actor.api.post<{ workOrder?: { code: string }; code?: string }>(
        `/api/tickets/${ticket.id}/convert`,
        {},
      );
      assert(
        converted.status === 201 || converted.status === 200,
        `converter ticket: ${converted.status} ${JSON.stringify(converted.body)}`,
      );
      const code = converted.body.workOrder?.code ?? converted.body.code;
      assert(code, `codigo da OS ausente: ${JSON.stringify(converted.body)}`);
      return code;
    }
    const osA = await convertToWorkOrder(adminA, "Chamado para OS A");
    const osB = await convertToWorkOrder(adminB, "Chamado para OS B");
    expect(osA).toBe(osB);
    const storedOrders = await queryAll<{ company_id: string; code: string }>(
      "SELECT company_id, code FROM work_orders WHERE code = ? ORDER BY company_id",
      [osA],
    );
    expect(storedOrders).toEqual([
      { company_id: DEFAULT_COMPANY_ID, code: osA },
      { company_id: COMPANY_B_ID, code: osB },
    ]);
    // Evita variavel nao usada e confirma que as estruturas sao independentes.
    expect(structureB.warehouseId).toBeTruthy();
    expect(productA).toBeTruthy();
  });

  /* ------------------------------------------------------------------------ */
  /* Trigger de estoque lê settings da empresa da linha                       */
  /* ------------------------------------------------------------------------ */

  it("stock.allow_negative vale por empresa nos triggers de insert e update", async () => {
    const locationA = await queryOne<{ id: string }>(
      "SELECT id FROM locations WHERE company_id = ? AND deleted_at IS NULL ORDER BY created_at LIMIT 1",
      [DEFAULT_COMPANY_ID],
    );
    assert(locationA, "local da empresa A");
    const productA = await createProduct(adminA, { name: "Produto Trigger A" });

    const structureB = await createStructureB(adminB);
    const productB = await createProductB(adminB, "Produto Trigger B");

    const insertNegative = (companyId: string, productId: string, locationId: string) =>
      env.DB.prepare(
        `INSERT INTO stock (company_id, product_id, location_id, qty_milli, updated_at)
         VALUES (?, ?, ?, -1, ?)`,
      )
        .bind(companyId, productId, locationId, BASE_TS)
        .run();

    // A habilita allow_negative; B continua no padrao (false).
    const enabledA = await adminA.api.patch("/api/settings", {
      values: { "stock.allow_negative": "true" },
    });
    expect(enabledA.status).toBe(200);

    await insertNegative(DEFAULT_COMPANY_ID, productA, locationA.id);
    await expect(insertNegative(COMPANY_B_ID, productB.productId, structureB.warehouseId)).rejects.toThrow(
      /INSUFFICIENT_STOCK/,
    );
    expect(
      await queryOne<{ qty_milli: number }>(
        "SELECT qty_milli FROM stock WHERE product_id = ? AND location_id = ?",
        [productB.productId, structureB.warehouseId],
      ),
    ).toBeNull();

    // Inverte: A bloqueia, B libera. O update do trigger tambem respeita a empresa.
    await adminA.api.patch("/api/settings", { values: { "stock.allow_negative": "false" } });
    await adminB.api.patch("/api/settings", { values: { "stock.allow_negative": "true" } });

    await expect(
      env.DB.prepare(
        "UPDATE stock SET qty_milli = -2 WHERE product_id = ? AND location_id = ?",
      )
        .bind(productA, locationA.id)
        .run(),
    ).rejects.toThrow(/INSUFFICIENT_STOCK/);

    await insertNegative(COMPANY_B_ID, productB.productId, structureB.warehouseId);
    await env.DB.prepare(
      "UPDATE stock SET qty_milli = -3 WHERE product_id = ? AND location_id = ?",
    )
      .bind(productB.productId, structureB.warehouseId)
      .run();
    const bRow = await queryOne<{ qty_milli: number; company_id: string }>(
      "SELECT qty_milli, company_id FROM stock WHERE product_id = ? AND location_id = ?",
      [productB.productId, structureB.warehouseId],
    );
    expect(bRow).toEqual({ qty_milli: -3, company_id: COMPANY_B_ID });

    // A empresa A permanece com o saldo permitido anterior (-1), nao -2.
    const aRow = await queryOne<{ qty_milli: number }>(
      "SELECT qty_milli FROM stock WHERE product_id = ? AND location_id = ?",
      [productA, locationA.id],
    );
    expect(aRow?.qty_milli).toBe(-1);
  });
});
