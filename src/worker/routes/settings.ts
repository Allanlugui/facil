import { Hono } from "hono";
import { z } from "zod";
import { PERMISSIONS } from "@shared/permissions";
import { DEFAULT_THEME, THEME_IDS } from "@shared/themes";
import { isBrandingSlot, isHexColor } from "@shared/branding";
import type { AppEnv } from "../types";
import { currentUser, requireAuth, requirePermission } from "../auth";
import { auditStatement, clientInfo } from "../audit";
import {
  BRANDING_SLOTS,
  brandingAssetSecret,
  brandingAssetUrl,
  brandingMime,
  isTenantBrandingKey,
  loadBranding,
  sha256Hex,
  sniffImageFormat,
} from "../branding";
import { allRows, insertStatement, oneRow, updateStatement } from "../db";
import { ApiError, badRequest, conflict, notFound, parseBody } from "../errors";
import { tenantId } from "../tenant";
import { nowIso, uuid } from "../util";

const router = new Hono<AppEnv>();
router.use("*", requireAuth);

/* -------------------------------------------------------------------------- */
/* Configurações gerais                                                       */
/* -------------------------------------------------------------------------- */

interface SettingDefinition {
  key: string;
  description: string;
  type: "string" | "boolean" | "enum" | "integer";
  options?: string[];
  min?: number;
  max?: number;
  /** Credencial: nunca volta no GET, nunca aparece na auditoria. */
  secret?: boolean;
  /**
   * Grupo exibido na tela de Configurações (aba/seção). Os identificadores são
   * combinados com `SETTINGS_SECTIONS` no cliente; valor fora da lista cai em
   * "Outros" na interface.
   */
  section: string;
}

/**
 * Catálogo de configurações editáveis. Chaves fora desta lista não podem ser
 * gravadas pela API -- evita que valores arbitrarios entrem em `settings` e
 * passem a influenciar regras de negócio sem revisão.
 */
export const SETTINGS_CATALOG: SettingDefinition[] = [
  {
    key: "ui.theme",
    description: "Tema padrão da interface do sistema",
    type: "enum",
    options: [...THEME_IDS],
    section: "aparencia",
  },
  {
    key: "brand.display_name",
    description: "Nome exibido na identidade visual (vazio usa o nome da empresa)",
    type: "string",
    section: "identidade",
  },
  {
    key: "brand.primary_color",
    description: "Cor principal da marca no formato #rrggbb (vazio usa o padrão)",
    type: "string",
    section: "identidade",
  },
  // `company.name` NÃO é configuração editável (removido do catálogo na 0.31.3
  // por decisão do titular): a coluna continua sendo gravada/lida internamente
  // (provisionamento, setup, loadAppSettings/branding) sem passar por aqui.
  { key: "company.timezone", description: "Fuso horário de apresentação", type: "string", section: "geral" },
  { key: "company.legal_name", description: "Razão social da empresa/instituição (documentos)", type: "string", section: "geral" },
  { key: "company.trade_name", description: "Nome fantasia (documentos)", type: "string", section: "geral" },
  { key: "company.cnpj", description: "CNPJ da empresa/instituição (documentos)", type: "string", section: "geral" },
  { key: "company.address", description: "Endereço institucional (documentos)", type: "string", section: "geral" },
  { key: "company.phone", description: "Telefone institucional (documentos)", type: "string", section: "geral" },
  { key: "company.email", description: "E-mail institucional (documentos)", type: "string", section: "geral" },
  {
    key: "stock.allow_negative",
    description: "Permitir estoque negativo (não recomendado)",
    type: "boolean",
    section: "estoque",
  },
  {
    key: "stock.low_stock_scope",
    description: "Escopo do alerta de estoque mínimo",
    type: "enum",
    options: ["per_location", "global"],
    section: "estoque",
  },
  {
    key: "consumption.periodicity",
    description: "Periodicidade padrão dos lançamentos de consumo",
    type: "enum",
    options: ["daily", "weekly", "biweekly", "monthly", "quarterly", "annual", "custom"],
    section: "consumo",
  },
  {
    key: "inventory.periodicity",
    description: "Periodicidade padrão do inventário",
    type: "enum",
    options: ["daily", "weekly", "biweekly", "monthly", "quarterly", "annual", "custom"],
    section: "consumo",
  },
  {
    key: "purchases.require_approval",
    description: "Exigir aprovação antes de comprar",
    type: "boolean",
    section: "compras",
  },
  { key: "mail.enabled", description: "Habilitar envio de e-mails de suporte", type: "boolean", section: "suporte" },
  {
    key: "mail.provider",
    description: "Provedor de envio de e-mails (none, resend, brevo, relay, gmail)",
    type: "enum",
    options: ["none", "resend", "brevo", "relay", "gmail"],
    section: "suporte",
  },
  {
    key: "mail.api_key",
    description: "Chave de API do provedor de e-mail",
    type: "string",
    secret: true,
    section: "suporte",
  },
  {
    key: "mail.from",
    description: "Remetente dos e-mails de suporte (no Gmail, o próprio endereço Gmail)",
    type: "string",
    section: "suporte",
  },
  {
    key: "mail.gmail_app_password",
    description: "Senha de app do Gmail (16 letras; espaços são ignorados)",
    type: "string",
    secret: true,
    section: "suporte",
  },
  {
    key: "mail.relay_url",
    description: "URL do relay de e-mail (Web App do Apps Script ou webhook compatível)",
    type: "string",
    section: "suporte",
  },
  {
    key: "mail.relay_secret",
    description: "Segredo compartilhado com o relay de e-mail",
    type: "string",
    secret: true,
    section: "suporte",
  },
  {
    key: "attachments.max_bytes",
    description: "Tamanho máximo de anexo em bytes (R2 no suporte; D1 nos demais módulos)",
    type: "integer",
    min: 10240,
    max: 52428800,
    section: "anexos",
  },
  {
    key: "captcha.enabled",
    description: "Habilitar captcha (Turnstile) no login e na abertura de chamados públicos",
    type: "boolean",
    section: "suporte",
  },
  {
    key: "captcha.site_key",
    description: "Chave pública (site key) do provedor de captcha",
    type: "string",
    section: "suporte",
  },
  {
    key: "captcha.secret_key",
    description: "Chave secreta (secret key) do provedor de captcha",
    type: "string",
    secret: true,
    section: "suporte",
  },
];

