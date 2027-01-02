/**
 * Constantes compartilhadas do módulo de Patrimônio.
 *
 * As mesmas listas são usadas no worker (validação Zod) e no cliente
 * (selects, badges e filtros). Manter em um único lugar evita drift.
 */

export const ASSET_STATUSES = [
  "in_use",
  "in_stock",
  "maintenance",
  "loaned",
  "retired",
  "disposed",
  "lost",
] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_STATUS_LABELS: Readonly<Record<AssetStatus, string>> = {
  in_use: "Em uso",
  in_stock: "Em estoque",
  maintenance: "Em manutenção",
  loaned: "Emprestado",
  retired: "Baixado",
  disposed: "Descartado",
  lost: "Extraviado",
};

export const ASSET_STATUS_TONES: Readonly<Record<AssetStatus, "green" | "blue" | "amber" | "violet" | "slate" | "red" | "orange">> = {
  in_use: "green",
  in_stock: "blue",
  maintenance: "amber",
  loaned: "violet",
  retired: "slate",
  disposed: "slate",
  lost: "red",
};

export const ASSET_CONDITIONS = ["new", "good", "fair", "poor", "unserviceable"] as const;
export type AssetCondition = (typeof ASSET_CONDITIONS)[number];

export const ASSET_CONDITION_LABELS: Readonly<Record<AssetCondition, string>> = {
  new: "Novo",
  good: "Bom",
  fair: "Regular",
  poor: "Ruim",
  unserviceable: "Inservível",
};

export const ASSET_CRITICALITIES = ["low", "normal", "high", "critical"] as const;
export type AssetCriticality = (typeof ASSET_CRITICALITIES)[number];

export const ASSET_CRITICALITY_LABELS: Readonly<Record<AssetCriticality, string>> = {
  low: "Baixa",
  normal: "Normal",
  high: "Alta",
  critical: "Crítica",
};

export const ASSET_TERMINAL_STATUSES: ReadonlyArray<AssetStatus> = ["retired", "disposed"];

export const ASSET_MOVEMENT_TYPES = [
  "acquisition",
  "transfer",
  "assignment",
  "status_change",
  "condition_change",
  "maintenance",
  "disposal",
  "inventory",
] as const;
export type AssetMovementType = (typeof ASSET_MOVEMENT_TYPES)[number];

export const ASSET_MOVEMENT_TYPE_LABELS: Readonly<Record<AssetMovementType, string>> = {
  acquisition: "Aquisição",
  transfer: "Transferência",
  assignment: "Atribuição",
  status_change: "Mudança de situação",
  condition_change: "Mudança de condição",
  maintenance: "Manutenção",
  disposal: "Baixa/descarte",
  inventory: "Inventário",
};

/** Statuses que aparecem no painel de resumo (exclui terminal). */
export const ASSET_ACTIVE_STATUSES: ReadonlyArray<AssetStatus> = [
  "in_use",
  "in_stock",
  "maintenance",
  "loaned",
  "lost",
];

/* -------------------------------------------------------------------------- */
/* Ficha tecnica por categoria (campos estruturados)                          */
/* -------------------------------------------------------------------------- */

export const ASSET_SPEC_FIELD_TYPES = ["text", "number", "select", "date"] as const;
export type AssetSpecFieldType = (typeof ASSET_SPEC_FIELD_TYPES)[number];

export const ASSET_SPEC_FIELD_TYPE_LABELS: Readonly<Record<AssetSpecFieldType, string>> = {
  text: "Texto",
  number: "Número",
  select: "Seleção",
  date: "Data",
};

export interface AssetSpecTemplateField {
  key: string;
  label: string;
  type: AssetSpecFieldType;
  unit?: string;
  required?: boolean;
  options?: string[];
}

export interface AssetSpecTemplate {
  key: string;
  label: string;
  fields: AssetSpecTemplateField[];
}

const TENSOES_110_127_220_380 = ["110V", "127V", "220V", "380V"];
const TENSOES_110_127_220 = ["110V", "127V", "220V"];

/**
 * Modelos prontos de campos tecnicos por tipo de equipamento (facilities e TI).
 * Aplicar um modelo cria apenas as chaves ausentes na categoria (idempotente).
 */
