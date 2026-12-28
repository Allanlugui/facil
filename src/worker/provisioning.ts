/**
 * Provisão transacional de empresa cliente (Fase F3 - SaaS multi-tenant).
 *
 * Uma única chamada cria tudo o que uma empresa nova precisa para operar:
 *   - linha em `companies` (slug único; idempotente por slug);
 *   - configurações padrão clonadas da empresa padrão, sem credenciais nem
 *     identidade institucional do titular;
 *   - perfis e permissões clonados da empresa padrão (perfis com IDs novos);
 *   - dados de referência padrão (categorias, tipos de local, UOms, bases
 *     legais e formas de pagamento);
 *   - estrutura inicial mínima (unidade + almoxarifado) para uso imediato;
 *   - primeiro administrador com senha temporária e troca obrigatória;
 *   - trilha de auditoria gravada com o `company_id` da nova empresa.
 *
 * Tudo entra em um único `db.batch` (transação): ou a empresa nasce completa,
 * ou nada é gravado. Os inserts usam múltiplas linhas por comando para ficar
 * bem abaixo do limite de parâmetros/consultas do D1.
 */
import type { AuditMeta } from "./audit";
import { auditStatement } from "./audit";
import { allRows, oneRow } from "./db";
import { badRequest, conflict } from "./errors";
import { DEFAULT_COMPANY_ID, PLATFORM_COMPANY_ID } from "./tenant";
import { hashPassword, nowIso, randomToken, uuid } from "./util";

/** Empresa dona do modelo de dados clonado (criada pela migration 0035). */
const TEMPLATE_COMPANY_ID = DEFAULT_COMPANY_ID;

/** Slugs que não podem ser provisionados como empresa cliente. */
const RESERVED_SLUGS = new Set(["platform"]);

/** Configurações que nunca são copiadas entre empresas. */
const SECRET_SETTING_KEYS = new Set([
  "mail.api_key",
  "mail.gmail_app_password",
  "mail.relay_secret",
  "captcha.secret_key",
]);

/** Identidade institucional: definida por empresa, nunca clonada do titular. */
const COMPANY_IDENTITY_KEYS = new Set([
  "company.name",
  "company.timezone",
  "company.legal_name",
  "company.trade_name",
  "company.cnpj",
  "company.address",
  "company.phone",
  "company.email",
]);

export interface ProvisionCompanyInput {
  slug: string;
  name: string;
  legalName?: string | null;
  timezone?: string | null;
  adminName: string;
  adminEmail: string;
}

export interface ProvisionCompanyIds {
  companyId: string;
  adminRoleId: string | null;
  adminUserId: string | null;
  roleIds: string[];
  unitId: string | null;
  warehouseId: string | null;
}

export interface ProvisionCompanyResult {
  created: boolean;
  company: { id: string; slug: string; name: string; status: string };
  admin: { id: string; email: string } | null;
  /** Devolvida UMA ÚNICA VEZ (sem serviço de e-mail); troca obrigatória no 1º acesso. */
  temporaryPassword: string | null;
  ids: ProvisionCompanyIds;
}

interface CompanyRow {
  id: string;
  slug: string;
  trade_name: string;
  status: string;
}

interface RoleRow {
  id: string;
  name: string;
  code: string;
  description: string | null;
  is_system: number;
  is_active: number;
}

interface SettingRow {
  key: string;
  value: string;
  description: string | null;
}

interface RolePermissionRow {
  role_id: string;
  permission_code: string;
}

interface UomRow {
  id: string;
  code: string;
  name: string;
  allows_decimal: number;
  is_active: number;
}

interface LocationTypeRow {
  id: string;
  name: string;
  code: string;
  description: string | null;
  sort_order: number;
  is_active: number;
  deleted_at: string | null;
}

interface TicketCategoryRow {
  id: string;
  name: string;
  code: string;
  default_kind: string;
  description: string | null;
  sort_order: number;
  is_active: number;
}

interface ProductCategoryRow {
  id: string;
  name: string;
  parent_id: string | null;
  description: string | null;
  sort_order: number;
  is_active: number;
  deleted_at: string | null;
}

interface AssetCategoryRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: number;
  deleted_at: string | null;
}

interface LegalBaseRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  article_ref: string | null;
  is_active: number;
}

interface PaymentMethodRow {
  id: string;
  code: string;
  name: string;
  requires_authorization: number;
  requires_quote: number;
  is_active: number;
  sort_order: number;
  notes: string | null;
  deleted_at: string | null;
}

