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
 * 31: Administracao da plataforma e provisionamento de empresas (Fase F3 —
 * migration 0037, D-84).
 *
 * Prova que:
 *  - o super-admin de plataforma (`is_platform_admin`, `cmp_platform`,
 *    `role_platform_admin`) nao acessa nenhuma rota de empresa cliente (403
 *    auditado) e so opera `/api/platform/*`;
 *  - provisionar uma empresa cria tudo o que ela precisa em uma transacao
 *    (settings sem segredos do titular, perfis clonados, dados de referencia,
 *    estrutura inicial e primeiro admin com troca de senha obrigatoria);
 *  - o provisionamento e idempotente pelo slug e a empresa nasce isolada da
 *    empresa padrao;
 *  - a migration 0037 deixou `company_id` NOT NULL e o schema sem backups.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const PLATFORM_COMPANY_ID = "cmp_platform";
const PLATFORM_EMAIL = "plataforma@facil.test";
const PLATFORM_PASSWORD = "PlataformaAdmin#2026";
const PLATFORM_USER_ID = "user_platform_test";
const GAMA_SLUG = "empresa-gama";
const GAMA_ADMIN_EMAIL = "admin@gama.test";
const GAMA_TEMP_PREFIX = /^Fl-/;
const GAMA_NEW_PASSWORD = "SenhaForteNova#2026";

/** Remove as empresas provisionadas nos testes e seus dados dependentes. */
async function cleanupProvisionedCompanies(): Promise<void> {
  const rows = await queryAll<{ id: string }>(
    "SELECT id FROM companies WHERE id NOT IN (?, ?)",
    [DEFAULT_COMPANY_ID, PLATFORM_COMPANY_ID],
  );
  for (const { id } of rows) {
    await env.DB.batch([
      env.DB.prepare(
        "DELETE FROM ticket_comments WHERE ticket_id IN (SELECT id FROM tickets WHERE company_id = ?)",
      ).bind(id),
      env.DB.prepare(
        "DELETE FROM notifications WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
      ).bind(id),
      env.DB.prepare("DELETE FROM email_outbox WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM audit_log WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM stock WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM movements WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM tickets WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM work_orders WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM products WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM product_categories WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM suppliers WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM locations WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM units WHERE company_id = ?").bind(id),
      env.DB.prepare(
        "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
      ).bind(id),
      env.DB.prepare(
        "DELETE FROM user_location_scopes WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)",
      ).bind(id),
      env.DB.prepare("DELETE FROM users WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM counters WHERE company_id = ?").bind(id),
      env.DB.prepare(
        "DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE company_id = ?)",
      ).bind(id),
      env.DB.prepare("DELETE FROM roles WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM settings WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM uoms WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM location_types WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM ticket_categories WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM asset_categories WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM legal_bases WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM payment_methods WHERE company_id = ?").bind(id),
      env.DB.prepare("DELETE FROM companies WHERE id = ?").bind(id),
    ]);
  }
  // O teste de settings grava uma chave sensivel na empresa modelo; remove.
  await env.DB.prepare(
    "DELETE FROM settings WHERE company_id = ? AND key = 'mail.relay_secret'",
  )
    .bind(DEFAULT_COMPANY_ID)
    .run();
}