export const ASSET_SPEC_TEMPLATES: readonly AssetSpecTemplate[] = [
  {
    key: "ar-condicionado",
    label: "Ar-condicionado",
    fields: [
      { key: "capacidade_btu", label: "Capacidade (BTU/h)", type: "number", unit: "BTU/h", required: true },
      { key: "tipo", label: "Tipo", type: "select", required: true, options: ["Split", "Janela", "Cassete", "Piso-teto", "Multi-split"] },
      { key: "ciclo", label: "Ciclo", type: "select", options: ["Frio", "Quente e frio"] },
      { key: "gas_refrigerante", label: "Gás refrigerante", type: "select", options: ["R22", "R32", "R410A", "R290", "Outro"] },
      { key: "tensao", label: "Tensão", type: "select", options: TENSOES_110_127_220_380 },
      { key: "area_atendida_m2", label: "Área atendida", type: "number", unit: "m²" },
    ],
  },
  {
    key: "bomba",
    label: "Bomba",
    fields: [
      { key: "tipo", label: "Tipo", type: "select", options: ["Centrífuga", "Submersa", "Periférica", "Booster"] },
      { key: "potencia", label: "Potência", type: "number", unit: "CV", required: true },
      { key: "vazao", label: "Vazão", type: "number", unit: "L/min" },
      { key: "altura_manometrica", label: "Altura manométrica", type: "number", unit: "m" },
      { key: "tensao", label: "Tensão", type: "select", options: TENSOES_110_127_220_380 },
    ],
  },
  {
    key: "bebedouro",
    label: "Bebedouro",
    fields: [
      { key: "tipo", label: "Tipo", type: "select", options: ["Pressão", "Garrafa", "Coluna"] },
      { key: "temperatura", label: "Temperatura", type: "select", required: true, options: ["Natural", "Gelada", "Ambas"] },
      { key: "capacidade", label: "Capacidade", type: "number", unit: "L" },
      { key: "tensao", label: "Tensão", type: "select", options: TENSOES_110_127_220 },
    ],
  },
  {
    key: "refrigeracao",
    label: "Refrigeração",
    fields: [
      { key: "tipo", label: "Tipo", type: "select", required: true, options: ["Refrigerador", "Freezer horizontal", "Freezer vertical", "Frigobar"] },
      { key: "capacidade_litros", label: "Capacidade", type: "number", unit: "L", required: true },
      { key: "faixa_temperatura", label: "Faixa de temperatura", type: "select", options: ["Refrigerado", "Congelado", "Ambas"] },
      { key: "tensao", label: "Tensão", type: "select", options: TENSOES_110_127_220_380 },
      { key: "degelo", label: "Degelo", type: "select", options: ["Manual", "Frost-free", "Automático"] },
    ],
  },
  {
    key: "elevador",
    label: "Elevador",
    fields: [
      { key: "tipo", label: "Tipo", type: "select", required: true, options: ["Passageiros", "Carga", "Maca", "Residencial"] },
      { key: "capacidade_kg", label: "Capacidade", type: "number", unit: "kg", required: true },
      { key: "andares_atendidos", label: "Andares atendidos", type: "number" },
      { key: "velocidade", label: "Velocidade", type: "number", unit: "m/s" },
    ],
  },
  {
    key: "gerador",
    label: "Gerador",
    fields: [
      { key: "potencia_kva", label: "Potência", type: "number", unit: "kVA", required: true },
      { key: "combustivel", label: "Combustível", type: "select", options: ["Diesel", "Gasolina", "Gás natural", "Biogás"] },
      { key: "autonomia_horas", label: "Autonomia", type: "number", unit: "h" },
      { key: "partida", label: "Partida", type: "select", options: ["Manual", "Automática"] },
    ],
  },
  {
    key: "computador",
    label: "Computador",
    fields: [
      { key: "tipo_computador", label: "Tipo de computador", type: "select", required: true, options: ["Desktop", "Notebook", "All-in-one", "Mini PC", "Servidor", "Tablet"] },
      { key: "processador", label: "Processador", type: "text", required: true },
      { key: "memoria_ram_gb", label: "Memória RAM", type: "number", unit: "GB", required: true },
      { key: "armazenamento", label: "Tipo de armazenamento", type: "select", options: ["SSD", "NVMe", "HDD", "Híbrido"] },
      { key: "armazenamento_gb", label: "Capacidade de armazenamento", type: "number", unit: "GB" },
      { key: "sistema_operacional", label: "Sistema operacional", type: "text" },
      { key: "endereco_mac", label: "Endereço MAC", type: "text" },
    ],
  },
  {
    key: "monitor",
    label: "Monitor",
    fields: [
      { key: "tamanho_polegadas", label: "Tamanho", type: "number", unit: "pol", required: true },
      { key: "resolucao", label: "Resolução", type: "select", options: ["Full HD", "QHD", "4K", "Ultrawide"] },
      { key: "tipo_painel", label: "Tipo de painel", type: "select", options: ["LED", "IPS", "VA", "OLED"] },
      { key: "conexao_principal", label: "Conexão principal", type: "select", options: ["HDMI", "DisplayPort", "USB-C", "VGA"] },
    ],
  },
  {
    key: "perifericos",
    label: "Periféricos de TI",
    fields: [
      { key: "tipo_equipamento", label: "Tipo de equipamento", type: "select", required: true, options: ["Teclado", "Mouse", "Headset ou fone", "Webcam", "Hub USB", "Outro"] },
      { key: "conexao", label: "Conexão", type: "select", options: ["USB com fio", "Wireless 2.4 GHz", "Bluetooth"] },
      { key: "alimentacao", label: "Alimentação", type: "select", options: ["Cabo USB", "Pilhas AA", "Bateria recarregável", "Sem bateria"] },
      { key: "dpi_maximo", label: "DPI máximo", type: "number", unit: "DPI" },
    ],
  },
  {
    key: "impressora",
    label: "Impressora",
    fields: [
      { key: "tipo_impressao", label: "Tipo de impressão", type: "select", required: true, options: ["Jato de tinta", "Laser", "Térmica", "Matricial"] },
      { key: "cor_ou_mono", label: "Cor ou monocromática", type: "select", options: ["Colorida", "Monocromática"] },
      { key: "frente_verso", label: "Frente e verso", type: "select", options: ["Manual", "Automática duplex"] },
      { key: "conectividade", label: "Conectividade", type: "select", options: ["USB", "Rede (Ethernet)", "Wi-Fi"] },
    ],
  },
  {
    key: "energia-nobreak",
    label: "Energia / Nobreak",
    fields: [
      { key: "potencia_va", label: "Potência", type: "number", unit: "VA", required: true },
      { key: "tensao_entrada", label: "Tensão de entrada", type: "select", options: ["110V", "127V", "220V", "Bivolt"] },
      { key: "tensao_saida", label: "Tensão de saída", type: "select", options: TENSOES_110_127_220 },
      { key: "autonomia_minutos", label: "Autonomia", type: "number", unit: "min" },
    ],
  },
];

export function findAssetSpecTemplate(key: string): AssetSpecTemplate | null {
  return ASSET_SPEC_TEMPLATES.find((template) => template.key === key) ?? null;
}