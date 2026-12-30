import { describe, expect, it } from "vitest";
import {
  ALL_SETTINGS_SECTION_IDS,
  SETTINGS_MODULE_GROUP,
  SETTINGS_SECTION_GROUPS,
  findSettingsSection,
} from "../src/client/components/settings/settings-groups";

/**
 * 38: estrutura da tela Configurações (0.31.2) — reorganização visual por
 * grupos NÃO pode remover nem duplicar nenhuma das 8 seções originais nem
 * qualquer um dos 7 atalhos de módulos.
 */

const ORIGINAL_SECTIONS = [
  "aparencia",
  "geral",
  "estoque",
  "consumo",
  "compras",
  "suporte",
  "anexos",
  "categorias",
];

const ORIGINAL_MODULE_PATHS = [
  "/catalogo",
  "/estrutura",
  "/usuarios",
  "/controle",
  "/relatorios",
  "/auditoria",
  "/documentos",
];

describe("38: estrutura da tela Configurações (grupos e atalhos preservados)", () => {
  it("mantém exatamente as 8 seções originais, sem faltar e sem duplicar", () => {
    const ids = SETTINGS_SECTION_GROUPS.flatMap((group) => group.sections.map((section) => section.id));
    expect(ids).toHaveLength(ORIGINAL_SECTIONS.length);
    expect(new Set(ids).size).toBe(ORIGINAL_SECTIONS.length);
    expect([...ids].sort()).toEqual([...ORIGINAL_SECTIONS].sort());
    expect([...ALL_SETTINGS_SECTION_IDS].sort()).toEqual([...ORIGINAL_SECTIONS].sort());
    // Grupo "empresa" (Geral, Aparência) + grupo "parametros" (os 6 demais).
    expect(SETTINGS_SECTION_GROUPS.map((group) => group.id)).toEqual(["empresa", "parametros"]);
    expect(SETTINGS_SECTION_GROUPS[0]?.sections.map((s) => s.id)).toEqual(["geral", "aparencia"]);
    expect(SETTINGS_SECTION_GROUPS[1]?.sections.map((s) => s.id)).toEqual([
      "estoque",
      "consumo",
      "compras",
      "suporte",
      "anexos",
      "categorias",
    ]);
  });

  it("mapeia cada seção para o componente de conteúdo correto", () => {
    const expectedKinds: Record<string, string> = {
      geral: "fields-with-branding",
      aparencia: "appearance",
      estoque: "fields",
      consumo: "fields",
      compras: "fields",
      suporte: "fields",
      anexos: "fields",
      categorias: "ticket-categories",
    };
    for (const id of ORIGINAL_SECTIONS) {
      const found = findSettingsSection(id);
      expect(found, `seção ${id}`).not.toBeNull();
      expect(found?.section.kind, `kind de ${id}`).toBe(expectedKinds[id]);
      expect(found?.section.icon, `icon de ${id}`).toBeTruthy();
    }
    expect(findSettingsSection("nao-existe")).toBeNull();
    expect(findSettingsSection(undefined)).toBeNull();
  });

  it("mantém o ícone próprio de cada seção (os mesmos da tela original) e distintos entre as seções de parâmetros", () => {
    const byId = new Map(
      SETTINGS_SECTION_GROUPS.flatMap((group) => group.sections).map((section) => [section.id, section]),
    );
    expect(byId.get("geral")?.icon).toBe("gear");
    expect(byId.get("aparencia")?.icon).toBe("palette");
    expect(byId.get("estoque")?.icon).toBe("box");
    expect(byId.get("consumo")?.icon).toBe("clipboard");
    expect(byId.get("compras")?.icon).toBe("cart");
    expect(byId.get("suporte")?.icon).toBe("help");
    expect(byId.get("anexos")?.icon).toBe("paperclip");
    expect(byId.get("categorias")?.icon).toBe("tags");

    const paramIcons = SETTINGS_SECTION_GROUPS[1]?.sections.map((section) => section.icon) ?? [];
    expect(paramIcons).toHaveLength(6);
    expect(new Set(paramIcons).size).toBe(6);
    const allIcons = SETTINGS_SECTION_GROUPS.flatMap((group) => group.sections.map((s) => s.icon));
    expect(new Set(allIcons).size).toBe(8);

    const moduleIcons = SETTINGS_MODULE_GROUP.links.map((link) => link.icon);
    expect(moduleIcons).toHaveLength(7);
    expect(new Set(moduleIcons).size).toBe(7);
  });

  it("mantém exatamente os 7 atalhos de módulos originais, sem faltar e sem duplicar", () => {
    const paths = SETTINGS_MODULE_GROUP.links.map((link) => link.to);
    expect(paths).toHaveLength(ORIGINAL_MODULE_PATHS.length);
    expect(new Set(paths).size).toBe(ORIGINAL_MODULE_PATHS.length);
    expect([...paths].sort()).toEqual([...ORIGINAL_MODULE_PATHS].sort());
    for (const link of SETTINGS_MODULE_GROUP.links) {
      expect(link.label.length).toBeGreaterThan(0);
      expect(link.description.length).toBeGreaterThan(0);
      expect(link.icon.length).toBeGreaterThan(0);
      if (link.access.type === "permission") {
        expect(link.access.code.length).toBeGreaterThan(0);
      } else {
        expect(link.access.codes.length).toBeGreaterThan(0);
      }
    }
    const labels = SETTINGS_MODULE_GROUP.links.map((link) => link.label);
    expect(labels).toEqual([
      "Catálogo",
      "Estrutura",
      "Usuários",
      "Controle do sistema",
      "Relatórios",
      "Auditoria",
      "Central de Documentos",
    ]);
  });

  it("preserva todos os rótulos e descrições originais das seções", () => {
    const byId = new Map(
      SETTINGS_SECTION_GROUPS.flatMap((group) => group.sections).map((section) => [section.id, section]),
    );
    expect(byId.get("aparencia")?.label).toBe("Aparência");
    expect(byId.get("geral")?.label).toBe("Geral");
    expect(byId.get("geral")?.description).toContain("identidade visual");
    expect(byId.get("estoque")?.label).toBe("Estoque");
    expect(byId.get("consumo")?.label).toBe("Consumo e inventário");
    expect(byId.get("compras")?.label).toBe("Compras");
    expect(byId.get("suporte")?.label).toBe("Suporte e e-mail");
    expect(byId.get("anexos")?.label).toBe("Anexos");
    expect(byId.get("categorias")?.label).toBe("Categorias de chamados");
  });
});
