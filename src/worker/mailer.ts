import { allRows, insertStatement, oneRow } from "./db";
import { smtpDeliver, socketConnect } from "./smtp";
import { PLATFORM_COMPANY_ID } from "./tenant";
import { nowIso, uuid } from "./util";

/**
 * Caixa de saida de e-mails do suporte.
 *
 * Toda mensagem de suporte gera linhas em `email_outbox` DENTRO do mesmo lote
 * atomico da conversa: ou a mensagem e os e-mails existem juntos, ou nada
 * existe. O envio real acontece logo depois (`deliverOutbox`), e depende das
 * configuracoes `mail.*`:
 *
 *   - sem provedor configurado, os e-mails permanecem `pending` e visiveis na
 *     interface (aba E-mails), podendo ser reenviados quando o provedor existir;
 *   - com provedor (Resend, Brevo, relay ou Gmail) e credenciais configuradas, o
 *     envio e imediato.
 *
 * O provedor `relay` entrega cada e-mail a uma URL HTTPS (`mail.relay_url`)
 * autenticada por segredo (`mail.relay_secret`). O contrato e simples: POST JSON
 * `{ secret, to, subject, text, name }` respondido com HTTP 2xx e corpo
 * `{"ok": true}`; qualquer outra resposta marca o e-mail como `failed`, para
 * nunca registrar como enviado algo que o relay nao confirmou.
 *
 * O provedor `gmail` fala SMTP direto com `smtp.gmail.com` (porta 465, TLS) usando
 * o endereco de `mail.from` e a senha de app em `mail.gmail_app_password`
 * (detalhes em `./smtp.ts`).
 *
 * Nenhuma falha de envio derruba a operacao de suporte: o e-mail fica `failed`
 * com o motivo registrado.
 */

export interface QueuedEmail {
  to: string;
  subject: string;
  body: string;
  kind: string;
  relatedId?: string | null;
}

export interface QueuedEmailStatement {
  id: string;
  statement: D1PreparedStatement;
}

/**
 * Kinds do canal "Suporte Facil" (plataforma) usam o prefixo `platform_`.
 * Regras derivadas: (1) a entrega usa a configuracao `mail.*` da empresa
 * `cmp_platform` (nunca a configuracao do tenant); (2) a caixa de saida e o
 * retry do tenant ignoram esses kinds.
 */
export const PLATFORM_MAIL_KIND_PREFIX = "platform_";

export function isPlatformMailKind(kind: string): boolean {
  return kind.startsWith(PLATFORM_MAIL_KIND_PREFIX);
}

/** Empresa cuja configuracao de e-mail entrega o kind (plataforma ou tenant). */
export function mailConfigCompanyForKind(kind: string, tenantCompanyId: string): string {
  return isPlatformMailKind(kind) ? PLATFORM_COMPANY_ID : tenantCompanyId;
}

export function queueEmail(db: D1Database, companyId: string, email: QueuedEmail): QueuedEmailStatement {
  const id = uuid();
  return {
    id,
    statement: insertStatement(db, "email_outbox", {
      id,
      company_id: companyId,
      to_email: email.to,
      subject: email.subject,
      body: email.body,
      kind: email.kind,
      related_id: email.relatedId ?? null,
      status: "pending",
      error: null,
      created_at: nowIso(),
      sent_at: null,
    }),
  };
}

export interface MailConfig {
  enabled: boolean;
  provider: string;
  apiKey: string;
  from: string;
  /** URL do Web App do relay (provedor `relay`). */
  relayUrl: string;
  /** Segredo compartilhado com o relay. */
  relaySecret: string;
  /** Senha de app do Gmail (provedor `gmail`). */
  gmailAppPassword: string;
  /** Nome de exibição do remetente no relay (nome da empresa). */
  senderName: string;
  /** Overrides opcionais do provedor `gmail` (env da plataforma). */
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
}

/**
 * Env/segredo do Worker do Facil para o canal de e-mail da PLATAFORMA
 * (kinds `platform_*`). Usado somente quando `settings` de `cmp_platform`
 * estiver incompleta/desabilitada. Nomes documentados no README; segredos
 * (API key, senha SMTP, segredo do relay) nunca vao para codigo/git/settings.
 */
