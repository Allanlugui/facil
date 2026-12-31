/**
 * Identidade visual por empresa (Fase F4, release 0.26.0).
 *
 * Os arquivos ficam no R2 em `t/{company_id}/branding/{slot}-{hash}.{ext}` e o
 * D1 guarda apenas a chave do objeto em `settings` (`brand.*`). A leitura
 * resolve URLs versionadas do Worker (`/branding-asset/...`) ou os padrões
 * estáticos; qualquer chave fora do padrão do tenant é ignorada.
 */
import {
  BRANDING_DEFAULTS,
  isHexColor,
  type BrandingInfo,
  type BrandingSlotId,
} from "@shared/branding";
import { allRows } from "./db";

export type BrandingImageFormat = "png" | "jpg" | "webp" | "ico";

export interface BrandingSlotConfig {
  settingKey: string;
  description: string;
  maxBytes: number;
  formats: readonly BrandingImageFormat[];
}

export const BRANDING_SLOTS: Record<BrandingSlotId, BrandingSlotConfig> = {
  "logo-light": {
    settingKey: "brand.logo_light",
    description: "Logo para fundos claros (chave do arquivo no R2)",
    maxBytes: 1024 * 1024,
    formats: ["png", "jpg", "webp"],
  },
  "logo-dark": {
    settingKey: "brand.logo_dark",
    description: "Logo para fundos escuros (chave do arquivo no R2)",
    maxBytes: 1024 * 1024,
    formats: ["png", "jpg", "webp"],
  },
  "logo-mark": {
    settingKey: "brand.logo_mark",
    description: "Logo do menu fechado para tema claro (chave do arquivo no R2)",
    maxBytes: 1024 * 1024,
    formats: ["png", "jpg", "webp"],
  },
  "logo-mark-dark": {
    settingKey: "brand.logo_mark_dark",
    description: "Logo do menu recolhido para tema escuro (chave do arquivo no R2)",
    maxBytes: 1024 * 1024,
    formats: ["png", "jpg", "webp"],
  },
  "login-background": {
    settingKey: "brand.login_background",
    description: "Imagem de fundo da tela de login (chave do arquivo no R2)",
    maxBytes: 5 * 1024 * 1024,
    formats: ["png", "jpg", "webp"],
  },
  "home-cover": {
    settingKey: "brand.home_cover",
    description: "Imagem de capa da tela inicial (chave do arquivo no R2)",
    maxBytes: 5 * 1024 * 1024,
    formats: ["png", "jpg", "webp"],
  },
};

export const BRANDING_SETTING_KEYS = [
  "company.name",
  "brand.display_name",
  "brand.primary_color",
  "brand.logo_light",
  "brand.logo_dark",
  "brand.logo_mark",
  "brand.logo_mark_dark",
  "brand.login_background",
  "brand.home_cover",
] as const;

const MIME_BY_FORMAT: Record<BrandingImageFormat, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  ico: "image/x-icon",
};

export function brandingMime(format: BrandingImageFormat): string {
  return MIME_BY_FORMAT[format];
}

/** Nome de arquivo aceito na rota pública de mídia (hash versionado). */
// `logo-mark-dark` vem antes de `logo-mark` (mais longo primeiro) para casar
// sem ambiguidade os dois nomes versionados.
export const BRANDING_FILE_PATTERN =
  /^(?:logo-light|logo-dark|logo-mark-dark|logo-mark|login-background|home-cover)-[a-f0-9]{8,64}\.(png|jpg|webp)$/;

/** Detecta o formato pela assinatura binária; nunca confia em nome/MIME. */
export function sniffImageFormat(bytes: Uint8Array): BrandingImageFormat | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  if (
    bytes.length >= 12 &&
    ascii(bytes, 0, 4) === "RIFF" &&
    ascii(bytes, 8, 4) === "WEBP"
  ) {
    return "webp";
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  ) {
    return "ico";
  }
  return null;
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += String.fromCharCode(bytes[start + i] ?? 0);
  return out;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function brandingKeyPrefix(companyId: string): string {
  return `t/${companyId}/branding/`;
}

/** Chave do tenant e nome no padrão exato de slot/versão. */
export function isTenantBrandingKey(companyId: string, key: string): boolean {
  const prefix = brandingKeyPrefix(companyId);
  if (!key.startsWith(prefix)) return false;
  return BRANDING_FILE_PATTERN.test(key.slice(prefix.length));
}

/** Caminho base versionado do Worker para a chave guardada, ou null se inválida. */
export function brandingAssetUrl(companyId: string, storedKey: string): string | null {
  if (!isTenantBrandingKey(companyId, storedKey)) return null;
  const file = storedKey.slice(brandingKeyPrefix(companyId).length);
  return `/branding-asset/${companyId}/${file}`;
}

/* -------------------------------------------------------------------------- */
/* URL assinada de mídia (D-103)                                              */
/* -------------------------------------------------------------------------- */

/**
 * D-103: a mídia de identidade visual de um tenant deixou de ser pública.
 * Um cliente autenticado acessa por sessão (cookie/Bearer do próprio tenant);
 * o app mobile recebe no payload autenticado (`/login`, `/me`) a URL com
 * `?exp=<unix>&sig=<hex>` — `sig = HMAC-SHA256(secret, "companyId/file/exp")`.
 * O segredo vive só em env (`BRANDING_ASSET_URL_SECRET`).
 */
