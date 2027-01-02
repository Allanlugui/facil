/**
 * E-mail da plataforma (`/api/platform/mail-settings`) — Painel > Configurações.
 *
 * Lê o resumo efetivo (settings de `cmp_platform` com fallback no env
 * `PLATFORM_MAIL_*`) sem jamais devolver segredo: chave de API e senha de app
 * viram apenas booleanos `passwordConfigured` / `apiKeyConfigured`.
 *
 * PATCH (somente Owner) grava as chaves `mail.*` de `cmp_platform` na tabela
 * `settings`; campos de segredo em branco preservam o segredo já cadastrado.
 * A auditoria de `cmp_platform` registra apenas o estado sem valores secretos.
 */
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types";
import { currentUser, requirePlatformRole, PLATFORM_MANAGE_ROLES, PLATFORM_OWNER_ROLES } from "../auth";
import { auditStatement, clientInfo } from "../audit";
import { allRows } from "../db";
import { badRequest, parseBody } from "../errors";
import { readPlatformMailConfigFromEnv } from "../mailer";
import { PLATFORM_COMPANY_ID } from "../tenant";
import { nowIso } from "../util";

const router = new Hono<AppEnv>();

const MAIL_PROVIDERS = ["none", "resend", "brevo", "relay", "gmail"] as const;

const SUMMARY_KEYS = [
  "mail.enabled",
  "mail.provider",
  "mail.from",
  "mail.from_name",
  "mail.smtp_user",
  "mail.smtp_host",
  "mail.smtp_port",
  "mail.gmail_app_password",
  "mail.api_key",
] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOST_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/;

const patchBody = z.object({
  enabled: z.boolean().optional(),
  provider: z.enum(MAIL_PROVIDERS).optional(),
  from: z.string().trim().max(200).optional(),
  fromName: z.string().trim().max(80).optional(),
  smtpUser: z.string().trim().max(200).optional(),
  smtpHost: z.string().trim().max(200).optional(),
  smtpPort: z.union([z.number().int().min(1).max(65535), z.null()]).optional(),
  smtpPassword: z.string().max(400).optional(),
  apiKey: z.string().max(400).optional(),
});

export interface PlatformMailSummary {
  enabled: boolean;
  provider: string;
  from: string;
  fromName: string;
  smtpUser: string;
  smtpHost: string;
  smtpPort: number | null;
  passwordConfigured: boolean;
  apiKeyConfigured: boolean;
}

/**
 * Resumo efetivo sem segredos: cada chave presente em `settings` de
 * `cmp_platform` prevalece; chaves ausentes herdam do env `PLATFORM_MAIL_*`.
 */
export async function readPlatformMailSummary(
  db: D1Database,
  env?: unknown,
): Promise<PlatformMailSummary> {
  const envConfig = readPlatformMailConfigFromEnv(env);
  const placeholders = SUMMARY_KEYS.map(() => "?").join(",");
  const rows = await allRows<{ key: string; value: string }>(
    db,
    `SELECT key, value FROM settings WHERE company_id = ? AND key IN (${placeholders})`,
    [PLATFORM_COMPANY_ID, ...SUMMARY_KEYS],
  );
  const map = new Map(rows.map((row) => [String(row.key), String(row.value ?? "")]));
  const pick = (key: string, fallback: string): string =>
    map.has(key) ? (map.get(key) ?? "").trim() : fallback;

  const enabled = map.has("mail.enabled")
    ? (map.get("mail.enabled") ?? "").trim().toLowerCase() === "true"
    : envConfig.enabled;
  const provider = (pick("mail.provider", envConfig.provider) || "none").toLowerCase();
  const portRaw = pick(
    "mail.smtp_port",
    envConfig.smtpPort !== undefined ? String(envConfig.smtpPort) : "",
  );
  const smtpPort = /^\d+$/.test(portRaw) ? Number(portRaw) : null;

  return {
    enabled,
    provider,
    from: pick("mail.from", envConfig.from),
    fromName: pick("mail.from_name", envConfig.senderName),
    smtpUser: pick("mail.smtp_user", envConfig.smtpUser ?? ""),
    smtpHost: pick("mail.smtp_host", envConfig.smtpHost ?? ""),
    smtpPort,
    passwordConfigured: pick("mail.gmail_app_password", envConfig.gmailAppPassword).length > 0,
    apiKeyConfigured: pick("mail.api_key", envConfig.apiKey).length > 0,
  };
}