export interface PlatformMailEnv {
  PLATFORM_MAIL_ENABLED?: string;
  PLATFORM_MAIL_PROVIDER?: string;
  PLATFORM_MAIL_API_KEY?: string;
  PLATFORM_MAIL_FROM?: string;
  PLATFORM_MAIL_FROM_NAME?: string;
  PLATFORM_MAIL_RELAY_URL?: string;
  PLATFORM_MAIL_RELAY_SECRET?: string;
  PLATFORM_MAIL_SMTP_USER?: string;
  PLATFORM_MAIL_SMTP_PASS?: string;
  PLATFORM_MAIL_SMTP_HOST?: string;
  PLATFORM_MAIL_SMTP_PORT?: string;
}

function envValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Lê uma variável do env do Worker (aceita o objeto Env inteiro sem tipagem acoplada). */
function readEnvVar(env: unknown, key: keyof PlatformMailEnv): string {
  if (!env || typeof env !== "object") return "";
  return envValue((env as Record<string, unknown>)[key]);
}

/** Config de e-mail da plataforma montada a partir do env do Worker. */
export function readPlatformMailConfigFromEnv(env?: unknown): MailConfig {
  const portRaw = readEnvVar(env, "PLATFORM_MAIL_SMTP_PORT");
  const port = /^\d+$/.test(portRaw) ? Number(portRaw) : undefined;
  const smtpUser = readEnvVar(env, "PLATFORM_MAIL_SMTP_USER");
  const smtpHost = readEnvVar(env, "PLATFORM_MAIL_SMTP_HOST");
  return {
    enabled: readEnvVar(env, "PLATFORM_MAIL_ENABLED").toLowerCase() === "true",
    provider: readEnvVar(env, "PLATFORM_MAIL_PROVIDER").toLowerCase() || "none",
    apiKey: readEnvVar(env, "PLATFORM_MAIL_API_KEY"),
    from: readEnvVar(env, "PLATFORM_MAIL_FROM"),
    relayUrl: readEnvVar(env, "PLATFORM_MAIL_RELAY_URL"),
    relaySecret: readEnvVar(env, "PLATFORM_MAIL_RELAY_SECRET"),
    gmailAppPassword: readEnvVar(env, "PLATFORM_MAIL_SMTP_PASS"),
    senderName: readEnvVar(env, "PLATFORM_MAIL_FROM_NAME") || "Facil",
    ...(smtpHost ? { smtpHost } : {}),
    ...(smtpUser ? { smtpUser } : {}),
    ...(port ? { smtpPort: port } : {}),
  };
}

/** Chaves de `settings` de `cmp_platform` que configuram o e-mail da plataforma. */
export const PLATFORM_MAIL_SETTING_KEYS = [
  "mail.enabled",
  "mail.provider",
  "mail.api_key",
  "mail.from",
  "mail.from_name",
  "mail.relay_url",
  "mail.relay_secret",
  "mail.gmail_app_password",
  "mail.smtp_user",
  "mail.smtp_host",
  "mail.smtp_port",
  "company.name",
] as const;

/**
 * Config de entrega dos kinds `platform_*`: `mail.*` de `cmp_platform`
 * (settings) tem prioridade campo a campo sobre o env/segredo
 * `PLATFORM_MAIL_*` do Worker; chaves ausentes em `settings` continuam vindo
 * do env. Sem nenhuma linha em settings, o env é usado integralmente.
 */
