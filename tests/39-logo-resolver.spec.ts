import { describe, expect, it } from "vitest";
import { defaultBranding } from "@shared/branding";
import { resolveEffectiveLogo } from "../src/client/lib/logo-resolver";

/**
 * 39: resolucao da logo exibida no shell autenticado (menu lateral expandido
 * e recolhido) conforme a superficie clara/escura (0.31.3).
 *
 * Regra do titular: se a empresa personalizou QUALQUER logo, o shell usa a
 * marca do proprio cliente nos dois temas — nunca troca silenciosamente pela
 * marca padrao do produto Facil. Sem nenhuma personalizacao, usa os arquivos
 * padrao do produto (marca completa no aberto, simbolo quadrado no recolhido).
 */

const CUSTOM_LIGHT = "/branding-asset/cmp_x/logo-light-abc.png";
const CUSTOM_DARK = "/branding-asset/cmp_x/logo-dark-def.png";

describe("resolveEffectiveLogo", () => {
  it("sem personalizacao usa os padroes do produto (aberto e recolhido)", () => {
    const branding = defaultBranding();
    expect(resolveEffectiveLogo(branding, false, false)).toBe("/branding/logo.webp");
    expect(resolveEffectiveLogo(branding, true, false)).toBe("/branding/logo-dark.webp");
    expect(resolveEffectiveLogo(branding, false, true)).toBe("/branding/logo-mark.webp");
    expect(resolveEffectiveLogo(branding, true, true)).toBe("/branding/logo-mark-dark.webp");
  });

  it("so logoLight personalizada: usa a logo do cliente nas duas superficies e no recolhido", () => {
    const branding = { ...defaultBranding(), logoLight: CUSTOM_LIGHT };
    expect(resolveEffectiveLogo(branding, false, false)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, false)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, true)).not.toBe("/branding/logo-mark-dark.webp");
    expect(resolveEffectiveLogo(branding, true, false)).not.toBe("/branding/logo-dark.webp");
  });

  it("so logoDark personalizada: usa a logo do cliente nas duas superficies e no recolhido", () => {
    const branding = { ...defaultBranding(), logoDark: CUSTOM_DARK };
    expect(resolveEffectiveLogo(branding, false, false)).toBe(CUSTOM_DARK);
    expect(resolveEffectiveLogo(branding, true, false)).toBe(CUSTOM_DARK);
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_DARK);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_DARK);
    expect(resolveEffectiveLogo(branding, false, true)).not.toBe("/branding/logo-mark.webp");
    expect(resolveEffectiveLogo(branding, false, false)).not.toBe("/branding/logo.webp");
  });

  it("as duas personalizadas: cada superficie usa a logo certa (abrindo e recolhido)", () => {
    const branding = {
      ...defaultBranding(),
      logoLight: CUSTOM_LIGHT,
      logoDark: CUSTOM_DARK,
    };
    expect(resolveEffectiveLogo(branding, false, false)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, false)).toBe(CUSTOM_DARK);
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_DARK);
  });
});
