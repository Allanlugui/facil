/**
 * Provisão transacional de empresa cliente (Fase F3 — revisada na 0.31.0).
 *
 * Decisão do titular (30/12/2026): a empresa nasce MÍNIMA e o administrador
 * configura o resto pelo assistente de primeira configuração
 * (`/configuracao-inicial`) ou depois, dentro do sistema.
 *
 * A única chamada cria:
 *   - linha em `companies` (slug único; idempotente por slug);
 *   - `settings` apenas com a identidade institucional `company.*`
 *     (sem credenciais, sem e-mail, sem estoque/consumo, sem marca — a
 *     ausência de `stock.allow_negative` cai no padrão seguro da trigger);
 *   - UM perfil: `admin` (`code = 'admin'`, nome "Administrador do sistema")
 *     com TODAS as permissões do catálogo (`ALL_PERMISSION_CODES`);
 *   - primeiro administrador com senha temporária e troca obrigatória;
 *   - trilha de auditoria gravada com o `company_id` da nova empresa.
 *
 * NÃO semeia os demais perfis, unidades/locais, categorias, UOMs, formas de
 * pagamento nem bases legais — são opcionais no assistente inicial.
 */
import { ALL_PERMISSION_CODES } from "@shared/permissions";
import type { AuditMeta } from "./audit";
import { auditStatement } from "./audit";
import { allRows, oneRow } from "./db";
import { badRequest, conflict } from "./errors";
import { PLATFORM_COMPANY_ID } from "./tenant";
import { hashPassword, nowIso, randomToken, uuid } from "./util";

/** Slugs que não podem ser provisionados como empresa cliente. */
const RESERVED_SLUGS = new Set(["platform"]);

const COMPANY_SETTING_DESCRIPTIONS: Record<string, string> = {
  "company.name": "Nome exibido no topo da aplicação",
  "company.timezone": "Fuso horário de apresentação",
  "company.legal_name": "Razão social da empresa/instituição (documentos)",
  "company.trade_name": "Nome fantasia (documentos)",
  "company.cnpj": "CNPJ da empresa/instituição (documentos)",
  "company.address": "Endereço institucional (documentos)",
  "company.phone": "Telefone institucional (documentos)",
  "company.email": "E-mail institucional (documentos)",
};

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
  const adminRoleId = uuid();
  const adminUserId = uuid();
  const temporaryPassword = `Fl-${randomToken(9)}`;
  const password = await hashPassword(temporaryPassword);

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

  /* 2) Configurações mínimas: só a identidade institucional (company.*) ---- */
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
  const settingRows = Object.entries(identityValues).map(([key, value]) => [
    companyId,
    key,
    value,
    COMPANY_SETTING_DESCRIPTIONS[key] ?? null,
    ts,
  ]);
  statements.push(
    ...multiInsert(db, "settings", ["company_id", "key", "value", "description", "updated_at"], settingRows),
  );

  /* 3) Único perfil: Administrador do sistema com TODAS as permissões ------ */
  statements.push(
    db
      .prepare(
        `INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
         VALUES (?, ?, 'Administrador do sistema', 'admin', 'Acesso total ao sistema.', 1, 1, ?, ?)`,
      )
      .bind(adminRoleId, companyId, ts, ts),
  );
  statements.push(
    ...multiInsert(
      db,
      "role_permissions",
      ["role_id", "permission_code"],
      ALL_PERMISSION_CODES.map((code) => [adminRoleId, code]),
    ),
  );

  /* 4) Primeiro administrador (troca de senha obrigatória) ------------------ */
  statements.push(
    db
      .prepare(
        `INSERT INTO users
           (id, company_id, name, email, password_hash, password_salt, password_iterations,
            role_id, unit_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, 1, 0, ?, ?)`,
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
        ts,
        ts,
      ),
  );

  /* 5) Auditoria na empresa criada ------------------------------------------ */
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
        roles: 1,
        permissions: ALL_PERMISSION_CODES.length,
        settings: settingRows.length,
        minimalProvision: true,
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
      roleIds: [adminRoleId],
      unitId: null,
      warehouseId: null,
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
    activeUsers: row.active_users,
  }));
}
