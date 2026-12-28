import type { Context } from "hono";
import type { AppEnv } from "./types";
import { insertStatement, updateStatement } from "./db";

/**
 * Isolamento multi-tenant (Fase F2).
 *
 * Regra unica (PLANO-SAAS 3.2): a empresa vem SEMPRE da sessao validada no
 * servidor (`users.company_id` resolvido em `resolveUser`). Nunca de header,
 * body, query string ou path informado pelo cliente.
 *
 * Fluxos publicos sem sessao (setup, intake por chave de servico, status de
 * instalacao) usam a empresa padrao criada pela migration 0035; os fluxos
 * publicos com token (acompanhamento de suporte) resolvem a empresa a partir
 * da propria linha do token.
 */
export const DEFAULT_COMPANY_ID = "cmp_corpservices";

/**
 * Empresa pseudo-tenant que abriga a conta de plataforma (D-84, migration 0037).
 * Nao e uma empresa cliente: existe apenas para dar `company_id` valido ao
 * super-admin, que nunca acessa dados de tenant.
 */
export const PLATFORM_COMPANY_ID = "cmp_platform";

/** Empresa da sessao autenticada. Ausencia de sessao e erro de programacao. */
export function tenantId(c: Context<AppEnv>): string {
  const user = c.get("user");
  if (!user) throw new Error("tenantId exige sessao autenticada.");
  return user.companyId;
}

/**
 * Empresa do contexto: a da sessao quando autenticado; a empresa padrao nos
 * fluxos publicos sem sessao (usada apenas para compor auditoria).
 */
export function companyOfContext(c: Context<AppEnv>): string {
  return c.get("user")?.companyId ?? DEFAULT_COMPANY_ID;
}

/** INSERT em tabela com `company_id`, forcando o tenant no proprio dado. */
export function tenantInsertStatement(
  db: D1Database,
  companyId: string,
  table: string,
  data: Record<string, unknown>,
): D1PreparedStatement {
  return insertStatement(db, table, { ...data, company_id: companyId });
}

/** UPDATE por id restrito ao tenant (`WHERE id = ? AND company_id = ?`). */
export function tenantUpdateStatement(
  db: D1Database,
  table: string,
  id: string,
  companyId: string,
  data: Record<string, unknown>,
): D1PreparedStatement {
  return updateStatement(db, table, id, data, companyId);
}