/** Máximo de parâmetros por comando (o limite do D1 é 100). */
const MAX_BOUND_PARAMS = 90;

/**
 * Monta INSERT multi-linha em chunks que respeitam o limite de parâmetros.
 * Nomes de tabela/coluna são constantes do código, nunca entrada do usuário.
 */
function multiInsert(
  db: D1Database,
  table: string,
  columns: string[],
  rows: unknown[][],
): D1PreparedStatement[] {
  if (rows.length === 0) return [];
  const chunkSize = Math.max(1, Math.floor(MAX_BOUND_PARAMS / columns.length));
  const statements: D1PreparedStatement[] = [];
  for (let start = 0; start < rows.length; start += chunkSize) {
    const chunk = rows.slice(start, start + chunkSize);
    const tuple = `(${columns.map(() => "?").join(", ")})`;
    const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${chunk.map(() => tuple).join(", ")}`;
    statements.push(db.prepare(sql).bind(...chunk.flat()));
  }
  return statements;
}

function assertIanaTimeZone(value: string): void {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value });
  } catch {
    throw badRequest(`O fuso horário "${value}" não é um identificador IANA válido.`, {
      example: "America/Sao_Paulo",
    });
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function existingResult(row: CompanyRow): ProvisionCompanyResult {
  return {
    created: false,
    company: { id: row.id, slug: row.slug, name: row.trade_name, status: row.status },
    admin: null,
    temporaryPassword: null,
    ids: {
      companyId: row.id,
      adminRoleId: null,
      adminUserId: null,
      roleIds: [],
      unitId: null,
      warehouseId: null,
    },
  };
}

/**
 * Cria a empresa cliente de forma idempotente pelo `slug`.
 *
 * Segunda chamada com o mesmo slug devolve a empresa existente com
 * `created: false` e não cria usuário, perfil nem configuração duplicados.
 */
export async function provisionCompany(
  db: D1Database,
  actor: { id: string; name: string },
  input: ProvisionCompanyInput,
  meta: AuditMeta,
): Promise<ProvisionCompanyResult> {
  const slug = input.slug.trim().toLowerCase();
  const name = input.name.trim();
  const adminName = input.adminName.trim();
  const adminEmail = normalizeEmail(input.adminEmail);
  const timezone = input.timezone?.trim() || "America/Sao_Paulo";

  if (RESERVED_SLUGS.has(slug)) {
    throw conflict("Este slug é reservado para a plataforma.");
  }
  assertIanaTimeZone(timezone);

  const existing = await oneRow<CompanyRow>(
    db,
    `SELECT id, slug, trade_name, status FROM companies WHERE slug = ?`,
    [slug],
  );
  if (existing) return existingResult(existing);

  const duplicateEmail = await oneRow<{ id: string }>(db, `SELECT id FROM users WHERE email = ?`, [
    adminEmail,
  ]);
  if (duplicateEmail) {
    throw conflict("Já existe um usuário com este e-mail.");
  }

  const ts = nowIso();
  const companyId = `cmp_${uuid()}`;

  // Leituras do modelo (empresa padrão) em paralelo: são independentes entre si.
  const [
    roles,
    rolePermissions,
    settings,
    uoms,
    locationTypes,
    ticketCategories,
    productCategories,
    assetCategories,
    legalBases,
    paymentMethods,
  ] = await Promise.all([
    allRows<RoleRow>(
      db,
      `SELECT id, name, code, description, is_system, is_active
         FROM roles WHERE company_id = ? ORDER BY id`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<RolePermissionRow>(
      db,
      `SELECT rp.role_id, rp.permission_code
         FROM role_permissions rp
         JOIN roles r ON r.id = rp.role_id
        WHERE r.company_id = ?`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<SettingRow>(
      db,
      `SELECT key, value, description FROM settings WHERE company_id = ? ORDER BY key`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<UomRow>(
      db,
      `SELECT id, code, name, allows_decimal, is_active
         FROM uoms WHERE company_id = ? AND deleted_at IS NULL ORDER BY created_at, id`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<LocationTypeRow>(
      db,
      `SELECT id, name, code, description, sort_order, is_active, deleted_at
         FROM location_types WHERE company_id = ? AND deleted_at IS NULL ORDER BY sort_order, id`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<TicketCategoryRow>(
      db,
      `SELECT id, name, code, default_kind, description, sort_order, is_active
         FROM ticket_categories WHERE company_id = ? AND deleted_at IS NULL ORDER BY sort_order, id`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<ProductCategoryRow>(
      db,
      `SELECT id, name, parent_id, description, sort_order, is_active, deleted_at
         FROM product_categories WHERE company_id = ? AND deleted_at IS NULL ORDER BY sort_order, id`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<AssetCategoryRow>(
      db,
      `SELECT id, code, name, description, sort_order, is_active, deleted_at
         FROM asset_categories WHERE company_id = ? AND deleted_at IS NULL ORDER BY sort_order, id`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<LegalBaseRow>(
      db,
      `SELECT id, code, name, description, article_ref, is_active
         FROM legal_bases WHERE company_id = ? ORDER BY id`,
      [TEMPLATE_COMPANY_ID],
    ),
    allRows<PaymentMethodRow>(
      db,
      `SELECT id, code, name, requires_authorization, requires_quote, is_active, sort_order, notes, deleted_at
         FROM payment_methods WHERE company_id = ? AND deleted_at IS NULL ORDER BY sort_order, id`,
      [TEMPLATE_COMPANY_ID],
    ),
  ]);

  const adminTemplate = roles.find((role) => role.code === "admin");
  if (!adminTemplate) {
    throw new Error("Perfil administrador não encontrado na empresa modelo.");
  }

  const statements: D1PreparedStatement[] = [];

  /* 1) Empresa ------------------------------------------------------------- */
  statements.push(
    db
      .prepare(
        `INSERT INTO companies (id, slug, legal_name, trade_name, cnpj, status, plan, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, 'active', 'standard', ?, ?)`,
      )
      .bind(companyId, slug, input.legalName?.trim() || name, name, ts, ts),
  );

  /* 2) Configurações padrão (sem segredos nem identidade do titular) -------- */
  const settingDescription = new Map(settings.map((row) => [row.key, row.description]));
  const settingRows: unknown[][] = [];
  for (const row of settings) {
    if (COMPANY_IDENTITY_KEYS.has(row.key)) continue;
    const value = SECRET_SETTING_KEYS.has(row.key) ? "" : row.value;
    settingRows.push([companyId, row.key, value, row.description, ts]);
  }
  const identityValues: Record<string, string> = {
    "company.name": name,
    "company.timezone": timezone,
    "company.legal_name": input.legalName?.trim() || name,
    "company.trade_name": name,
    "company.cnpj": "",
    "company.address": "",
    "company.phone": "",
    "company.email": "",
  };
  for (const [key, value] of Object.entries(identityValues)) {
    settingRows.push([companyId, key, value, settingDescription.get(key) ?? null, ts]);
  }
  // Também cria segredos vazios ausentes no modelo para a chave existir na empresa.
  for (const secretKey of SECRET_SETTING_KEYS) {
    if (settings.some((row) => row.key === secretKey)) continue;
    settingRows.push([companyId, secretKey, "", settingDescription.get(secretKey) ?? null, ts]);
  }
  statements.push(
    ...multiInsert(db, "settings", ["company_id", "key", "value", "description", "updated_at"], settingRows),
  );

  /* 3) Perfis e permissões (clonados com IDs novos) ------------------------- */
  const newRoleIdByOldId = new Map<string, string>();
  let adminRoleId: string | null = null;
  const roleRows: unknown[][] = [];
  for (const role of roles) {
    const newId = uuid();
    newRoleIdByOldId.set(role.id, newId);
    if (role.code === "admin") adminRoleId = newId;
    roleRows.push([
      newId,
      companyId,
      role.name,
      role.code,
      role.description,
      role.is_system,
      role.is_active,
      ts,
      ts,
    ]);
  }
  statements.push(
    ...multiInsert(
      db,
      "roles",
      ["id", "company_id", "name", "code", "description", "is_system", "is_active", "created_at", "updated_at"],
      roleRows,
    ),
  );

  const rolePermissionRows: unknown[][] = [];
  for (const rp of rolePermissions) {
    const newRoleId = newRoleIdByOldId.get(rp.role_id);
    if (!newRoleId) continue;
    rolePermissionRows.push([newRoleId, rp.permission_code]);
  }
  statements.push(...multiInsert(db, "role_permissions", ["role_id", "permission_code"], rolePermissionRows));

  /* 4) Dados de referência padrão ------------------------------------------ */
  const newUomIds = new Map<string, string>();
  statements.push(
    ...multiInsert(
      db,
      "uoms",
      ["id", "company_id", "code", "name", "allows_decimal", "is_active", "created_at"],
      uoms.map((row) => {
        const id = uuid();
        newUomIds.set(row.id, id);
        return [id, companyId, row.code, row.name, row.allows_decimal, row.is_active, ts];
      }),
    ),
  );

  const newLocationTypeIds = new Map<string, string>();
  let warehouseTypeId: string | null = null;
  statements.push(
    ...multiInsert(
      db,
      "location_types",
      [
        "id",
        "company_id",
        "name",
        "code",
        "description",
        "sort_order",
        "is_active",
        "created_at",
        "updated_at",
      ],
      locationTypes.map((row) => {
        const id = uuid();
        newLocationTypeIds.set(row.id, id);
        if (row.code === "almoxarifado") warehouseTypeId = id;
        return [
          id,
          companyId,
          row.name,
          row.code,
          row.description,
          row.sort_order,
          row.is_active,
          ts,
          ts,
        ];
      }),
    ),
  );

  statements.push(
    ...multiInsert(
      db,
      "ticket_categories",
      [
        "id",
        "company_id",
        "name",
        "code",
        "default_kind",
        "description",
        "sort_order",
        "is_active",
        "created_at",
        "updated_at",
      ],
      ticketCategories.map((row) => [
        uuid(),
        companyId,
        row.name,
        row.code,
        row.default_kind,
        row.description,
        row.sort_order,
        row.is_active,
        ts,
        ts,
      ]),
    ),
  );

  // Categorias de produto podem ter hierarquia (parent_id): mapeia em duas passadas.
  const newProductCategoryIds = new Map<string, string>();
  for (const row of productCategories) newProductCategoryIds.set(row.id, uuid());
  statements.push(
    ...multiInsert(
      db,
      "product_categories",
      [
        "id",
        "company_id",
        "name",
        "parent_id",
        "description",
        "sort_order",
        "is_active",
        "created_at",
        "updated_at",
      ],
      productCategories.map((row) => [
        newProductCategoryIds.get(row.id)!,
        companyId,
        row.name,
        row.parent_id ? (newProductCategoryIds.get(row.parent_id) ?? null) : null,
        row.description,
        row.sort_order,
        row.is_active,
        ts,
        ts,
      ]),
    ),
  );

  statements.push(
    ...multiInsert(
      db,
      "asset_categories",
      ["id", "company_id", "code", "name", "description", "sort_order", "is_active", "created_at", "updated_at"],
      assetCategories.map((row) => [
        uuid(),
        companyId,
        row.code,
        row.name,
        row.description,
        row.sort_order,
        row.is_active,
        ts,
        ts,
      ]),
    ),
  );

  statements.push(
    ...multiInsert(
      db,
      "legal_bases",
      ["id", "company_id", "code", "name", "description", "article_ref", "is_active", "created_at", "updated_at"],
      legalBases.map((row) => [
        uuid(),
        companyId,
        row.code,
        row.name,
        row.description,
        row.article_ref,
        row.is_active,
        ts,
        ts,
      ]),
    ),
  );

  statements.push(
    ...multiInsert(
      db,
      "payment_methods",
      [
        "id",
        "company_id",
        "code",
        "name",
        "requires_authorization",
        "requires_quote",
        "is_active",
        "sort_order",
        "notes",
        "created_at",
        "updated_at",
      ],
      paymentMethods.map((row) => [
        uuid(),
        companyId,
        row.code,
        row.name,
        row.requires_authorization,
        row.requires_quote,
        row.is_active,
        row.sort_order,
        row.notes,
        ts,
        ts,
      ]),
    ),
  );

  /* 5) Estrutura inicial mínima: unidade + almoxarifado --------------------- */
  const unitId = uuid();
  let warehouseId: string | null = null;
  statements.push(
    db
      .prepare(
        `INSERT INTO units (id, company_id, name, code, notes, is_active, created_at, updated_at)
         VALUES (?, ?, ?, 'MATRIZ', 'Unidade criada no provisionamento da empresa.', 1, ?, ?)`,
      )
      .bind(unitId, companyId, `${name} - Matriz`, ts, ts),
  );
  if (warehouseTypeId) {
    warehouseId = uuid();
    statements.push(
      db
        .prepare(
          `INSERT INTO locations
             (id, company_id, unit_id, parent_id, type_id, name, code, path, notes, is_active, created_at, updated_at)
           VALUES (?, ?, ?, NULL, ?, 'Almoxarifado Central', 'ALM-01', 'Almoxarifado Central',
                   'Local de estoque criado no provisionamento da empresa.', 1, ?, ?)`,
        )
        .bind(warehouseId, companyId, unitId, warehouseTypeId, ts, ts),
    );
  }

  /* 6) Primeiro administrador (troca de senha obrigatória) ------------------ */
  const temporaryPassword = `Fl-${randomToken(9)}`;
  const password = await hashPassword(temporaryPassword);
  const adminUserId = uuid();
  statements.push(
    db
      .prepare(
        `INSERT INTO users
           (id, company_id, name, email, password_hash, password_salt, password_iterations,
            role_id, unit_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 0, ?, ?)`,
      )
      .bind(
        adminUserId,
        companyId,
        adminName,
        adminEmail,
        password.hash,
        password.salt,
        password.iterations,
        adminRoleId,
        unitId,
        ts,
        ts,
      ),
  );

  /* 7) Auditoria na empresa criada ----------------------------------------- */
  statements.push(
    auditStatement(db, {
      companyId,
      actor,
      module: "platform",
      action: "company.provision",
      entityType: "company",
      entityId: companyId,
      after: {
        slug,
        name,
        adminEmail,
        adminUserId,
        adminRoleId,
        clonedRoles: roles.length,
        clonedPermissions: rolePermissionRows.length,
        clonedSettings: settingRows.length,
        reference: {
          uoms: uoms.length,
          locationTypes: locationTypes.length,
          ticketCategories: ticketCategories.length,
          productCategories: productCategories.length,
          assetCategories: assetCategories.length,
          legalBases: legalBases.length,
          paymentMethods: paymentMethods.length,
        },
        starterStructure: { unitId, warehouseId },
      },
      ip: meta.ip,
      userAgent: meta.userAgent,
    }),
  );

  try {
    await db.batch(statements);
  } catch (error) {
    // Corrida no mesmo slug: outra chamada venceu o UNIQUE de companies.slug.
    const raced = await oneRow<CompanyRow>(
      db,
      `SELECT id, slug, trade_name, status FROM companies WHERE slug = ?`,
      [slug],
    );
    if (raced) return existingResult(raced);
    throw error;
  }

  return {
    created: true,
    company: { id: companyId, slug, name, status: "active" },
    admin: { id: adminUserId, email: adminEmail },
    temporaryPassword,
    ids: {
      companyId,
      adminRoleId,
      adminUserId,
      roleIds: [...newRoleIdByOldId.values()],
      unitId,
      warehouseId,
    },
  };
}

/** Garante que o slug não é de uma empresa já existente fora do fluxo padrão. */
export async function findCompanyBySlug(
  db: D1Database,
  slug: string,
): Promise<{ id: string; slug: string; name: string; status: string } | null> {
  const row = await oneRow<CompanyRow>(
    db,
    `SELECT id, slug, trade_name, status FROM companies WHERE slug = ?`,
    [slug.trim().toLowerCase()],
  );
  return row ? { id: row.id, slug: row.slug, name: row.trade_name, status: row.status } : null;
}

/** Lista empresas da plataforma com contagem de usuários em uma única query. */
export async function listCompanies(db: D1Database): Promise<
  {
    id: string;
    slug: string;
    legalName: string;
    tradeName: string;
    status: string;
    plan: string;
    createdAt: string;
    activeUsers: number;
  }[]
> {
  const rows = await allRows<{
    id: string;
    slug: string;
    legal_name: string;
    trade_name: string;
    status: string;
    plan: string;
    created_at: string;
    active_users: number;
  }>(
    db,
    `SELECT c.id, c.slug, c.legal_name, c.trade_name, c.status, c.plan, c.created_at,
            (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id AND u.is_active = 1) AS active_users
       FROM companies c
      ORDER BY CASE WHEN c.id = ? THEN 1 ELSE 0 END, c.created_at, c.id`,
    [PLATFORM_COMPANY_ID],
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    legalName: row.legal_name,
    tradeName: row.trade_name,
    status: row.status,
    plan: row.plan,
    createdAt: row.created_at,
    activeUsers: Number(row.active_users),
  }));
}
