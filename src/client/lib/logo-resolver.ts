/**
 * Resolução pura da logo exibida no shell autenticado (menu lateral expandido
 * e recolhido) conforme a superfície (clara/escura).
 *
 * Regra (0.31.3 + 0.31.6, decisão do titular):
 *  - Menu ABERTO (compact=false) usa sempre a LOGO DO MENU ABERTO do cliente
 *    (logoDark/logoLight), nunca a logo do menu fechado (`logoMark`). Se a
 *    empresa personalizou qualquer logo do aberto, usa a do próprio cliente nos
 *    dois temas; sem personalização, os padrões do produto Facil.
 *  - Menu RECOLHIDO (compact=true) usa primeiro o slot dedicado `logoMark`
 *    ("Logo do menu fechado", enviada separadamente). Se o cliente ainda não
 *    cadastrou a do fechado, cai na logo personalizada do aberto (fallback
 *    para não mostrar o símbolo do produto a quem personalizou); empresa sem
 *    nenhum upload recebe o símbolo padrão do produto Facil.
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
  const markCustom = Boolean(branding.logoMark && branding.logoMark !== defaults.logoMark);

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
    if (markCustom) return branding.logoMark;
    if (customLong) return customLong;
    return dark ? "/branding/logo-mark-dark.webp" : "/branding/logo-mark.webp";
  }

  if (customLong) return customLong;
  return dark ? defaults.logoDark : defaults.logoLight;
}