router.get("/", requirePlatformRole(...PLATFORM_MANAGE_ROLES), async (c) => {
  const summary = await readPlatformMailSummary(c.env.DB, c.env);
  return c.json(summary);
});

router.patch("/", requirePlatformRole(...PLATFORM_OWNER_ROLES), async (c) => {
  const actor = currentUser(c);
  const body = await parseBody(c, patchBody);
  const ts = nowIso();
  const info = clientInfo(c);

  const updates = new Map<string, { value: string; description: string }>();
  const set = (key: string, value: string, description: string): void => {
    updates.set(key, { value, description });
  };

  if (body.enabled !== undefined) {
    set("mail.enabled", body.enabled ? "true" : "false", "Habilitar envio de e-mails da plataforma");
  }
  if (body.provider !== undefined) {
    set("mail.provider", body.provider, "Provedor de envio de e-mails da plataforma");
  }
  if (body.from !== undefined) {
    if (body.from !== "" && !EMAIL_PATTERN.test(body.from)) {
      throw badRequest("O remetente deve ser um e-mail válido.", { example: "plataforma@dominio.com" });
    }
    set("mail.from", body.from, "Remetente dos e-mails da plataforma");
  }
  if (body.fromName !== undefined) {
    set("mail.from_name", body.fromName, "Nome de exibição do remetente da plataforma");
  }
  if (body.smtpUser !== undefined) {
    if (body.smtpUser !== "" && !EMAIL_PATTERN.test(body.smtpUser)) {
      throw badRequest("O usuário SMTP deve ser um e-mail válido.", { example: "plataforma@dominio.com" });
    }
    set("mail.smtp_user", body.smtpUser, "Usuário SMTP do provedor Gmail da plataforma");
  }
  if (body.smtpHost !== undefined) {
    if (body.smtpHost !== "" && !HOST_PATTERN.test(body.smtpHost)) {
      throw badRequest("O host SMTP informado não é válido.", { example: "smtp.gmail.com" });
    }
    set("mail.smtp_host", body.smtpHost, "Host SMTP do provedor Gmail da plataforma");
  }
  if (body.smtpPort !== undefined) {
    set(
      "mail.smtp_port",
      body.smtpPort === null ? "" : String(body.smtpPort),
      "Porta SMTP do provedor Gmail da plataforma",
    );
  }
  // Segredo em branco = manter o já cadastrado (nunca apaga nem devolve).
  const smtpPassword = (body.smtpPassword ?? "").replace(/\s+/g, "");
  if (smtpPassword.length > 0) {
    set("mail.gmail_app_password", smtpPassword, "Senha de app do Gmail da plataforma");
  }
  const apiKey = (body.apiKey ?? "").trim();
  if (apiKey.length > 0) {
    set("mail.api_key", apiKey, "Chave de API do provedor de e-mail da plataforma");
  }

  if (updates.size === 0) {
    throw badRequest("Informe ao menos um campo para atualizar.");
  }

  const statements: D1PreparedStatement[] = [];
  for (const [key, entry] of updates) {
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO settings (company_id, key, value, description, updated_at, updated_by)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(company_id, key) DO UPDATE SET
           value = excluded.value,
           description = excluded.description,
           updated_at = excluded.updated_at,
           updated_by = excluded.updated_by`,
      ).bind(PLATFORM_COMPANY_ID, key, entry.value, entry.description, ts, actor.id),
    );
  }

  // A auditoria grava só estado não secreto (booleans indicam troca de segredo).
  const summaryAfter = await readPlatformMailSummary(c.env.DB, c.env);
  const after = {
    ...summaryAfter,
    passwordUpdated: smtpPassword.length > 0,
    apiKeyUpdated: apiKey.length > 0,
  };
  statements.push(
    auditStatement(c.env.DB, {
      companyId: PLATFORM_COMPANY_ID,
      actor: { id: actor.id, name: actor.name },
      module: "platform",
      action: "platform.mail_settings.updated",
      entityType: "settings",
      entityId: "mail",
      after,
      ip: info.ip,
      userAgent: info.userAgent,
    }),
  );
  await c.env.DB.batch(statements);

  const summary = await readPlatformMailSummary(c.env.DB, c.env);
  return c.json(summary);
});

export default router;