const CATALOG_BY_KEY = new Map(SETTINGS_CATALOG.map((item) => [item.key, item]));

/**
 * Valor de exibição de uma configuração do catálogo SEM linha no banco — é o
 * mesmo default que o backend/trigger usa em runtime quando a chave está
 * ausente (comentado por chave; ver auditoria em `tests/37`). Serve só para a
 * projeção de leitura de `GET /api/settings`; NUNCA é gravado no banco.
 */
export const CATALOG_DEFAULT_VALUE: Record<string, string> = {
  // auth.ts:324 (isThemeId ? theme : DEFAULT_THEME) / shared/themes.ts:59
  "ui.theme": DEFAULT_THEME,
  // auth.ts:323 (?? "America/Sao_Paulo")
  "company.timezone": "America/Sao_Paulo",
  // stock.ts:31 (row?.value === "true") + trigger 0036 (COALESCE(...,'false'))
  "stock.allow_negative": "false",
  // reports.ts:105 (row?.value === "global" ? "global" : "per_location")
  "stock.low_stock_scope": "per_location",
  // consumption.ts:268 (?? "weekly")
  "consumption.periodicity": "weekly",
  // inventory.ts:51 (?? "monthly")
  "inventory.periodicity": "monthly",
  // purchases.ts:56 (row?.value !== "false" -> ausente exige aprovação)
  "purchases.require_approval": "true",
  // mailer.ts:98 (=== "true")
  "mail.enabled": "false",
  // mailer.ts:99 (?? "none")
  "mail.provider": "none",
  // attachments.ts:193 e support.ts:202/216 ("20971520" = 20 MB)
  "attachments.max_bytes": "20971520",
  // captcha.ts:21 (=== "1"; ausente mantém captcha desligado)
  "captcha.enabled": "false",
};

function catalogDefaultValue(key: string): string {
  return CATALOG_DEFAULT_VALUE[key] ?? "";
}

