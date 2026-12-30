/**
 * Resolução pura da logo exibida no shell autenticado (menu lateral expandido
 * e recolhido) conforme a superfície (clara/escura).
 *
 * Regra (decisão do titular, 0.31.3):
 *  - Se a empresa personalizou QUALQUER logo, o sistema usa a logo do próprio
 *    cliente nos dois temas — nunca cai silenciosamente no símbolo/marca do
 *    produto Facil só porque o outro slot ficou no padrão.
 *  - Preferência na superfície escura: `logoDark` customizada; senão
 *    `logoLight` customizada. Na superfície clara: `logoLight` customizada;
 *    senão `logoDark` customizada.
 *  - Sem nenhuma personalização: usa os padrões do produto Facil (marca
 *    completa no menu aberto; símbolo quadrado no recolhido/compacto).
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

  const custom = dark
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

  if (custom) return custom;
  if (compact) return dark ? "/branding/logo-mark-dark.webp" : "/branding/logo-mark.webp";
  return dark ? defaults.logoDark : defaults.logoLight;
}