/** Cria a conta de plataforma fora de banda, como o script oficial. */
async function seedPlatformAdmin(): Promise<Actor> {
  const hashed = await hashPassword(PLATFORM_PASSWORD);
  const ts = "2026-12-27T00:00:00.000Z";
  await env.DB.prepare(
    `INSERT INTO users
       (id, company_id, name, email, password_hash, password_salt, password_iterations,
        role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
     VALUES (?, ?, 'Administrador da Plataforma', ?, ?, ?, ?, 'role_platform_admin', 1, 0, 1, ?, ?)`,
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
  adminEmail: string;
  temporaryPassword: string;
  adminUserId: string;
  adminRoleId: string;
  unitId: string;
  warehouseId: string;
  api: Api;
}

/** Provisiona a empresa Gama pela rota oficial e troca a senha do admin. */
async function provisionGama(platform: Actor): Promise<Provisioned> {
  const created = await platform.api.post<{
    created: boolean;
    company: { id: string; slug: string; name: string; status: string };
    admin: { id: string; email: string } | null;
    temporaryPassword: string | null;
    ids: {
      companyId: string;
      adminRoleId: string | null;
      adminUserId: string | null;
      roleIds: string[];
      unitId: string | null;
      warehouseId: string | null;
    };
  }>("/api/platform/companies", {
    slug: GAMA_SLUG,
    name: "Empresa Gama",
    legalName: "Gama Servicos LTDA",
    timezone: "America/Manaus",
    admin: { name: "Admin Gama", email: GAMA_ADMIN_EMAIL },
  });
  assert(
    created.status === 201,
    `provisionar Gama: ${created.status} ${JSON.stringify(created.body)}`,
  );
  assert(created.body.created === true, "primeira chamada deve criar a empresa");
  assert(created.body.temporaryPassword, "senha temporaria ausente");
  assert(created.body.ids.companyId === created.body.company.id, "ids.companyId divergente");

  const adminApi = new Api();
  const loginResponse = await adminApi.post<{
    user: { mustChangePassword: boolean; isPlatformAdmin: boolean };
  }>("/api/auth/login", {
    email: GAMA_ADMIN_EMAIL,
    password: created.body.temporaryPassword,
  });
  assert(
    loginResponse.status === 200,
    `login do admin provisionado: ${loginResponse.status} ${JSON.stringify(loginResponse.body)}`,
  );
  const changed = await adminApi.post("/api/auth/change-password", {
    currentPassword: created.body.temporaryPassword,
    newPassword: GAMA_NEW_PASSWORD,
  });
  assert(
    changed.status === 200,
    `troca de senha do admin provisionado: ${changed.status} ${JSON.stringify(changed.body)}`,
  );

  return {
    companyId: created.body.ids.companyId,
    adminEmail: GAMA_ADMIN_EMAIL,
    temporaryPassword: created.body.temporaryPassword,
    adminUserId: created.body.ids.adminUserId!,
    adminRoleId: created.body.ids.adminRoleId!,
    unitId: created.body.ids.unitId!,
    warehouseId: created.body.ids.warehouseId!,
    api: adminApi,
  };
}

describe("31: plataforma e provisionamento de empresas (Fase F3)", () => {
  let adminDefault: Actor;
  let platform: Actor;

  beforeEach(async () => {
    await resetDatabase();
    await cleanupProvisionedCompanies();
    adminDefault = await setupAdmin();
    platform = await seedPlatformAdmin();
  });

  afterEach(async () => {
    await resetDatabase();
    await cleanupProvisionedCompanies();
  });

  /* ------------------------------------------------------------------------ */
  /* Super-admin de plataforma (D-84)                                         */
  /* ------------------------------------------------------------------------ */

  it("conta de plataforma e bloqueada em rotas de tenant (403 auditado) e opera /api/platform", async () => {
    // A propria sessao de plataforma funciona e declara o papel.
    const me = await platform.api.get<{
      user: { isPlatformAdmin: boolean; email: string };
      app: { companyName: string | null };
    }>("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.isPlatformAdmin).toBe(true);
    expect(me.body.user.email).toBe(PLATFORM_EMAIL);
    expect(me.body.app.companyName).toBe("Facil Plataforma");

    // Nenhuma rota de empresa cliente e acessivel.
    for (const path of ["/api/tickets", "/api/dashboard", "/api/settings", "/api/catalog/products"]) {
      const denied = await platform.api.get<{ error?: { code?: string } }>(path);
      expect(denied.status, `rota de tenant ${path} deve negar a conta de plataforma`).toBe(403);
      expect(denied.body.error?.code).toBe("FORBIDDEN");
    }

    // Toda negativa fica na auditoria da empresa de plataforma.
    const denials = await queryAll<{ action: string; result: string; entity_id: string }>(
      `SELECT action, result, entity_id FROM audit_log
        WHERE company_id = ? AND action = 'tenant_access_denied'
        ORDER BY created_at`,
      [PLATFORM_COMPANY_ID],
    );
    expect(denials.length).toBeGreaterThanOrEqual(4);
    expect(denials.every((row) => row.result === "failure")).toBe(true);
    expect(denials.some((row) => row.entity_id === "GET /api/tickets")).toBe(true);

    // A rota de plataforma funciona e lista a empresa de plataforma por ultimo.
    const companies = await platform.api.get<{
      items: Array<{ id: string; slug: string }>;
      platformCompanyId: string;
    }>("/api/platform/companies");
    expect(companies.status).toBe(200);
    expect(companies.body.platformCompanyId).toBe(PLATFORM_COMPANY_ID);
    expect(companies.body.items.length).toBeGreaterThanOrEqual(2);
    expect(companies.body.items[companies.body.items.length - 1].id).toBe(PLATFORM_COMPANY_ID);

    // Anonimo nao entra na administracao da plataforma.
    const anonymous = await new Api().get("/api/platform/companies");
    expect(anonymous.status).toBe(401);
  });

  it("usuario de empresa nao acessa /api/platform e tentativa fica auditada", async () => {
    const listed = await adminDefault.api.get<{ error?: { code?: string } }>(
      "/api/platform/companies",
    );
    expect(listed.status).toBe(403);

    const create = await adminDefault.api.post<{ error?: { code?: string } }>(
      "/api/platform/companies",
      {
        slug: "empresa-indevida",
        name: "Empresa Indevida",
        admin: { name: "Nao Autorizado", email: "indevido@facil.test" },
      },
    );
    expect(create.status).toBe(403);
    expect(create.body.error?.code).toBe("FORBIDDEN");

    const audits = await queryAll<{ action: string; result: string }>(
      `SELECT action, result FROM audit_log
        WHERE company_id = ? AND action = 'platform_access_denied'`,
      [DEFAULT_COMPANY_ID],
    );
    expect(audits.length).toBeGreaterThanOrEqual(2);
    expect(audits.every((row) => row.result === "failure")).toBe(true);

    // Nenhuma empresa foi criada pela tentativa negada.
    const created = await queryOne<{ id: string }>(
      "SELECT id FROM companies WHERE slug = 'empresa-indevida'",
    );
    expect(created).toBeNull();
  });

  /* ------------------------------------------------------------------------ */
  /* Provisionamento transacional e idempotente                               */
  /* ------------------------------------------------------------------------ */

  it("provisiona empresa completa, idempotente por slug e o admin loga com troca obrigatoria", async () => {
    // Segredo do titular na empresa modelo: nao pode vazar para a nova empresa.
    const ts = "2026-12-27T00:00:00.000Z";
    await env.DB.prepare(
      `INSERT INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'mail.relay_secret', 'segredo-do-titular', 'Segredo de teste', ?)
       ON CONFLICT(company_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
      .bind(DEFAULT_COMPANY_ID, ts)
      .run();

    // Conta antes para comparar os clones.
    const templateRoles = await queryAll<{ id: string; code: string }>(
      "SELECT id, code FROM roles WHERE company_id = ?",
      [DEFAULT_COMPANY_ID],
    );
    const templatePermissions = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM role_permissions rp
         JOIN roles r ON r.id = rp.role_id WHERE r.company_id = ?`,
      [DEFAULT_COMPANY_ID],
    );
    const templateSettingsKeys = await queryAll<{ key: string }>(
      "SELECT key FROM settings WHERE company_id = ?",
      [DEFAULT_COMPANY_ID],
    );
    const templateCounts = {
      uoms: await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM uoms WHERE company_id = ? AND deleted_at IS NULL", [DEFAULT_COMPANY_ID]),
      locationTypes: await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM location_types WHERE company_id = ? AND deleted_at IS NULL", [DEFAULT_COMPANY_ID]),
      ticketCategories: await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM ticket_categories WHERE company_id = ? AND deleted_at IS NULL", [DEFAULT_COMPANY_ID]),
      productCategories: await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM product_categories WHERE company_id = ? AND deleted_at IS NULL", [DEFAULT_COMPANY_ID]),
      assetCategories: await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM asset_categories WHERE company_id = ? AND deleted_at IS NULL", [DEFAULT_COMPANY_ID]),
      legalBases: await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM legal_bases WHERE company_id = ?", [DEFAULT_COMPANY_ID]),
      paymentMethods: await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM payment_methods WHERE company_id = ? AND deleted_at IS NULL", [DEFAULT_COMPANY_ID]),
    };

    const provisioned = await provisionGama(platform);
    expect(provisioned.temporaryPassword).toMatch(GAMA_TEMP_PREFIX);
    expect(provisioned.warehouseId).toBeTruthy();
    expect(provisioned.unitId).toBeTruthy();

    // Empresa criada.
    const company = await queryOne<{ id: string; slug: string; legal_name: string; trade_name: string; status: string }>(
      "SELECT id, slug, legal_name, trade_name, status FROM companies WHERE id = ?",
      [provisioned.companyId],
    );
    expect(company).toEqual({
      id: provisioned.companyId,
      slug: GAMA_SLUG,
      legal_name: "Gama Servicos LTDA",
      trade_name: "Empresa Gama",
      status: "active",
    });

    // Admin criado com troca obrigatoria e sem privilegio de plataforma.
    const adminRow = await queryOne<{
      company_id: string;
      role_id: string;
      must_change_password: number;
      is_platform_admin: number;
    }>(
      "SELECT company_id, role_id, must_change_password, is_platform_admin FROM users WHERE id = ?",
      [provisioned.adminUserId],
    );
    expect(adminRow).toEqual({
      company_id: provisioned.companyId,
      role_id: provisioned.adminRoleId,
      must_change_password: 0, // ja trocou a senha no helper
      is_platform_admin: 0,
    });
    // O status de troca obrigatoria existia no momento do provisionamento.
    const auditRow = await queryOne<{ after_json: string; actor_id: string; module: string }>(
      "SELECT after_json, actor_id, module FROM audit_log WHERE company_id = ? AND action = 'company.provision'",
      [provisioned.companyId],
    );
    assert(auditRow, "auditoria company.provision ausente");
    expect(auditRow.actor_id).toBe(PLATFORM_USER_ID);
    expect(auditRow.module).toBe("platform");
    const after = JSON.parse(auditRow.after_json) as { slug: string; adminEmail: string };
    expect(after.slug).toBe(GAMA_SLUG);
    expect(after.adminEmail).toBe(GAMA_ADMIN_EMAIL);

    // Settings clonados: identidade propria, segredos em branco, sem o titular.
    const settings = await queryAll<{ key: string; value: string }>(
      "SELECT key, value FROM settings WHERE company_id = ?",
      [provisioned.companyId],
    );
    const byKey = new Map(settings.map((row) => [row.key, row.value]));
    expect(byKey.get("company.name")).toBe("Empresa Gama");
    expect(byKey.get("company.trade_name")).toBe("Empresa Gama");
    expect(byKey.get("company.legal_name")).toBe("Gama Servicos LTDA");
    expect(byKey.get("company.timezone")).toBe("America/Manaus");
    expect(byKey.get("company.cnpj")).toBe("");
    expect(byKey.get("company.address")).toBe("");
    expect(byKey.get("company.phone")).toBe("");
    expect(byKey.get("company.email")).toBe("");
    expect(byKey.get("mail.relay_secret")).toBe("");
    expect([...byKey.values()].includes("Empresa Teste")).toBe(false);
    expect([...byKey.values()].includes("segredo-do-titular")).toBe(false);
    for (const { key } of templateSettingsKeys) {
      expect(byKey.has(key), `chave de setting ${key} deve existir na empresa nova`).toBe(true);
    }
    // O segredo do titular continua intacto na empresa padrao.
    const templateSecret = await queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE company_id = ? AND key = 'mail.relay_secret'",
      [DEFAULT_COMPANY_ID],
    );
    expect(templateSecret?.value).toBe("segredo-do-titular");

    // Perfis e permissoes clonados com IDs novos (mesma quantidade).
    const roles = await queryAll<{ id: string; code: string }>(
      "SELECT id, code FROM roles WHERE company_id = ?",
      [provisioned.companyId],
    );
    expect(roles.length).toBe(templateRoles.length);
    const templateRoleIds = new Set(templateRoles.map((row) => row.id));
    expect(roles.every((row) => !templateRoleIds.has(row.id))).toBe(true);
    expect(roles.some((row) => row.id === provisioned.adminRoleId && row.code === "admin")).toBe(true);
    const permissions = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM role_permissions rp
         JOIN roles r ON r.id = rp.role_id WHERE r.company_id = ?`,
      [provisioned.companyId],
    );
    expect(permissions?.total).toBe(templatePermissions?.total);

    // Estrutura inicial: unidade MATRIZ + almoxarifado padrao.
    const unitRow = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM units WHERE company_id = ? AND id = ?",
      [provisioned.companyId, provisioned.unitId],
    );
    expect(unitRow?.total).toBe(1);
    const warehouseRow = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM locations WHERE company_id = ? AND id = ? AND code = 'ALM-01'",
      [provisioned.companyId, provisioned.warehouseId],
    );
    expect(warehouseRow?.total).toBe(1);
    const refCounts = await Promise.all([
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM uoms WHERE company_id = ? AND deleted_at IS NULL", [provisioned.companyId]),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM location_types WHERE company_id = ? AND deleted_at IS NULL", [provisioned.companyId]),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM ticket_categories WHERE company_id = ? AND deleted_at IS NULL", [provisioned.companyId]),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM product_categories WHERE company_id = ? AND deleted_at IS NULL", [provisioned.companyId]),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM asset_categories WHERE company_id = ? AND deleted_at IS NULL", [provisioned.companyId]),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM legal_bases WHERE company_id = ?", [provisioned.companyId]),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM payment_methods WHERE company_id = ? AND deleted_at IS NULL", [provisioned.companyId]),
    ]);
    expect(refCounts.map((row) => row?.total ?? -1)).toEqual([
      templateCounts.uoms?.total,
      templateCounts.locationTypes?.total,
      templateCounts.ticketCategories?.total,
      templateCounts.productCategories?.total,
      templateCounts.assetCategories?.total,
      templateCounts.legalBases?.total,
      templateCounts.paymentMethods?.total,
    ]);

    // O admin provisionado usa a empresa de verdade: cria UOM, produto e chamado.
    const uom = await provisioned.api.post<{ id: string }>("/api/catalog/uoms", {
      code: "UNGAMA",
      name: "Unidade Gama",
    });
    expect(uom.status, JSON.stringify(uom.body)).toBe(201);
    const product = await provisioned.api.post<{ id: string }>("/api/catalog/products", {
      name: "Produto Gama",
      sku: "SKU-GAMA-31",
      uomId: uom.body.id,
      minQty: 0,
      tracksStock: true,
    });
    expect(product.status).toBe(201);
    const productRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM products WHERE id = ?",
      [product.body.id],
    );
    expect(productRow?.company_id).toBe(provisioned.companyId);

    const ticket = await provisioned.api.post<{ id: string; code: string }>("/api/tickets", {
      title: "Chamado da Empresa Gama",
    });
    expect(ticket.status).toBe(201);
    const ticketRow = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM tickets WHERE id = ?",
      [ticket.body.id],
    );
    expect(ticketRow?.company_id).toBe(provisioned.companyId);

    const me = await provisioned.api.get<{ app: { companyName: string | null } }>("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.app.companyName).toBe("Empresa Gama");

    // Idempotencia por slug: segunda chamada devolve a empresa existente sem
    // criar usuario, perfil ou nova senha.
    const provisionBody = {
      slug: "empresa-omega",
      name: "Empresa Omega",
      admin: { name: "Admin Omega", email: "admin@omega.test" },
    };
    const omegaFirst = await platform.api.post<{
      created: boolean;
      company: { id: string };
      temporaryPassword: string | null;
    }>("/api/platform/companies", provisionBody);
    assert(omegaFirst.status === 201, `provisionar Omega: ${omegaFirst.status} ${JSON.stringify(omegaFirst.body)}`);
    const omegaCompanyId = omegaFirst.body.company.id;
    const omegaTemp = omegaFirst.body.temporaryPassword;
    assert(omegaTemp, "senha temporaria da Omega ausente");

    const omegaAgain = await platform.api.post<{
      created: boolean;
      company: { id: string };
      admin: { id: string } | null;
      temporaryPassword: string | null;
    }>("/api/platform/companies", {
      slug: "empresa-omega",
      name: "Empresa Omega",
      admin: { name: "Outro Nome", email: "outro@omega.test" },
    });
    expect(omegaAgain.status).toBe(200);
    expect(omegaAgain.body.created).toBe(false);
    expect(omegaAgain.body.company.id).toBe(omegaCompanyId);
    expect(omegaAgain.body.admin).toBeNull();
    expect(omegaAgain.body.temporaryPassword).toBeNull();
    const omegaUsers = await queryAll<{ email: string; must_change_password: number }>(
      "SELECT email, must_change_password FROM users WHERE company_id = ?",
      [omegaCompanyId],
    );
    expect(omegaUsers).toEqual([{ email: "admin@omega.test", must_change_password: 1 }]);
    const omegaRoles = await queryAll<{ id: string }>(
      "SELECT id FROM roles WHERE company_id = ?",
      [omegaCompanyId],
    );
    expect(omegaRoles.length).toBe(templateRoles.length);
    const idempotentAudit = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM audit_log
        WHERE company_id = ? AND action = 'company.provision.idempotent'`,
      [PLATFORM_COMPANY_ID],
    );
    expect(idempotentAudit?.total).toBe(1);

    // Admin da Omega recem-provisionado: login OK, tenant bloqueado ate trocar.
    // Admin da Omega recem-provisionado: login OK, tenant bloqueado ate trocar.
    const omegaApi = new Api();
    const omegaLogin = await omegaApi.post<{ user: { mustChangePassword: boolean } }>(
      "/api/auth/login",
      { email: "admin@omega.test", password: omegaTemp },
    );
    expect(omegaLogin.status).toBe(200);
    expect(omegaLogin.body.user.mustChangePassword).toBe(true);
    const blocked = await omegaApi.get<{ error?: { code?: string } }>("/api/tickets");
    expect(blocked.status).toBe(403);
    expect(blocked.body.error?.code).toBe("PASSWORD_CHANGE_REQUIRED");

    // Default admin nao ve nada do provisionado.
    const crossTicket = await adminDefault.api.get(`/api/tickets/${ticket.body.id}`);
    expect(crossTicket.status).toBe(404);
  });

  it("provisionamento rejeita slug reservado, timezone invalido e e-mail ja existente", async () => {
    const reserved = await platform.api.post<{ error?: { code?: string } }>(
      "/api/platform/companies",
      {
        slug: "platform",
        name: "Outra Plataforma",
        admin: { name: "Admin", email: "platform@outra.test" },
      },
    );
    expect(reserved.status).toBe(409);
    expect(reserved.body.error?.code).toBe("CONFLICT");

    const timezone = await platform.api.post<{ error?: { code?: string } }>(
      "/api/platform/companies",
      {
        slug: "empresa-fuso",
        name: "Empresa Fuso",
        timezone: "Marte/Olimpo",
        admin: { name: "Admin Fuso", email: "admin@fuso.test" },
      },
    );
    expect(timezone.status).toBe(400);
    expect(timezone.body.error?.code).toBe("BAD_REQUEST");

    const duplicateEmail = await platform.api.post<{ error?: { code?: string } }>(
      "/api/platform/companies",
      {
        slug: "empresa-email",
        name: "Empresa Email",
        admin: { name: "Admin Email", email: adminDefault.email },
      },
    );
    expect(duplicateEmail.status).toBe(409);
    expect(duplicateEmail.body.error?.code).toBe("CONFLICT");
  });

  /* ------------------------------------------------------------------------ */
  /* Schema endurecido (0037)                                                 */
  /* ------------------------------------------------------------------------ */

  it("0037 deixou company_id NOT NULL em toda tabela de tenant e sem backups _bk_", async () => {
    const backups = await queryAll<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '%_bk_%'",
    );
    expect(backups).toEqual([]);

    const tables = await queryAll<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'",
    );
    const scoped: string[] = [];
    for (const { name } of tables) {
      const columns = await queryAll<{ name: string; notnull: number }>(
        `PRAGMA table_info("${name}")`,
      );
      const companyColumn = columns.find((column) => column.name === "company_id");
      if (!companyColumn) continue;
      scoped.push(name);
      expect(companyColumn.notnull, `${name}.company_id deve ser NOT NULL`).toBe(1);
    }
    // F1 (42 tabelas) + settings = 43 tabelas de tenant com company_id.
    expect(scoped.length).toBe(43);

    const userColumns = await queryAll<{ name: string; notnull: number; dflt_value: string | null }>(
      "PRAGMA table_info('users')",
    );
    const platformFlag = userColumns.find((column) => column.name === "is_platform_admin");
    expect(platformFlag).toMatchObject({ notnull: 1, dflt_value: "0" });

    const platformCompany = await queryOne<{ id: string; slug: string; status: string }>(
      "SELECT id, slug, status FROM companies WHERE id = ?",
      [PLATFORM_COMPANY_ID],
    );
    expect(platformCompany).toEqual({ id: PLATFORM_COMPANY_ID, slug: "platform", status: "active" });
    const platformRole = await queryOne<{ company_id: string; code: string }>(
      "SELECT company_id, code FROM roles WHERE id = 'role_platform_admin'",
    );
    expect(platformRole).toEqual({ company_id: PLATFORM_COMPANY_ID, code: "platform_admin" });

    // Nenhuma credencial de plataforma embutida na migration.
    const embedded = await queryAll<{ id: string }>(
      "SELECT id FROM users WHERE is_platform_admin = 1 AND id NOT IN (?)",
      [PLATFORM_USER_ID],
    );
    expect(embedded).toEqual([]);

    // INSERT sem company_id e rejeitado pelo NOT NULL (nao silenciosamente aceito).
    const ts = "2026-01-01T00:00:00.000Z";
    const unitError = await env.DB.prepare(
      `INSERT INTO units (id, name, code, created_at, updated_at) VALUES ('unit_sem_empresa', 'Sem', 'SEM', ?, ?)`,
    )
      .bind(ts, ts)
      .run()
      .then(() => null)
      .catch((error: unknown) => String(error));
    expect(unitError).toMatch(/NOT NULL/i);

    const userError = await env.DB.prepare(
      `INSERT INTO users (id, name, email, role_id, created_at, updated_at)
       VALUES ('user_sem_empresa', 'Sem', 'sem-empresa@facil.test', 'role_admin', ?, ?)`,
    )
      .bind(ts, ts)
      .run()
      .then(() => null)
      .catch((error: unknown) => String(error));
    expect(userError).toMatch(/NOT NULL/i);

    // Compatibilidade: settings legado sem company_id cai na empresa padrao.
    await env.DB.prepare(
      `INSERT INTO settings (key, value, description, updated_at) VALUES ('test.legacy', 'ok', NULL, ?)`,
    )
      .bind(ts)
      .run();
    const legacy = await queryOne<{ company_id: string }>(
      "SELECT company_id FROM settings WHERE key = 'test.legacy'",
    );
    expect(legacy?.company_id).toBe(DEFAULT_COMPANY_ID);
    await env.DB.prepare("DELETE FROM settings WHERE key = 'test.legacy'").run();
  });
});