router.get("/", requirePermission(PERMISSIONS.SETTINGS_VIEW), async (c) => {
  const user = currentUser(c);
  const includeHidden = url10Flag(c.req.url, "includeHidden") && user.permissions.has(PERMISSIONS.SETTINGS_MANAGE);
  const rows = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT key, value, description, updated_at, updated_by FROM settings
      WHERE company_id = ? ORDER BY key`,
    [tenantId(c)],
  );
  const known = new Set(SETTINGS_CATALOG.map((item) => item.key));
  const branding = await loadBranding(c.env.DB, tenantId(c), null, {
    secret: brandingAssetSecret(c.env),
  });

  const storedItem = (row: Record<string, unknown>, definition: SettingDefinition | null) => ({
    key: String(row.key),
    // Credenciais nunca saem da API; o cliente só sabe se há valor.
    value: definition?.secret ? "" : String(row.value),
    hasValue: String(row.value).length > 0,
    secret: Boolean(definition?.secret),
    description: row.description ? String(row.description) : null,
    definition,
    updatedAt: String(row.updated_at),
    updatedBy: row.updated_by ? String(row.updated_by) : null,
  });

  const rowByKey = new Map(rows.map((row) => [String(row.key), row]));
  const items: Array<ReturnType<typeof storedItem>> = [];

  // Projeção de LEITURA do catálogo completo: chaves ainda sem linha no banco
  // (ex.: empresa em estado limpo) aparecem com o default de runtime do
  // backend, sem INSERT/UPDATE algum — os dados do banco não são alterados.
  for (const definition of SETTINGS_CATALOG) {
    const row = rowByKey.get(definition.key);
    if (row) {
      items.push(storedItem(row, definition));
    } else {
      items.push({
        key: definition.key,
        value: catalogDefaultValue(definition.key),
        hasValue: false,
        secret: Boolean(definition.secret),
        description: definition.description,
        definition,
        updatedAt: "",
        updatedBy: null,
      });
    }
  }
  if (includeHidden) {
    for (const row of rows) {
      if (known.has(String(row.key))) continue;
      items.push(storedItem(row, null));
    }
  }
  // Ordem determinística idêntica ao ORDER BY key BINARY do SQLite.
  items.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  return c.json({
    items,
    // Marca resolvida (URLs versionadas ou padrão estático) para a tela de
    // identidade visual e para os componentes que exibem a marca.
    branding,
  });
});

function url10Flag(url: string, name: string): boolean {
  return new URL(url).searchParams.get(name) === "true";
}

const updateBody = z.object({
  values: z.record(z.string().min(1), z.string().max(2000)).refine((obj) => Object.keys(obj).length > 0, {
    message: "Informe ao menos uma configuração.",
  }),
});

/**
 * Atualiza configurações em lote. Somente chaves conhecidas, com valor
 * validado conforme o tipo. Toda alteração vai para o log de auditoria com
 * valor anterior e novo.
 */
router.patch("/", requirePermission(PERMISSIONS.SETTINGS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const body = await parseBody(c, updateBody);
  const ts = nowIso();
  const info = clientInfo(c);

  const statements: D1PreparedStatement[] = [];
  const changes: { key: string; from: string | null; to: string }[] = [];

  for (const [key, rawValue] of Object.entries(body.values)) {
    const definition = CATALOG_BY_KEY.get(key);
    if (!definition) throw badRequest(`Configuração desconhecida: ${key}.`);
    const value = normalizeSettingValue(definition, rawValue);

    const existing = await oneRow<{ value: string }>(
      c.env.DB,
      `SELECT value FROM settings WHERE company_id = ? AND key = ?`,
      [companyId, key],
    );
    // Auditoria é lida por mais gente que a tela de configurações: credencial
    // entra apenas como estado ("configurado/alterado/removido"), nunca o valor.
    const auditFrom = definition.secret
      ? existing?.value
        ? "[configurado]"
        : ""
      : (existing?.value ?? null);
    const auditTo = definition.secret ? (value === "" ? "[removido]" : "[alterado]") : value;
    changes.push({ key, from: auditFrom, to: auditTo });

    if (existing) {
      statements.push(
        c.env.DB
          .prepare(
            `UPDATE settings SET value = ?, updated_at = ?, updated_by = ?
              WHERE company_id = ? AND key = ?`,
          )
          .bind(value, ts, user.id, companyId, key),
      );
    } else {
      statements.push(
        insertStatement(c.env.DB, "settings", {
          company_id: companyId,
          key,
          value,
          description: definition.description,
          updated_at: ts,
          updated_by: user.id,
        }),
      );
    }
  }

  statements.push(
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "settings",
      action: "settings.update",
      entityType: "settings",
      after: { changes },
      ...info,
    }),
  );

  await c.env.DB.batch(statements);
  return c.json({ ok: true, changes });
});

/**
 * Conclusão do assistente de primeira configuração (0.31.0).
 *
 * Grava a flag única por empresa em `settings` (`setup.completed_at`), fora do
 * `SETTINGS_CATALOG` de propósito (não é configurável pela tela e não altera a
 * contagem do catálogo). `INSERT OR IGNORE` torna a conclusão idempotente e
 * imutável: a primeira data gravada prevalece e o assistente nunca reabre
 * automaticamente para a empresa.
 */
router.post("/complete-initial-setup", requirePermission(PERMISSIONS.SETTINGS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const ts = nowIso();
  const info = clientInfo(c);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO settings (company_id, key, value, description, updated_at)
       VALUES (?, 'setup.completed_at', ?, 'Data de conclusão da configuração inicial', ?)`,
    ).bind(companyId, ts, ts),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "settings",
      action: "initial_setup.complete",
      entityType: "settings",
      entityId: "setup.completed_at",
      after: { completedAt: ts },
      ...info,
    }),
  ]);

  return c.json({ ok: true, initialSetupCompleted: true });
});

