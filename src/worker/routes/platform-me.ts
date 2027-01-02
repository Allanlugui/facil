/**
 * Autoatendimento do operador da plataforma logado (`/api/platform/me/*`).
 *
 * `POST /change-password` valida a senha atual contra o hash, aplica a mesma
 * política de senha do login, revoga as OUTRAS sessões do operador no Facil
 * (a sessão atual só é encerrada pelo Painel, que exige novo login) e audita
 * em `cmp_platform` sem registrar senhas. Diferente de `/api/auth/change-password`,
 * não recria cookie de sessão nem toca em dados de empresa cliente.
 */
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { assertPasswordNotFromEmail, currentUser } from "../auth";
import { auditStatement, clientInfo } from "../audit";
import { badRequest, parseBody, unauthorized } from "../errors";
import { PLATFORM_COMPANY_ID } from "../tenant";
import { hashPassword, nowIso, sha256Hex, verifyPassword } from "../util";

const router = new Hono<AppEnv>();

const PASSWORD_MIN = 10;

const changePasswordBody = z.object({
  currentPassword: z.string().min(1, "Informe a senha atual.").max(200, "Senha muito longa."),
  newPassword: z
    .string()
    .min(PASSWORD_MIN, `A senha deve ter ao menos ${PASSWORD_MIN} caracteres.`)
    .max(200, "Senha muito longa."),
});

router.post("/change-password", async (c) => {
  const user = currentUser(c);
  const body = await parseBody(c, changePasswordBody);

  if (body.currentPassword === body.newPassword) {
    throw badRequest("A nova senha deve ser diferente da senha atual.");
  }
  assertPasswordNotFromEmail(body.newPassword, user.email);

  const row = await c.env.DB.prepare(
    `SELECT password_hash, password_salt, password_iterations
       FROM users WHERE id = ? AND company_id = ? AND is_platform_admin = 1`,
  )
    .bind(user.id, PLATFORM_COMPANY_ID)
    .first<{ password_hash: string | null; password_salt: string | null; password_iterations: number | null }>();
  if (!row?.password_hash || !row.password_salt) throw unauthorized();

  const ok = await verifyPassword(body.currentPassword, {
    hash: row.password_hash,
    salt: row.password_salt,
    iterations: row.password_iterations,
  });
  if (!ok) throw unauthorized("Senha atual incorreta.");

  const hashed = await hashPassword(body.newPassword);
  const ts = nowIso();
  const info = clientInfo(c);
  const currentToken = c.get("sessionToken");
  const currentHash = currentToken ? await sha256Hex(currentToken) : null;

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ?,
              must_change_password = 0, updated_at = ?
        WHERE id = ? AND company_id = ?`,
    ).bind(hashed.hash, hashed.salt, hashed.iterations, ts, user.id, PLATFORM_COMPANY_ID),
    currentHash
      ? c.env.DB.prepare(`DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?`).bind(
          user.id,
          currentHash,
        )
      : c.env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(user.id),
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: { id: user.id, name: user.name },
      module: "platform",
      action: "me.change_password",
      entityType: "user",
      entityId: user.id,
      after: { email: user.email },
      ip: info.ip,
      userAgent: info.userAgent,
    }),
  ];
  await c.env.DB.batch(statements);

  return c.json({ ok: true });
});

export default router;