export async function readPlatformMailConfig(db: D1Database, env?: unknown): Promise<MailConfig> {
  const envConfig = readPlatformMailConfigFromEnv(env);
  const placeholders = PLATFORM_MAIL_SETTING_KEYS.map(() => "?").join(",");
  const rows = await allRows<{ key: string; value: string }>(
    db,
    `SELECT key, value FROM settings WHERE company_id = ? AND key IN (${placeholders})`,
    [PLATFORM_COMPANY_ID, ...PLATFORM_MAIL_SETTING_KEYS],
  );
  if (rows.length === 0) return envConfig;
  const map = new Map(rows.map((row) => [String(row.key), String(row.value ?? "")]));
  const pick = (key: string, fallback: string): string =>
    map.has(key) ? (map.get(key) ?? "").trim() : fallback;

  const enabled = map.has("mail.enabled")
    ? (map.get("mail.enabled") ?? "").trim().toLowerCase() === "true"
    : envConfig.enabled;
  const provider = (pick("mail.provider", envConfig.provider) || "none").toLowerCase();
  const fromName = pick("mail.from_name", "");
  const senderName = fromName || pick("company.name", envConfig.senderName) || "Facil";
  const smtpUser = pick("mail.smtp_user", envConfig.smtpUser ?? "");
  const smtpHost = pick("mail.smtp_host", envConfig.smtpHost ?? "");
  const portRaw = pick(
    "mail.smtp_port",
    envConfig.smtpPort !== undefined ? String(envConfig.smtpPort) : "",
  );
  const port = /^\d+$/.test(portRaw) ? Number(portRaw) : undefined;

  return {
    enabled,
    provider,
    apiKey: pick("mail.api_key", envConfig.apiKey),
    from: pick("mail.from", envConfig.from),
    relayUrl: pick("mail.relay_url", envConfig.relayUrl),
    relaySecret: pick("mail.relay_secret", envConfig.relaySecret),
    gmailAppPassword: pick("mail.gmail_app_password", envConfig.gmailAppPassword),
    senderName,
    ...(smtpHost ? { smtpHost } : {}),
    ...(smtpUser ? { smtpUser } : {}),
    ...(port ? { smtpPort: port } : {}),
  };
}

/** `true` quando ha provedor pronto para enviar (nunca expoe a chave). */
export function mailConfigured(config: MailConfig): boolean {
  if (!config.enabled || config.provider === "none") return false;
  if (config.provider === "relay") return config.relayUrl !== "" && config.relaySecret !== "";
  if (config.provider === "gmail") return config.from !== "" && config.gmailAppPassword !== "";
  return config.apiKey !== "" && config.from !== "";
}

export async function readMailConfig(db: D1Database, companyId: string): Promise<MailConfig> {
  const rows = await allRows<{ key: string; value: string }>(
    db,
    `SELECT key, value FROM settings
      WHERE company_id = ? AND key IN ('mail.enabled','mail.provider','mail.api_key','mail.from',
                    'mail.relay_url','mail.relay_secret','mail.gmail_app_password','mail.from_name',
                    'mail.smtp_user','mail.smtp_host','mail.smtp_port','company.name')`,
    [companyId],
  );
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const fromName = (map.get("mail.from_name") ?? "").trim();
  const smtpUser = (map.get("mail.smtp_user") ?? "").trim();
  const smtpHost = (map.get("mail.smtp_host") ?? "").trim();
  const portRaw = (map.get("mail.smtp_port") ?? "").trim();
  const port = /^\d+$/.test(portRaw) ? Number(portRaw) : undefined;
  return {
    enabled: map.get("mail.enabled") === "true",
    provider: (map.get("mail.provider") ?? "none").trim(),
    apiKey: (map.get("mail.api_key") ?? "").trim(),
    from: (map.get("mail.from") ?? "").trim(),
    relayUrl: (map.get("mail.relay_url") ?? "").trim(),
    relaySecret: (map.get("mail.relay_secret") ?? "").trim(),
    gmailAppPassword: (map.get("mail.gmail_app_password") ?? "").trim(),
    senderName: fromName || (map.get("company.name") ?? "").trim(),
    ...(smtpHost ? { smtpHost } : {}),
    ...(smtpUser ? { smtpUser } : {}),
    ...(port ? { smtpPort: port } : {}),
  };
}

export interface DeliveryResult {
  attempted: number;
  sent: number;
  failed: number;
  /** Nenhum envio foi tentado por falta de provedor configurado. */
  skipped: boolean;
  error: string | null;
}

/**
 * Tenta entregar os e-mails informados. Idempotente: linhas ja `sent` sao
 * ignoradas. Sem provedor configurado, retorna `skipped` e nao altera nada.
 */