function normalizeSettingValue(definition: SettingDefinition, raw: string): string {
  const value = raw.trim();
  switch (definition.type) {
    case "boolean": {
      const normalized = value.toLowerCase();
      if (["true", "1", "sim", "yes"].includes(normalized)) return "true";
      if (["false", "0", "não", "no"].includes(normalized)) return "false";
      throw badRequest(`A configuração ${definition.key} aceita apenas true ou false.`, { received: raw });
    }
    case "enum": {
      if (!definition.options?.includes(value)) {
        throw badRequest(`A configuração ${definition.key} aceita: ${definition.options?.join(", ")}.`, {
          received: raw,
        });
      }
      return value;
    }
    case "integer": {
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) throw badRequest(`A configuração ${definition.key} exige um número inteiro.`);
      if (definition.min !== undefined && parsed < definition.min) {
        throw badRequest(`O valor mínimo para ${definition.key} e ${definition.min}.`);
      }
      if (definition.max !== undefined && parsed > definition.max) {
        throw badRequest(`O valor máximo para ${definition.key} e ${definition.max}.`);
      }
      return String(parsed);
    }
    default: {
      // Credenciais e endereços de e-mail aceitam vazio de propósito: limpar o
      // valor desliga o canal sem exigir trocar o provedor.
      const mayBeEmpty = [
        "mail.api_key",
        "mail.relay_url",
        "mail.relay_secret",
        "mail.gmail_app_password",
        // Identidade institucional: campo vazio é omitido do documento.
        "company.legal_name",
        "company.trade_name",
        "company.cnpj",
        "company.address",
        "company.phone",
        "company.email",
        // Identidade visual: vazio volta ao padrão (nome da empresa / cor padrão).
        "brand.display_name",
        "brand.primary_color",
      ];
      if (value.length === 0 && !mayBeEmpty.includes(definition.key)) {
        throw badRequest(`A configuração ${definition.key} não pode ficar vazia.`);
      }
      if (definition.key === "company.timezone") assertIanaTimeZone(value);
      if (definition.key === "mail.relay_url" && value !== "") assertHttpsUrl(value);
      if (definition.key === "brand.display_name" && value.length > 80) {
        throw badRequest("O nome da identidade visual pode ter no máximo 80 caracteres.");
      }
      if (definition.key === "brand.primary_color") {
        if (value === "") return "";
        if (!isHexColor(value)) {
          throw badRequest("A cor principal deve estar no formato hexadecimal #rrggbb.", {
            example: "#0f766e",
          });
        }
        return value.toLowerCase();
      }
      return value;
    }
  }
}

