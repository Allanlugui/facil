/**
 * E-mails do canal "Suporte Facil" (plataforma) — Fase 2, ajustes pós-teste.
 *
 * Dois kinds com prefixo `platform_` (a entrega usa a configuracao `mail.*` de
 * `cmp_platform`, ver `mailer.ts`; a caixa de saida e o retry do tenant nao
 * listam esses kinds):
 *   - `platform_operator_notify`: equipe da plataforma (responsavel quando
 *     houver, senao todos os operadores ativos owner/admin/support);
 *   - `platform_customer_notify`: administrador solicitante do tenant.
 *
 * Corpo curto e sem copiar a mensagem do cliente: sempre protocolo `FAC-...`,
 * nome da empresa, descricao do evento e link de retorno (Painel
 * `/comunicacao/:id` para a equipe; Facil `/ajuda/:id` para o admin).
 */
import { allRows, oneRow } from "./db";
import { PLATFORM_COMPANY_ID } from "./tenant";
import { queueEmail } from "./mailer";

export const PLATFORM_OPERATOR_MAIL_KIND = "platform_operator_notify";
export const PLATFORM_CUSTOMER_MAIL_KIND = "platform_customer_notify";

export interface PlatformMailContext {
  tenantCompanyId: string;
  requestId: string;
  code: string;
  protocol: string | null;
  companyName: string;
  origin: string;
}

export interface QueuedPlatformMail {
  statements: D1PreparedStatement[];
  ids: string[];
}

export async function companyDisplayName(db: D1Database, companyId: string): Promise<string> {
  const row = await oneRow<{ trade_name: string | null }>(
    db,
    `SELECT trade_name FROM companies WHERE id = ?`,
    [companyId],
  );
  return row?.trade_name?.trim() || companyId;
}

/** Operador responsavel ativo apto a responder; senao, todos os operadores ativos. */
export async function platformOperatorEmailsFor(
  db: D1Database,
  assigneeId?: string | null,
): Promise<string[]> {
  if (assigneeId) {
    const assignee = await oneRow<{ email: string }>(
      db,
      `SELECT u.email
         FROM users u JOIN roles r ON r.id = u.role_id
        WHERE u.id = ? AND u.company_id = ? AND u.is_platform_admin = 1 AND u.is_active = 1
          AND r.code IN ('platform_owner','platform_admin','platform_support')`,
      [assigneeId, PLATFORM_COMPANY_ID],
    );
    if (assignee?.email) return [assignee.email];
  }
  const rows = await allRows<{ email: string }>(
    db,
    `SELECT DISTINCT u.email
       FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.company_id = ? AND u.is_platform_admin = 1 AND u.is_active = 1
        AND r.code IN ('platform_owner','platform_admin','platform_support')
      ORDER BY u.email`,
    [PLATFORM_COMPANY_ID],
  );
  return rows.map((row) => row.email);
}

/**
 * Assunto padronizado e enxuto (entregabilidade): `[Facil] FAC-... — <evento>`.
 * Sem código `SUP-` repetido, sem emoji, sem urgência/marketing.
 */
function mailSubject(ctx: PlatformMailContext, tail: string): string {
  const id = ctx.protocol || ctx.code;
  return `[Facil] ${id} — ${tail}`;
}

function protocolLine(ctx: PlatformMailContext): string {
  return `Protocolo: ${ctx.protocol || ctx.code}`;
}

/** Evento para a equipe da plataforma; destino = responsavel (se houver) ou todos. */
export async function queuePlatformOperatorEvent(
  db: D1Database,
  ctx: PlatformMailContext,
  input: { assigneeId?: string | null; subjectTail: string; line: string },
): Promise<QueuedPlatformMail> {
  const emails = await platformOperatorEmailsFor(db, input.assigneeId);
  const queued = emails.map((email) =>
    queueEmail(db, ctx.tenantCompanyId, {
      to: email,
      subject: mailSubject(ctx, input.subjectTail),
      // Texto puro curto: protocolo em linha propria, no maximo UM link, sem markdown.
      body: [
        protocolLine(ctx),
        ``,
        input.line,
        ``,
        `Atenda no Painel: ${ctx.origin}/comunicacao/${ctx.requestId}`,
        ``,
        `Equipe Facil`,
      ].join("\n"),
      kind: PLATFORM_OPERATOR_MAIL_KIND,
      relatedId: ctx.requestId,
    }),
  );
  return {
    statements: queued.map((item) => item.statement),
    ids: queued.map((item) => item.id),
  };
}

/** Evento para o administrador solicitante (dentro do Facil, aba Suporte Facil). */
export function queuePlatformRequesterEvent(
  db: D1Database,
  ctx: PlatformMailContext,
  input: { requesterName: string; requesterEmail: string; subjectTail: string; line: string },
): QueuedPlatformMail {
  const statement = queueEmail(db, ctx.tenantCompanyId, {
    to: input.requesterEmail,
    subject: mailSubject(ctx, input.subjectTail),
    body: [
      `Olá, ${input.requesterName}.`,
      ``,
      input.line,
      ``,
      protocolLine(ctx),
      `Empresa: ${ctx.companyName}`,
      ``,
      `Acesse no Facil: ${ctx.origin}/ajuda/${ctx.requestId}`,
      ``,
      `Equipe Facil`,
    ].join("\n"),
    kind: PLATFORM_CUSTOMER_MAIL_KIND,
    relatedId: ctx.requestId,
  });
  return { statements: [statement.statement], ids: [statement.id] };
}