export async function deliverOutbox(
  db: D1Database,
  companyId: string,
  ids: string[],
  env?: unknown,
): Promise<DeliveryResult> {
  if (ids.length === 0) return { attempted: 0, sent: 0, failed: 0, skipped: false, error: null };

  // Configuração escolhida por kind: canal da plataforma usa cmp_platform
  // (settings completos ou, se faltarem, env `PLATFORM_MAIL_*` do Worker) e
  // não depende do `mail.*` do tenant; o restante segue a config da empresa.
  const configCache = new Map<string, MailConfig>();
  const configFor = async (kind: string): Promise<MailConfig> => {
    const key = mailConfigCompanyForKind(kind, companyId);
    const cached = configCache.get(key);
    if (cached) return cached;
    const loaded =
      key === PLATFORM_COMPANY_ID
        ? await readPlatformMailConfig(db, env)
        : await readMailConfig(db, key);
    configCache.set(key, loaded);
    return loaded;
  };

  let attempted = 0;
  let sent = 0;
  let failed = 0;
  let skippedAny = false;
  let lastError: string | null = null;

  for (const id of ids) {
    const row = await oneRow<{
      id: string;
      to_email: string;
      subject: string;
      body: string;
      status: string;
      kind: string;
    }>(
      db,
      `SELECT id, to_email, subject, body, status, kind FROM email_outbox WHERE id = ? AND company_id = ?`,
      [id, companyId],
    );
    if (!row || row.status === "sent") continue;
    const config = await configFor(row.kind);
    if (!mailConfigured(config)) {
      skippedAny = true;
      continue;
    }
    attempted += 1;
    try {
      await sendWithProvider(config, { to: row.to_email, subject: row.subject, body: row.body });
      await db
        .prepare(`UPDATE email_outbox SET status = 'sent', sent_at = ?, error = NULL WHERE id = ? AND company_id = ?`)
        .bind(nowIso(), id, companyId)
        .run();
      sent += 1;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message.slice(0, 500) : "Falha desconhecida no envio.";
      lastError = message;
      await db
        .prepare(`UPDATE email_outbox SET status = 'failed', error = ? WHERE id = ? AND company_id = ?`)
        .bind(message, id, companyId)
        .run();
      failed += 1;
    }
  }

  return { attempted, sent, failed, skipped: attempted === 0 && skippedAny, error: lastError };
}

async function sendWithProvider(config: MailConfig, email: { to: string; subject: string; body: string }): Promise<void> {
  if (config.provider === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [email.to], subject: email.subject, text: email.body }),
    });
    if (!response.ok) {
      throw new Error(`Resend respondeu ${response.status}: ${(await response.text()).slice(0, 300)}`);
    }
    return;
  }

  if (config.provider === "brevo") {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": config.apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        sender: { email: config.from },
        to: [{ email: email.to }],
        subject: email.subject,
        textContent: email.body,
      }),
    });
    if (!response.ok) {
      throw new Error(`Brevo respondeu ${response.status}: ${(await response.text()).slice(0, 300)}`);
    }
    return;
  }

  if (config.provider === "gmail") {
    await smtpDeliver(socketConnect, {
      host: config.smtpHost || "smtp.gmail.com",
      port: config.smtpPort || 465,
      user: config.smtpUser || config.from,
      password: config.gmailAppPassword,
      from: config.from,
      to: email.to,
      subject: email.subject,
      text: email.body,
      senderName: config.senderName,
    });
    return;
  }

  if (config.provider === "relay") {
    const response = await fetch(config.relayUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        secret: config.relaySecret,
        to: email.to,
        subject: email.subject,
        text: email.body,
        name: config.senderName === "" ? "Facil" : config.senderName,
      }),
    });
    if (!response.ok) {
      throw new Error(`Relay respondeu ${response.status}: ${(await response.text()).slice(0, 300)}`);
    }
    const text = await response.text();
    let parsed: { ok?: boolean; error?: string } | null = null;
    try {
      parsed = JSON.parse(text) as { ok?: boolean; error?: string };
    } catch {
      parsed = null;
    }
    if (!parsed || parsed.ok !== true) {
      const detail = parsed?.error ? String(parsed.error) : text.slice(0, 200);
      throw new Error(`Relay não confirmou o envio: ${detail || "resposta sem conteúdo"}`);
    }
    return;
  }

  throw new Error(`Provedor de e-mail desconhecido: ${config.provider}`);
}