/**
 * `company.timezone` é usado para formatar datas na interface. Um valor
 * inválido quebraria a exibição de todos os horários, então ele e conferido na
 * gravação contra a base de fusos do próprio runtime.
 */
function assertIanaTimeZone(value: string): void {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value });
  } catch {
    throw badRequest(`O fuso horário "${value}" não e um identificador IANA válido.`, {
      example: "America/Sao_Paulo",
    });
  }
}

/**
 * O relay recebe o segredo compartilhado em cada chamada; exigir HTTPS evita
 * que a credencial trafegue em claro. O Web App do Apps Script já é HTTPS.
 */
function assertHttpsUrl(value: string): void {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw badRequest(`O valor de mail.relay_url não é uma URL válida.`, {
      example: "https://script.google.com/macros/s/.../exec",
    });
  }
  if (parsed.protocol !== "https:") {
    throw badRequest(`O valor de mail.relay_url precisa começar com https://.`);
  }
}

/** Le uma configuração da empresa com valor padrão. Usado por outros módulos. */
export async function getSetting(
  db: D1Database,
  companyId: string,
  key: string,
  fallback: string,
): Promise<string> {
  const row = await oneRow<{ value: string }>(
    db,
    `SELECT value FROM settings WHERE company_id = ? AND key = ?`,
    [companyId, key],
  );
  return row?.value ?? fallback;
}

/* -------------------------------------------------------------------------- */
/* Identidade visual: upload e remoção de imagens                             */
/*                                                                            */
/* Cada slot aceita apenas formatos validados pela assinatura binária do      */
/* conteúdo (nunca pelo nome ou Content-Type declarado), com teto próprio de  */
/* tamanho. O objeto vai para `t/{company_id}/branding/{slot}-{hash}.{ext}` e */
/* o D1 guarda a chave; a marca só é trocada depois que o upload termina.     */
/* -------------------------------------------------------------------------- */

function optionalBrandingBucket(env: Env): R2Bucket | undefined {
  return (env as { ATTACHMENTS?: R2Bucket }).ATTACHMENTS;
}

function requireBrandingBucket(env: Env): R2Bucket {
  const bucket = optionalBrandingBucket(env);
  if (!bucket) {
    throw new ApiError(
      503,
      "R2_UNAVAILABLE",
      "Armazenamento de identidade visual indisponível: o bucket R2 não está configurado neste ambiente.",
    );
  }
  return bucket;
}

