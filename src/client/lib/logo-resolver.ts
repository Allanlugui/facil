/**
 * Resolução pura da logo exibida no shell autenticado (menu lateral expandido
 * e recolhido) conforme a superfície (clara/escura).
 *
 * Regra (0.31.3 → 0.31.6 → 0.31.7, decisão do titular):
 *  - Menu ABERTO (compact=false) usa sempre a logo do menu aberto do cliente
 *    (`logoLight`/`logoDark`), nunca as do menu fechado (`logoMark`/
 *    `logoMarkDark`). Se personalizou o tema atual usa-o; senão a variante do
 *    outro tema; sem nenhuma personalização, o padrão do produto Facil.
 *  - Menu RECOLHIDO (compact=true) prioriza a logo do menu fechado do MESMO
 *    tema (`logoMark` no claro, `logoMarkDark` no escuro); depois a variante
 *    do menu fechado do outro tema; depois a logo personalizada do menu
 *    aberto (fallback para quem ainda não subiu as do menu fechado); e, sem
 *    nenhum upload, o símbolo padrão do produto Facil.
 */
import { defaultBranding, type BrandingInfo } from "@shared/branding";

export function resolveEffectiveLogo(
  branding: BrandingInfo,
  dark: boolean,
  compact = false,
): string {
  const defaults = defaultBranding();
  const lightCustom = Boolean(branding.logoLight && branding.logoLight !== defaults.logoLight);
  const darkCustom = Boolean(branding.logoDark && branding.logoDark !== defaults.logoDark);
  const markLightCustom = Boolean(branding.logoMark && branding.logoMark !== defaults.logoMark);
  const markDarkCustom = Boolean(
    branding.logoMarkDark && branding.logoMarkDark !== defaults.logoMarkDark,
  );

  const customLong = dark
    ? darkCustom
      ? branding.logoDark
      : lightCustom
        ? branding.logoLight
        : null
    : lightCustom
      ? branding.logoLight
      : darkCustom
        ? branding.logoDark
        : null;

  if (compact) {
    const markSameTheme = dark
      ? markDarkCustom
        ? branding.logoMarkDark
        : null
      : markLightCustom
        ? branding.logoMark
        : null;
    const markOtherTheme = dark
      ? markLightCustom
        ? branding.logoMark
        : null
      : markDarkCustom
        ? branding.logoMarkDark
        : null;
    const custom = markSameTheme ?? markOtherTheme ?? customLong;
    if (custom) return custom;
    return dark ? "/branding/logo-mark-dark.webp" : "/branding/logo-mark.webp";
  }

  if (customLong) return customLong;
  return dark ? defaults.logoDark : defaults.logoLight;
}