export const BRANDING_ASSET_URL_TTL_SECONDS = 30 * 24 * 60 * 60;
/**
 * TTL curto (30 min) das URLs assinadas emitidas pelo endpoint público por
 * slug (`/api/branding/public`), usado só pela página de login personalizada
 * (`/acesso/<slug>`). O link genérico `/login` nunca consome esse endpoint.
 */
export const PUBLIC_BRANDING_ASSET_TTL_SECONDS = 30 * 60;

/** Lê o segredo de assinatura do ambiente; null quando ausente/curto demais. */
export function brandingAssetSecret(env: unknown): string | null {
  const value = (env as { BRANDING_ASSET_URL_SECRET?: unknown } | null)?.BRANDING_ASSET_URL_SECRET;
  return typeof value === "string" && value.length >= 16 ? value : null;
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** HMAC-SHA256 em hexadecimal da assinatura de um asset `companyId/file/exp`. */
export async function signBrandingAsset(
  secret: string,
  companyId: string,
  file: string,
  exp: number,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const message = new TextEncoder().encode(`${companyId}/${file}/${exp}`);
  const signature = await crypto.subtle.sign("HMAC", key, message);
  return toHex(signature);
}

/** Compara duas strings em tempo constante (tamanho máximo percorrido). */
export function constantTimeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let index = 0; index < length; index++) {
    diff |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  }
  return diff === 0;
}

/** URL assinada (query `exp` + `sig`) do asset guardado, ou null se chave inválida. */
export async function signedBrandingAssetUrl(
  secret: string,
  companyId: string,
  storedKey: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  ttlSeconds: number = BRANDING_ASSET_URL_TTL_SECONDS,
): Promise<string | null> {
  const base = brandingAssetUrl(companyId, storedKey);
  if (!base) return null;
  const file = storedKey.slice(brandingKeyPrefix(companyId).length);
  const exp = nowSeconds + ttlSeconds;
  const sig = await signBrandingAsset(secret, companyId, file, exp);
  return `${base}?exp=${exp}&sig=${sig}`;
}

export interface BrandingSigningOptions {
  /** Segredo de env; ausente = mantém o caminho base (acesso só por sessão). */
  secret?: string | null;
  /** Instante (segundos unix) usado no `exp`; padrão = agora. */
  nowSeconds?: number;
  /** Validade da assinatura em segundos; padrão = 30 dias (payload autenticado). */
  ttlSeconds?: number;
}

/** Monta a marca resolvida a partir dos valores de `settings` da empresa. */
export async function buildBranding(
  companyId: string,
  values: Map<string, string>,
  fallbackName: string | null = null,
  options: BrandingSigningOptions = {},
): Promise<BrandingInfo> {
  const displayName =
    values.get("brand.display_name")?.trim() ||
    values.get("company.name")?.trim() ||
    fallbackName ||
    null;

  const rawColor = values.get("brand.primary_color")?.trim() ?? "";
  const primaryColor = isHexColor(rawColor) ? rawColor.toLowerCase() : BRANDING_DEFAULTS.primaryColor;

  const secret = options.secret ?? null;
  const nowSeconds = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ttlSeconds = options.ttlSeconds ?? BRANDING_ASSET_URL_TTL_SECONDS;
  const asset = async (settingKey: string, fallback: string): Promise<string> => {
    const stored = values.get(settingKey)?.trim() ?? "";
    if (!stored) return fallback;
    if (secret) {
      const signed = await signedBrandingAssetUrl(secret, companyId, stored, nowSeconds, ttlSeconds);
      if (signed) return signed;
      return fallback;
    }
    return brandingAssetUrl(companyId, stored) ?? fallback;
  };

  const [logoLight, logoDark, logoMark, logoMarkDark, loginBackground, homeCover] =
    await Promise.all([
      asset("brand.logo_light", BRANDING_DEFAULTS.logoLight),
      asset("brand.logo_dark", BRANDING_DEFAULTS.logoDark),
      asset("brand.logo_mark", BRANDING_DEFAULTS.logoMark),
      asset("brand.logo_mark_dark", BRANDING_DEFAULTS.logoMarkDark),
      asset("brand.login_background", BRANDING_DEFAULTS.loginBackground),
      asset("brand.home_cover", BRANDING_DEFAULTS.homeCover),
    ]);
  return {
    displayName,
    primaryColor,
    logoLight,
    logoDark,
    logoMark,
    logoMarkDark,
    loginBackground,
    homeCover,
    homeCoverMobile:
      homeCover === BRANDING_DEFAULTS.homeCover ? BRANDING_DEFAULTS.homeCoverMobile : homeCover,
  };
}

export async function loadBranding(
  db: D1Database,
  companyId: string,
  fallbackName: string | null = null,
  options: BrandingSigningOptions = {},
): Promise<BrandingInfo> {
  const placeholders = BRANDING_SETTING_KEYS.map(() => "?").join(", ");
  const rows = await allRows<{ key: string; value: string }>(
    db,
    `SELECT key, value FROM settings WHERE company_id = ? AND key IN (${placeholders})`,
    [companyId, ...BRANDING_SETTING_KEYS],
  );
  const values = new Map(rows.map((row) => [String(row.key), String(row.value)]));
  return buildBranding(companyId, values, fallbackName, options);
}