router.post("/branding/:slot", requirePermission(PERMISSIONS.SETTINGS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const slotParam = c.req.param("slot");
  if (!isBrandingSlot(slotParam)) throw notFound("Espaço de identidade visual desconhecido.");
  const config = BRANDING_SLOTS[slotParam];

  // Recusa antes de materializar o FormData (overhead de boundary/campos).
  const declaredLength = Number(c.req.header("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > config.maxBytes + 1_048_576) {
    throw new ApiError(
      413,
      "PAYLOAD_TOO_LARGE",
      `A imagem excede o limite de ${Math.floor(config.maxBytes / 1024)} KB para este espaço.`,
    );
  }
  const contentType = c.req.header("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    throw badRequest("Envie a imagem em multipart/form-data no campo file.");
  }
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw badRequest("Formulário inválido: não foi possível ler a imagem enviada.");
  }
  const entry = form.get("file");
  if (!(entry instanceof File) || entry.size === 0) {
    throw badRequest("Selecione uma imagem para enviar.");
  }
  if (entry.size > config.maxBytes) {
    throw new ApiError(
      413,
      "PAYLOAD_TOO_LARGE",
      `A imagem excede o limite de ${Math.floor(config.maxBytes / 1024)} KB para este espaço.`,
    );
  }

  const bytes = new Uint8Array(await entry.arrayBuffer());
  const format = sniffImageFormat(bytes);
  if (!format || !config.formats.includes(format)) {
    throw badRequest(
      `Formato inválido para ${slotParam}. Aceitos: ${config.formats
        .map((item) => item.toUpperCase())
        .join(", ")}.`,
    );
  }

  const hash = await sha256Hex(bytes);
  const objectKey = `t/${companyId}/branding/${slotParam}-${hash.slice(0, 16)}.${format}`;
  const bucket = requireBrandingBucket(c.env);
  try {
    await bucket.put(objectKey, bytes, {
      httpMetadata: {
        contentType: brandingMime(format),
        cacheControl: "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      503,
      "R2_UNAVAILABLE",
      "Não foi possível gravar a imagem no R2. Verifique se o bucket facil-attachments foi criado.",
    );
  }

  const existing = await oneRow<{ value: string }>(
    c.env.DB,
    `SELECT value FROM settings WHERE company_id = ? AND key = ?`,
    [companyId, config.settingKey],
  );
  const oldKey = existing?.value?.trim() || null;
  const ts = nowIso();
  const info = clientInfo(c);
  const statements: D1PreparedStatement[] = [];
  if (existing) {
    statements.push(
      c.env.DB.prepare(
        `UPDATE settings SET value = ?, description = ?, updated_at = ?, updated_by = ?
          WHERE company_id = ? AND key = ?`,
      ).bind(objectKey, config.description, ts, user.id, companyId, config.settingKey),
    );
  } else {
    statements.push(
      insertStatement(c.env.DB, "settings", {
        company_id: companyId,
        key: config.settingKey,
        value: objectKey,
        description: config.description,
        updated_at: ts,
        updated_by: user.id,
      }),
    );
  }
  statements.push(
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "settings",
      action: "settings.branding.upload",
      entityType: "branding",
      entityId: slotParam,
      before: { key: oldKey },
      after: { key: objectKey, format, sizeBytes: bytes.byteLength },
      ...info,
    }),
  );

  try {
    await c.env.DB.batch(statements);
  } catch (error) {
    // Banco falhou: não deixa o objeto novo órfão no R2.
    await bucket.delete(objectKey).catch(() => undefined);
    throw error;
  }
  if (oldKey && oldKey !== objectKey && isTenantBrandingKey(companyId, oldKey)) {
    await bucket.delete(oldKey).catch(() => undefined);
  }

  const url = brandingAssetUrl(companyId, objectKey);
  return c.json({ ok: true, slot: slotParam, key: objectKey, url }, 201);
});

