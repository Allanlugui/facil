/**
 * Estrutura única da tela Configurações (visão geral + navegação entre seções).
 * Fonte da verdade para que cartões da visão geral e barra de navegação nunca
 * divirjam. Dados puros (sem JSX) para serem testáveis isoladamente.
 *
 * NADA é removido aqui: são exatamente as 8 seções de parâmetros e os 7
 * atalhos de módulos que existiam antes da 0.31.0.
 */
import { PERMISSIONS } from "@shared/permissions";

export type SettingsSectionId =
  | "aparencia"
  | "geral"
  | "estoque"
  | "consumo"
  | "compras"
  | "suporte"
  | "anexos"
  | "categorias";

/** Componente de conteúdo que renderiza a seção. */
export type SettingsSectionKind =
  | "fields" // formulário genérico de SettingItem (SettingsSectionEditor)
  | "fields-with-branding" // formulário de Geral + BrandingSection (Identidade Visual)
  | "appearance" // AppearanceSection (ThemePicker)
  | "ticket-categories"; // TicketCategoriesTab

/** Ícone próprio de cada seção (os mesmos que a tela original usava em 5d52041). */
export type SettingsSectionIconKey =
  | "palette"
  | "gear"
  | "box"
  | "clipboard"
  | "cart"
  | "help"
  | "paperclip"
  | "tags";

export interface SettingsSectionMeta {
  id: SettingsSectionId;
  label: string;
  description: string;
  kind: SettingsSectionKind;
  icon: SettingsSectionIconKey;
}

export interface SettingsSectionGroup {
  id: "empresa" | "parametros";
  /** Rótulo curto usado como micro-rótulo na navegação interna. */
  shortLabel: string;
  label: string;
  subtitle: string;
  sections: readonly SettingsSectionMeta[];
}

export const SETTINGS_SECTION_GROUPS: readonly SettingsSectionGroup[] = [
  {
    id: "empresa",
    shortLabel: "Empresa",
    label: "Dados e aparência da empresa",
    subtitle: "Identidade, nome exibido, fuso horário e tema padrão da interface",
    sections: [
      {
        id: "geral",
        label: "Geral",
        description: "Nome exibido no topo, fuso horário e identidade visual",
        kind: "fields-with-branding",
        icon: "gear",
      },
      {
        id: "aparencia",
        label: "Aparência",
        description: "Tema padrão da interface, com pré-visualização real",
        kind: "appearance",
        icon: "palette",
      },
    ],
  },
  {
    id: "parametros",
    shortLabel: "Parâmetros",
    label: "Parâmetros operacionais",
    subtitle:
      "Regras de estoque, consumo e inventário, compras, suporte e e-mail, anexos e categorias de chamados",
    sections: [
      {
        id: "estoque",
        label: "Estoque",
        description: "Estoque negativo permitido e escopo do alerta de mínimo",
        kind: "fields",
        icon: "box",
      },
      {
        id: "consumo",
        label: "Consumo e inventário",
        description: "Periodicidade padrão dos lançamentos e dos inventários",
        kind: "fields",
        icon: "clipboard",
      },
      {
        id: "compras",
        label: "Compras",
        description: "Exigência de aprovação antes de comprar",
        kind: "fields",
        icon: "cart",
      },
      {
        id: "suporte",
        label: "Suporte e e-mail",
        description: "Provedor, remetente e credenciais dos e-mails de suporte",
        kind: "fields",
        icon: "help",
      },
      {
        id: "anexos",
        label: "Anexos",
        description: "Limite de tamanho dos arquivos enviados",
        kind: "fields",
        icon: "paperclip",
      },
      {
        id: "categorias",
        label: "Categorias de chamados",
        description: "Taxonomia usada na abertura de chamados e nos relatórios",
        kind: "ticket-categories",
        icon: "tags",
      },
    ],
  },
];

/** Todos os ids de seção na ordem em que aparecem na tela. */
export const ALL_SETTINGS_SECTION_IDS: readonly SettingsSectionId[] = SETTINGS_SECTION_GROUPS.flatMap(
  (group) => group.sections.map((section) => section.id),
);

export function findSettingsSection(
  id: string | undefined,
): { section: SettingsSectionMeta; group: SettingsSectionGroup } | null {
  if (!id) return null;
  for (const group of SETTINGS_SECTION_GROUPS) {
    const section = group.sections.find((entry) => entry.id === id);
    if (section) return { section, group };
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Atalhos para telas de módulos (páginas próprias, abertas por Configurações) */
/* -------------------------------------------------------------------------- */

export type SettingsModuleIconKey =
  | "catalog"
  | "structure"
  | "users"
  | "control"
  | "reports"
  | "audit"
  | "documents";

export type SettingsModuleAccess =
  | { type: "permission"; code: string }
  | { type: "anyOf"; codes: readonly string[] };

export interface SettingsModuleLink {
  to: string;
  label: string;
  description: string;
  icon: SettingsModuleIconKey;
  access: SettingsModuleAccess;
}

export interface SettingsModuleGroup {
  id: "modulos";
  label: string;
  subtitle: string;
  links: readonly SettingsModuleLink[];
}

export const SETTINGS_MODULE_GROUP: SettingsModuleGroup = {
  id: "modulos",
  label: "Módulos, cadastros e relatórios",
  subtitle: "Abre as telas completas de cadastro e gestão",
  links: [
    {
      to: "/catalogo",
      label: "Catálogo",
      description: "Produtos, categorias, unidades de medida e fornecedores",
      icon: "catalog",
      access: { type: "permission", code: PERMISSIONS.CATALOG_VIEW },
    },
    {
      to: "/estrutura",
      label: "Estrutura",
      description: "Unidades, tipos e a hierarquia de locais",
      icon: "structure",
      access: { type: "permission", code: PERMISSIONS.STRUCTURE_VIEW },
    },
    {
      to: "/usuarios",
      label: "Usuários",
      description: "Contas, perfis, permissões e escopos por local",
      icon: "users",
      access: { type: "permission", code: PERMISSIONS.USERS_VIEW },
    },
    {
      to: "/controle",
      label: "Controle do sistema",
      description: "Exclusão de cadastros com prévia de impacto e histórico preservado",
      icon: "control",
      access: {
        type: "anyOf",
        codes: [
          PERMISSIONS.STRUCTURE_MANAGE,
          PERMISSIONS.CATALOG_MANAGE,
          PERMISSIONS.USERS_MANAGE,
          PERMISSIONS.SETTINGS_MANAGE,
        ],
      },
    },
    {
      to: "/relatorios",
      label: "Relatórios",
      description: "Visões consolidadas com exportação em CSV",
      icon: "reports",
      access: { type: "permission", code: PERMISSIONS.REPORTS_VIEW },
    },
    {
      to: "/auditoria",
      label: "Auditoria",
      description: "Trilha completa de ações do sistema",
      icon: "audit",
      access: { type: "permission", code: PERMISSIONS.AUDIT_VIEW },
    },
    {
      to: "/documentos",
      label: "Central de Documentos",
      description: "Catálogo de arquivos de todos os módulos, com busca e download",
      icon: "documents",
      access: { type: "permission", code: PERMISSIONS.DOCUMENTS_VIEW },
    },
  ],
};
