/**
 * Identidade visual por empresa (Fase F4, release 0.26.0).
 *
 * Servidor e cliente compartilham os seis slots e os valores padrão. Sem
 * upload, os campos resolvem exatamente para os arquivos estáticos de
 * `/branding/*` (marca do produto Facil), preservando o visual existente sem
 * redesenho. O favicon é sempre o do produto (release 0.28.0): não há upload
 * por empresa.
 *
 * 0.31.6/0.31.7: quatro campos de logomarca independentes, agrupados no
 * início — `logo-light`/`logo-dark` (menu aberto, tema claro/escuro) e
 * `logo-mark`/`logo-mark-dark` (menu fechado, tema claro/escuro).
 *
 * 0.33.1 (D-103): marca pré-login só no link personalizado `/acesso/<slug>`
 * (via `PublicBrandingInfo`); o link genérico `/login` mostra só o produto.
 */

export const BRANDING_SLOT_IDS = [
  "logo-light",
  "logo-dark",
  "logo-mark",
  "logo-mark-dark",
  "login-background",
  "home-cover",
] as const;

export type BrandingSlotId = (typeof BRANDING_SLOT_IDS)[number];

export const BRANDING_DEFAULTS = {
  primaryColor: "#0f766e",
  logoLight: "/branding/logo.webp",
  logoDark: "/branding/logo-dark.webp",
  logoMark: "/branding/logo-mark.webp",
  logoMarkDark: "/branding/logo-mark-dark.webp",
  loginBackground: "/branding/login-bg.webp",
  homeCover: "/branding/cover.webp",
  homeCoverMobile: "/branding/cover-mobile.webp",
} as const;

export interface BrandingInfo {
  displayName: string | null;
  primaryColor: string;
  logoLight: string;
  logoDark: string;
  logoMark: string;
  logoMarkDark: string;
  loginBackground: string;
  homeCover: string;
  homeCoverMobile: string;
}

/**
 * Marca pública por slug (0.26.0; mantida na 0.33.1 pela D-103): consumida
 * SOMENTE pela rota personalizada `/acesso/<slug>`. O link genérico `/login`
 * nunca chama esse endpoint e exibe apenas a identidade do produto Facil.
 */
export interface PublicBrandingInfo {
  slug: string;
  displayName: string;
  primaryColor: string;
  logoLight: string;
  logoDark: string;
  loginBackground: string;
  homeCover: string;
  homeCoverMobile: string;
}

export function isBrandingSlot(value: string): value is BrandingSlotId {
  return (BRANDING_SLOT_IDS as readonly string[]).includes(value);
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

export function defaultBranding(displayName: string | null = null): BrandingInfo {
  return { displayName, ...BRANDING_DEFAULTS };
}
