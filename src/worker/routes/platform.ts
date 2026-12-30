/**
 * Administração da plataforma (Fase F3, D-84).
 *
 * Acessível apenas à conta de plataforma (`users.is_platform_admin=1`, empresa
 * `cmp_platform`, perfil `platform_admin`). Essa conta gerencia empresas, mas
 * nunca lê nem escreve dados de empresa cliente: `requirePlatformAdmin` cobre
 * todo este router e `requireAuth` bloqueia a conta de plataforma nas rotas de
 * tenant.
 */
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { currentUser, requirePlatformAdmin } from "../auth";
import { clientInfo, recordAudit } from "../audit";
import { exportCompanyArchive } from "../company-export";
import { oneRow } from "../db";
import { badRequest, notFound, parseBody } from "../errors";
import { listCompanies, provisionCompany } from "../provisioning";
import { PLATFORM_COMPANY_ID } from "../tenant";
import { nowIso } from "../util";

const router = new Hono<AppEnv>();
router.use("*", requirePlatformAdmin);

/* -------------------------------------------------------------------------- */
/* Esquemas                                                                   */
/* -------------------------------------------------------------------------- */

const emailSchema = z.string().trim().toLowerCase().email("E-mail inválido.");

const createCompanyBody = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Informe um slug com pelo menos 3 caracteres.")
    .max(40, "O slug deve ter no máximo 40 caracteres.")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífen simples."),
  name: z.string().trim().min(2, "Informe o nome da empresa.").max(120),
  legalName: z.string().trim().max(160).nullish(),
  timezone: z.string().trim().max(60).nullish(),
  admin: z.object({
    name: z.string().trim().min(2, "Informe o nome do administrador.").max(120),
    email: emailSchema,
  }),
});

const companyStatusBody = z.object({
  status: z.enum(["active", "suspended"]),
});

interface CompanyRow {
  id: string;
  slug: string;
  legal_name: string;
  trade_name: string;
  status: string;
  plan: string;
}

async function findCompany(db: D1Database, id: string): Promise<CompanyRow | null> {
  return oneRow<CompanyRow>(
    db,
    `SELECT id, slug, legal_name, trade_name, status, plan FROM companies WHERE id = ?`,
    [id],
  );
}

/* -------------------------------------------------------------------------- */
/* Rotas                                                                      */
/* -------------------------------------------------------------------------- */

/** Lista empresas da plataforma (a empresa de plataforma aparece ao final). */
router.get("/companies", async (c) => {
  const companyId = currentUser(c).companyId;
  const companies = await listCompanies(c.env.DB);
  return c.json({ items: companies, platformCompanyId: companyId });
});

/**
 * Provisiona uma empresa cliente completa. Idempotente pelo `slug`: a segunda
 * chamada devolve a empresa existente com `created: false`, sem duplicar
 * usuário, perfil, configuração ou estrutura.
 */
router.post("/companies", async (c) => {
  const actor = currentUser(c);
  const body = await parseBody(c, createCompanyBody);
  const info = clientInfo(c);

  const result = await provisionCompany(
    c.env.DB,
    { id: actor.id, name: actor.name },
    {
      slug: body.slug,
      name: body.name,
      legalName: body.legalName,
      timezone: body.timezone,
      adminName: body.admin.name,
      adminEmail: body.admin.email,
    },
    info,
  );

  if (!result.created) {
    // A empresa já existia: o único efeito é a trilha de auditoria da tentativa.
    await recordAudit(c.env.DB, {
      companyId: info.companyId,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: "company.provision.idempotent",
      entityType: "company",
      entityId: result.company.id,
      after: { slug: result.company.slug, created: false },
      ip: info.ip,
      userAgent: info.userAgent,
    });
    return c.json(result, 200);
  }

  return c.json(result, 201);
});

/**
 * Suspende ou reativa uma empresa cliente (ciclo de desligamento, F6).
 *
 * Suspender bloqueia login e sessões existentes (`companies.status =
 * 'suspended'`) sem tocar em nenhum dado: a empresa continua íntegra para
 * reativação ou para a exportação/eliminação posteriores. A empresa de
 * plataforma nunca pode ser suspensa.
 */
router.patch("/companies/:id/status", async (c) => {
  const actor = currentUser(c);
  const companyId = c.req.param("id");
  const body = await parseBody(c, companyStatusBody);
  const company = await findCompany(c.env.DB, companyId);
  if (!company) throw notFound("Empresa não encontrada.");
  if (company.id === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não pode ser suspensa.");
  }

  const info = clientInfo(c);
  const ts = nowIso();
  if (company.status === body.status) {
    return c.json({
      company: { id: company.id, slug: company.slug, name: company.trade_name, status: company.status },
    });
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(`UPDATE companies SET status = ?, updated_at = ? WHERE id = ?`).bind(
      body.status,
      ts,
      company.id,
    ),
  ];
  if (body.status === "suspended") {
    // Invalida sessões ativas da empresa; os dados ficam intactos.
    statements.push(
      c.env.DB.prepare(
        `DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE company_id = ?)`,
      ).bind(company.id),
    );
  }
  await c.env.DB.batch(statements);

  await recordAudit(c.env.DB, {
    companyId: info.companyId,
    actor: { id: actor.id, name: actor.name },
    module: "platform",
    action: body.status === "suspended" ? "company.suspend" : "company.resume",
    entityType: "company",
    entityId: company.id,
    before: { status: company.status },
    after: { status: body.status },
    ip: info.ip,
    userAgent: info.userAgent,
  });

  return c.json({
    company: { id: company.id, slug: company.slug, name: company.trade_name, status: body.status },
  });
});

/**
 * Exportação completa de uma empresa cliente (dados + anexos) em ZIP.
 *
 * Exceção documentada à regra de a plataforma não ler dados de tenant: é uma
 * rotina de desligamento/LGPD, disparada pelo super-admin, somente-leitura,
 * auditada (`company.export`) e restrita à empresa indicada. Ver
 * `docs/RETENCAO-LGPD.md`.
 */
router.get("/companies/:id/export", async (c) => {
  const actor = currentUser(c);
  const companyId = c.req.param("id");
  const company = await findCompany(c.env.DB, companyId);
  if (!company) throw notFound("Empresa não encontrada.");
  if (company.id === PLATFORM_COMPANY_ID) {
    throw badRequest("A empresa de plataforma não possui dados exportáveis.");
  }

  const bucket = (c.env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS ?? null;
  const generatedAt = nowIso();
  const result = await exportCompanyArchive(
    c.env.DB,
    bucket,
    {
      id: company.id,
      slug: company.slug,
      tradeName: company.trade_name,
      status: company.status,
      plan: company.plan,
    },
    generatedAt,
  );

  const info = clientInfo(c);
  await recordAudit(c.env.DB, {
    companyId: info.companyId,
    actor: { id: actor.id, name: actor.name },
    module: "platform",
    action: "company.export",
    entityType: "company",
    entityId: company.id,
    after: {
      slug: company.slug,
      tables: Object.keys(result.tableCounts).length,
      attachmentFiles: result.attachmentFiles,
      r2Objects: result.r2Objects,
      bytes: result.bytes.byteLength,
    },
    ip: info.ip,
    userAgent: info.userAgent,
  });

  return new Response(result.bytes, {
    headers: {
      "content-type": "application/zip",
      "content-length": String(result.bytes.byteLength),
      "content-disposition": `attachment; filename="${result.fileName}"`,
      "cache-control": "private, no-store",
    },
  });
});

export default router;
