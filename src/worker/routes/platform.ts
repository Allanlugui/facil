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
import { parseBody } from "../errors";
import { listCompanies, provisionCompany } from "../provisioning";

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

export default router;