router.delete("/branding/:slot", requirePermission(PERMISSIONS.SETTINGS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const slotParam = c.req.param("slot");
  if (!isBrandingSlot(slotParam)) throw notFound("Espaço de identidade visual desconhecido.");
  const config = BRANDING_SLOTS[slotParam];

  const existing = await oneRow<{ value: string }>(
    c.env.DB,
    `SELECT value FROM settings WHERE company_id = ? AND key = ?`,
    [companyId, config.settingKey],
  );
  const oldKey = existing?.value?.trim() ?? "";
  // Sem valor no tenant da sessão = nada a remover (nunca alcança outra empresa).
  if (!existing || oldKey.length === 0) {
    throw notFound("Nenhuma imagem configurada neste espaço.");
  }

  const ts = nowIso();
  const info = clientInfo(c);
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE settings SET value = '', updated_at = ?, updated_by = ?
        WHERE company_id = ? AND key = ?`,
    ).bind(ts, user.id, companyId, config.settingKey),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "settings",
      action: "settings.branding.delete",
      entityType: "branding",
      entityId: slotParam,
      before: { key: oldKey },
      after: { key: null },
      ...info,
    }),
  ]);

  if (isTenantBrandingKey(companyId, oldKey)) {
    const bucket = optionalBrandingBucket(c.env);
    if (bucket) await bucket.delete(oldKey).catch(() => undefined);
  }
  return c.json({ ok: true, slot: slotParam });
});

/* -------------------------------------------------------------------------- */
/* Categorias de ticket                                                       */
/* -------------------------------------------------------------------------- */

const categoryBody = z.object({
  name: z.string().trim().min(3, "Informe o nome da categoria.").max(80),
  code: z.string().trim().max(40).nullish(),
  defaultKind: z.enum(["cleaning", "maintenance", "other"]).optional().default("maintenance"),
  description: z.string().trim().max(500).nullish(),
  sortOrder: z.number().int().min(0).max(9999).optional().default(100),
  isActive: z.boolean().optional().default(true),
});

/**
 * Atualização parcial de categoria. Sem `.partial()` de propósito: o partial
 * do zod reaplicaria os defaults da criação e um PATCH de isActive apagaria
 * defaultKind/sortOrder — e renomear uma categoria inativa a reativaria.
 */
const categoryPatchBody = z.object({
  name: z.string().trim().min(3, "Informe o nome da categoria.").max(80).optional(),
  code: z.string().trim().max(40).nullish(),
  defaultKind: z.enum(["cleaning", "maintenance", "other"]).optional(),
  description: z.string().trim().max(500).nullish(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

router.get("/ticket-categories", requirePermission(PERMISSIONS.SETTINGS_VIEW), async (c) => {
  const rows = await allRows<Record<string, unknown>>(
    c.env.DB,
    `SELECT id, name, code, default_kind, description, sort_order, is_active, created_at, updated_at
       FROM ticket_categories WHERE company_id = ? ORDER BY sort_order, name`,
    [tenantId(c)],
  );
  return c.json({
    items: rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      code: row.code ? String(row.code) : null,
      defaultKind: String(row.default_kind),
      description: row.description ? String(row.description) : null,
      sortOrder: Number(row.sort_order),
      isActive: Number(row.is_active) === 1,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    })),
  });
});

router.post("/ticket-categories", requirePermission(PERMISSIONS.SETTINGS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const body = await parseBody(c, categoryBody);
  await assertCategoryNameFree(c.env.DB, companyId, body.name, null);

  const id = uuid();
  const ts = nowIso();
  const info = clientInfo(c);
  await c.env.DB.batch([
    insertStatement(c.env.DB, "ticket_categories", {
      id,
      company_id: companyId,
      name: body.name,
      code: body.code ?? null,
      default_kind: body.defaultKind,
      description: body.description ?? null,
      sort_order: body.sortOrder,
      is_active: body.isActive ? 1 : 0,
      created_at: ts,
      updated_at: ts,
    }),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "settings",
      action: "ticket_category.create",
      entityType: "ticket_category",
      entityId: id,
      after: { name: body.name, defaultKind: body.defaultKind },
      ...info,
    }),
  ]);

  return c.json({ id }, 201);
});

router.patch("/ticket-categories/:id", requirePermission(PERMISSIONS.SETTINGS_MANAGE), async (c) => {
  const user = currentUser(c);
  const companyId = tenantId(c);
  const id = c.req.param("id");
  const body = await parseBody(c, categoryPatchBody);

  const existing = await oneRow<{ id: string; name: string; is_active: number }>(
    c.env.DB,
    `SELECT id, name, is_active FROM ticket_categories WHERE id = ? AND company_id = ?`,
    [id, companyId],
  );
  if (!existing) throw notFound("Categoria não encontrada.");
  if (body.name) await assertCategoryNameFree(c.env.DB, companyId, body.name, id);

  const ts = nowIso();
  const info = clientInfo(c);
  await c.env.DB.batch([
    updateStatement(
      c.env.DB,
      "ticket_categories",
      id,
      {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.code !== undefined ? { code: body.code ?? null } : {}),
        ...(body.defaultKind !== undefined ? { default_kind: body.defaultKind } : {}),
        ...(body.description !== undefined ? { description: body.description ?? null } : {}),
        ...(body.sortOrder !== undefined ? { sort_order: body.sortOrder } : {}),
        ...(body.isActive !== undefined ? { is_active: body.isActive ? 1 : 0 } : {}),
        updated_at: ts,
      },
      companyId,
    ),
    auditStatement(c.env.DB, {
      actor: { id: user.id, name: user.name },
      module: "settings",
      action: "ticket_category.update",
      entityType: "ticket_category",
      entityId: id,
      before: { name: existing.name, isActive: existing.is_active === 1 },
      after: body,
      ...info,
    }),
  ]);

  return c.json({ ok: true });
});

async function assertCategoryNameFree(
  db: D1Database,
  companyId: string,
  name: string,
  ignoreId: string | null,
): Promise<void> {
  const row = await oneRow<{ id: string }>(
    db,
    `SELECT id FROM ticket_categories
      WHERE company_id = ? AND lower(name) = lower(?) AND (? IS NULL OR id != ?)`,
    [companyId, name, ignoreId, ignoreId],
  );
  if (row) throw conflict("Já existe uma categoria com este nome.");
}

export default router;
