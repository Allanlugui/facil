import { describe, expect, it } from "vitest";
import { defaultBranding } from "@shared/branding";
import { resolveEffectiveLogo } from "../src/client/lib/logo-resolver";

/**
 * 39: resolucao da logo exibida no shell autenticado (menu lateral expandido
 * e recolhido) conforme a superficie clara/escura (0.31.3; 0.31.6).
 *
 * Regra do titular (0.31.3): se a empresa personalizou QUALQUER logo do menu
 * aberto, o shell usa a marca do proprio cliente nos dois temas — nunca troca
 * silenciosamente pela marca padrao do produto Facil.
 * Regra 0.31.6: o menu fechado usa primeiro o slot dedicado `logoMark` ("Logo
 * do menu fechado"); o menu aberto nunca usa `logoMark` — sao dois arquivos
 * distintos da logomarca.
 */

const CUSTOM_LIGHT = "/branding-asset/cmp_x/logo-light-abc.png";
const CUSTOM_DARK = "/branding-asset/cmp_x/logo-dark-def.png";
const CUSTOM_MARK = "/branding-asset/cmp_x/logo-mark-ghi.png";
const CUSTOM_MARK_DARK = "/branding-asset/cmp_x/logo-mark-dark-jkl.png";

describe("resolveEffectiveLogo", () => {
  it("sem personalizacao usa os padroes do produto (aberto e recolhido)", () => {
    const branding = defaultBranding();
    expect(resolveEffectiveLogo(branding, false, false)).toBe("/branding/logo.webp");
    expect(resolveEffectiveLogo(branding, true, false)).toBe("/branding/logo-dark.webp");
    expect(resolveEffectiveLogo(branding, false, true)).toBe("/branding/logo-mark.webp");
    expect(resolveEffectiveLogo(branding, true, true)).toBe("/branding/logo-mark-dark.webp");
  });

  it("so logoLight personalizada: usa a logo do cliente nas duas superficies e no recolhido (fallback)", () => {
    const branding = { ...defaultBranding(), logoLight: CUSTOM_LIGHT };
    expect(resolveEffectiveLogo(branding, false, false)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, false)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, true)).not.toBe("/branding/logo-mark-dark.webp");
    expect(resolveEffectiveLogo(branding, true, false)).not.toBe("/branding/logo-dark.webp");
  });

  it("so logoDark personalizada: usa a logo do cliente nas duas superficies e no recolhido (fallback)", () => {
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

  it("logoMark personalizada: so aparece no menu fechado, nunca no aberto", () => {
    const branding = { ...defaultBranding(), logoMark: CUSTOM_MARK };
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_MARK);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_MARK);
    expect(resolveEffectiveLogo(branding, false, false)).toBe("/branding/logo.webp");
    expect(resolveEffectiveLogo(branding, true, false)).toBe("/branding/logo-dark.webp");
    expect(resolveEffectiveLogo(branding, false, false)).not.toBe(CUSTOM_MARK);
    expect(resolveEffectiveLogo(branding, true, false)).not.toBe(CUSTOM_MARK);
  });

  it("os tres campos: o fechado usa a logoMark e o aberto usa a logo do tema", () => {
    const branding = {
      ...defaultBranding(),
      logoLight: CUSTOM_LIGHT,
      logoDark: CUSTOM_DARK,
      logoMark: CUSTOM_MARK,
    };
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_MARK);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_MARK);
    expect(resolveEffectiveLogo(branding, false, false)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, false)).toBe(CUSTOM_DARK);
  });

  it("0.31.7: so logoMarkDark personalizada vale nos dois temas do fechado e nunca aparece no aberto", () => {
    const branding = { ...defaultBranding(), logoMarkDark: CUSTOM_MARK_DARK };
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_MARK_DARK);
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_MARK_DARK);
    expect(resolveEffectiveLogo(branding, false, false)).toBe("/branding/logo.webp");
    expect(resolveEffectiveLogo(branding, true, false)).toBe("/branding/logo-dark.webp");
    expect(resolveEffectiveLogo(branding, true, false)).not.toBe(CUSTOM_MARK_DARK);
  });

  it("0.31.7: os 4 campos personalizados - fechado usa a variante do tema; aberto usa a variante do tema", () => {
    const branding = {
      ...defaultBranding(),
      logoLight: CUSTOM_LIGHT,
      logoDark: CUSTOM_DARK,
      logoMark: CUSTOM_MARK,
      logoMarkDark: CUSTOM_MARK_DARK,
    };
    expect(resolveEffectiveLogo(branding, false, false)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, false)).toBe(CUSTOM_DARK);
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_MARK);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_MARK_DARK);
  });

  it("0.31.7: duas do aberto personalizadas sem as do fechado - fechado cai no fallback do aberto em cada tema", () => {
    const branding = { ...defaultBranding(), logoLight: CUSTOM_LIGHT, logoDark: CUSTOM_DARK };
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_LIGHT);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_DARK);
  });

  it("0.31.7: com as duas do fechado, o tema escuro nunca cai na do claro (e vice-versa)", () => {
    const branding = {
      ...defaultBranding(),
      logoLight: CUSTOM_LIGHT,
      logoMark: CUSTOM_MARK,
      logoMarkDark: CUSTOM_MARK_DARK,
    };
    expect(resolveEffectiveLogo(branding, false, true)).toBe(CUSTOM_MARK);
    expect(resolveEffectiveLogo(branding, true, true)).toBe(CUSTOM_MARK_DARK);
    expect(resolveEffectiveLogo(branding, true, false)).toBe(CUSTOM_LIGHT);
  });

  it("white-label: cada tenant resolve exclusivamente a propria logoMark (A, B e C sem upload)", () => {
    const markA = "/branding-asset/cmp_wl_a/logo-mark-aaaaaaaaaaaaaaaa.png";
    const markB = "/branding-asset/cmp_wl_b/logo-mark-bbbbbbbbbbbbbbbb.png";
    const brandingA = { ...defaultBranding(), logoMark: markA };
    const brandingB = { ...defaultBranding(), logoMark: markB };
    const brandingC = defaultBranding();
    expect(resolveEffectiveLogo(brandingA, false, true)).toBe(markA);
    expect(resolveEffectiveLogo(brandingB, false, true)).toBe(markB);
    expect(resolveEffectiveLogo(brandingC, false, true)).toBe("/branding/logo-mark.webp");
    expect(resolveEffectiveLogo(brandingC, true, true)).toBe("/branding/logo-mark-dark.webp");
    expect(resolveEffectiveLogo(brandingA, false, true)).not.toBe(markB);
    expect(resolveEffectiveLogo(brandingB, false, true)).not.toBe(markA);
  });
});
