/**
 * Tipos compartilhados entre backend e frontend.
 *
 * Convenção de quantidades: a API trafega quantidades como NÚMERO decimal
 * (ex: 12.5). Internamente o banco armazena inteiros em milli-unidades
 * (1000 = 1 unidade de consumo) para garantir aritmética exata e ausência de
 * deriva de ponto flutuante nos saldos.
 */

import type { BrandingInfo } from "./branding";

export type Id = string;
export type IsoDateTime = string;
export type IsoDate = string;

/* -------------------------------------------------------------------------- */
/* Enumerações de dominio com rótulos em pt-BR                                */
/* -------------------------------------------------------------------------- */

export const MOVEMENT_TYPES = [
  "purchase_receipt",
  "issue",
  "transfer",
  "replenish",
  "consumption",
  "maintenance_use",
  "return",
  "loss",
  "inventory_adjust",
  "correction",
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const MOVEMENT_TYPE_LABEL: Record<MovementType, string> = {
  purchase_receipt: "Entrada por recebimento de compra",
  issue: "Saída definitiva",
  transfer: "Transferência entre locais",
  replenish: "Reposição de ambiente",
  consumption: "Consumo operacional",
  maintenance_use: "Consumo em manutenção",
  return: "Devolução ao estoque",
  loss: "Perda ou descarte",
  inventory_adjust: "Ajuste de inventário",
  correction: "Lançamento corretivo",
};

export const TICKET_STATUS = [
  "open",
  "in_progress",
  "waiting_material",
  "resolved",
  "converted",
  "cancelled",
] as const;
export type TicketStatus = (typeof TICKET_STATUS)[number];

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Aberto",
  in_progress: "Em andamento",
  waiting_material: "Aguardando material",
  resolved: "Resolvido",
  converted: "Convertido em OS",
  cancelled: "Cancelado",
};

export const WORK_ORDER_STATUS = [
  "open",
  "planned",
  "in_progress",
  "waiting_material",
  "done",
  "cancelled",
] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUS)[number];

export const WORK_ORDER_STATUS_LABEL: Record<WorkOrderStatus, string> = {
  open: "Aberta",
  planned: "Planejada",
  in_progress: "Em andamento",
  waiting_material: "Aguardando material",
  done: "Concluída",
  cancelled: "Cancelada",
};

/** Transições permitidas de ordem de serviço (validadas no backend). */
export const WORK_ORDER_TRANSITIONS: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  open: ["planned", "in_progress", "waiting_material", "cancelled"],
  planned: ["in_progress", "waiting_material", "cancelled"],
  in_progress: ["waiting_material", "done", "cancelled"],
  waiting_material: ["in_progress", "done", "cancelled"],
  done: [],
  cancelled: [],
};

/** Transições permitidas de ticket (validadas no backend). */
export const TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ["in_progress", "waiting_material", "resolved", "converted", "cancelled"],
  in_progress: ["waiting_material", "resolved", "converted", "cancelled"],
  waiting_material: ["in_progress", "resolved", "converted", "cancelled"],
  resolved: [],
  converted: [],
  cancelled: [],
};

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Baixa",
  normal: "Normal",
  high: "Alta",
  urgent: "Urgente",
};

export const PURCHASE_STATUS = [
  "draft",
  "pending_approval",
  "approved",
  "rejected",
  "quoting",
  "quote_returned",
  "quote_approved",
  "purchasing",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUS)[number];

/** Versão do fluxo de compras. 1 = legado (aprovação única); 2 = corporativo. */
export const PURCHASE_WORKFLOW_VERSION = [1, 2] as const;
export type PurchaseWorkflowVersion = (typeof PURCHASE_WORKFLOW_VERSION)[number];

/**
 * Revisão do fluxo corporativo. 2 = fluxo com Direção; 3 = fluxo por setor,
 * com autorização do responsável de Compras e modos cotação/orçamento/direta.
 */
export const PURCHASE_FLOW_REVISION = [1, 2, 3] as const;
export type PurchaseFlowRevision = (typeof PURCHASE_FLOW_REVISION)[number];

export const PURCHASE_MODE = ["quote", "budget", "direct"] as const;
export type PurchaseMode = (typeof PURCHASE_MODE)[number];

export const PURCHASE_MODE_LABEL: Record<PurchaseMode, string> = {
  quote: "Cotação com vários fornecedores",
  budget: "Orçamento de fornecedor único",
  direct: "Compra direta",
};

export const PURCHASE_MODE_SHORT_LABEL: Record<PurchaseMode, string> = {
  quote: "Cotação",
  budget: "Orçamento",
  direct: "Compra direta",
};

/** Forma de pagamento cadastrada; as políticas vêm do servidor. */
export interface PaymentMethod {
  id: string;
  code: string;
  name: string;
  requiresAuthorization: boolean;
  requiresQuote: boolean;
  isActive: boolean;
  sortOrder: number;
  notes: string | null;
}

export const PURCHASE_APPROVAL_STAGE = [
  "triage",
  "manager",
  "direction",
  "purchasing",
  "buyer",
  "award",
  "receipt",
  "completed",
] as const;
export type PurchaseApprovalStage = (typeof PURCHASE_APPROVAL_STAGE)[number];

export const PURCHASE_APPROVAL_STAGE_LABEL: Record<PurchaseApprovalStage, string> = {
  triage: "Triagem de compras",
  manager: "Gestor do setor",
  direction: "Direção",
  purchasing: "Aprovação de Compras",
  buyer: "Comprador",
  award: "Adjudicação",
  receipt: "Recebimento",
  completed: "Concluída",
};

export const PURCHASE_ROUTING = ["standard", "direct_to_purchasing"] as const;
export type PurchaseRouting = (typeof PURCHASE_ROUTING)[number];

export const PURCHASE_BUDGET_STATUS = ["pending", "approved", "rejected", "not_required"] as const;
export type PurchaseBudgetStatus = (typeof PURCHASE_BUDGET_STATUS)[number];

export const PURCHASE_BUDGET_STATUS_LABEL: Record<PurchaseBudgetStatus, string> = {
  pending: "Aguardando análise",
  approved: "Orçamento aprovado",
  rejected: "Orçamento recusado",
  not_required: "Não se aplica",
};

export const PURCHASE_STATUS_LABEL: Record<PurchaseStatus, string> = {
  draft: "Rascunho",
  pending_approval: "Pendente de aprovação",
  approved: "Aprovada",
  rejected: "Rejeitada",
  quoting: "Em cotação",
  quote_returned: "Cotação retornada",
  quote_approved: "Cotação aprovada",
  purchasing: "Em compra",
  ordered: "Pedido realizado",
  partially_received: "Parcialmente recebido",
  received: "Recebido integralmente",
  cancelled: "Cancelado",
};

/**
 * Divisão definida pelo gestor na análise (F-01): o item segue como compra
 * direta ou passa pelo ciclo de cotação com propostas de fornecedor (F-02).
 */
export const PURCHASE_ITEM_MODE = ["direct", "quote"] as const;
export type PurchaseItemMode = (typeof PURCHASE_ITEM_MODE)[number];

export const PURCHASE_ITEM_MODE_LABEL: Record<PurchaseItemMode, string> = {
  direct: "Compra direta",
  quote: "Cotação",
};

export const PURCHASE_ITEM_STATUS = [
  "pending",
  "approved",
  "rejected",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
] as const;
export type PurchaseItemStatus = (typeof PURCHASE_ITEM_STATUS)[number];

export const PURCHASE_ITEM_STATUS_LABEL: Record<PurchaseItemStatus, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
  ordered: "Pedido realizado",
  partially_received: "Parcialmente recebido",
  received: "Recebido",
  cancelled: "Cancelado",
};

/**
 * Linha do tempo da solicitação de compra (F-05): rotulos pt-BR para as acoes
 * registradas na auditoria (`audit_log.action`). Acoes desconhecidas aparecem
 * como estao -- a linha do tempo nunca esconde um evento.
 */
export const PURCHASE_EVENT_LABEL: Record<string, string> = {
  "purchase_request.create": "Solicitação criada",
  "purchase_request.auto_approved": "Solicitação criada e aprovada automaticamente",
  "purchase_request.update": "Solicitação editada",
  "purchase_request.submit": "Enviada para Compras",
  "purchase_request.triage_completed": "Triagem de Compras concluída",
  "purchase_request.manager_approved": "Aprovada pelo gestor do setor",
  "purchase_request.alignment_requested": "Alinhamento solicitado ao solicitante",
  "purchase_request.purchasing_authorized": "Aprovada pelo gestor de Compras",
  "purchase_request.approved": "Aprovada",
  "purchase_request.send_to_purchasing": "Enviada diretamente ao setor de compras",
  "purchase_request.send_to_direction": "Enviada à Direção para análise de orçamento",
  "purchase_request.authorize_direct": "Compra direta autorizada pelo setor de compras",
  "purchase_request.rejected": "Recusada",
  "purchase_request.quoting": "Encaminhada para cotação",
  "purchase_request.purchasing": "Marcada em compra",
  "purchase_request.order": "Pedido registrado",
  "purchase_request.orders": "Pedidos por fornecedor registrados",
  "purchase_request.cancel": "Solicitação cancelada",
  "purchase_award.create": "Cotação adjudicada por item",
  "purchase_quote.create": "Proposta registrada",
  "purchase_quote.update": "Proposta atualizada",
  "purchase_quote.return": "Cotação devolvida para aprovação",
  "purchase_quote.approve": "Proposta aprovada",
  "purchase_quote.reject": "Proposta recusada",
  "purchase_receipt.confirm": "Recebimento confirmado",
};

export const INVENTORY_STATUS = ["open", "closed", "cancelled"] as const;
export type InventoryStatus = (typeof INVENTORY_STATUS)[number];

export const INVENTORY_STATUS_LABEL: Record<InventoryStatus, string> = {
  open: "Aberto",
  closed: "Encerrado",
  cancelled: "Cancelado",
};

export const INVENTORY_ITEM_STATUS = ["pending", "counted", "divergent", "adjusted", "skipped"] as const;
export type InventoryItemStatus = (typeof INVENTORY_ITEM_STATUS)[number];

export const INVENTORY_ITEM_STATUS_LABEL: Record<InventoryItemStatus, string> = {
  pending: "Pendente de contagem",
  counted: "Inventariado",
  divergent: "Com divergência",
  adjusted: "Ajustado",
  skipped: "Dispensado",
};

export const CONSUMPTION_STATUS = ["draft", "registered", "cancelled"] as const;
export type ConsumptionStatus = (typeof CONSUMPTION_STATUS)[number];

export const CONSUMPTION_STATUS_LABEL: Record<ConsumptionStatus, string> = {
  draft: "Rascunho",
  registered: "Registrado",
  cancelled: "Cancelado",
};

/* -------------------------------------------------------------------------- */
/* DTOs                                                                       */
/* -------------------------------------------------------------------------- */

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface SessionUser {
  id: Id;
  name: string;
  email: string;
  roleId: Id;
  roleCode: string;
  roleName: string;
  unitId: Id | null;
  departmentId: Id | null;
  departmentName: string | null;
  departmentIsPurchasing: boolean;
  managedDepartmentIds: Id[];
  mustChangePassword: boolean;
  permissions: string[];
  locationScope: Id[];
  /** Tema escolhido pelo usuário; `null` = seguir o tema padrão do sistema. */
  theme: string | null;
  /** Super-admin da plataforma (D-84); sem acesso a dados de empresa. */
  isPlatformAdmin: boolean;
}

/**
 * Dados de apresentação da instalação: usados pela interface para exibir o nome
 * da empresa e formatar datas no fuso configurado (`settings.company.timezone`),
 * além do tema padrão do sistema (`settings['ui.theme']`).
 */
export interface AppInfo {
  companyName: string | null;
  timezone: string;
  theme: string;
  /** Identidade visual da empresa (F4). Campo aditivo: clientes antigos ignoram. */
  branding?: BrandingInfo;
  /**
   * true enquanto a empresa não concluiu o assistente de primeira
   * configuração (0.31.0). Flag única por empresa (`setup.completed_at`);
   * campo aditivo — clientes antigos ignoram.
   */
  initialSetupRequired: boolean;
}

export interface LoginResponse {
  user: SessionUser;
  app: AppInfo;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* -------------------------------------------------------------------------- */
/* Utilitarios de conversão milli-unidade <-> decimal                         */
/* -------------------------------------------------------------------------- */

export const MILLI = 1000;

/** Converte um decimal (ex: 12.5) em milli-unidades (12500). */
export function toMilli(value: number): number {
  return Math.round(value * MILLI);
}

/** Converte milli-unidades em decimal. */
export function fromMilli(value: number): number {
  return value / MILLI;
}

/**
 * Formata milli-unidades para exibição usando virgula decimal,
 * sem zeros a direita desnecessarios.
 */
export function formatQty(milli: number, options?: { maxDecimals?: number }): string {
  const maxDecimals = options?.maxDecimals ?? 3;
  const value = fromMilli(milli);
  const fixed = value.toFixed(maxDecimals);
  const trimmed = fixed.replace(/\.?0+$/, "");
  return (trimmed === "" ? "0" : trimmed).replace(".", ",");
}

/** Le uma quantidade em formato brasileiro/americano e devolve milli-unidades. */
export function parseQtyToMilli(input: string | number): number | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return toMilli(input);
  }
  const raw = String(input).trim().replace(/\s/g, "");
  if (raw === "") return null;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return toMilli(value);
}

/* -------------------------------------------------------------------------- */
/* LGPD - Base legal para tratamento de dados (Art. 7º, Lei 13.709/2018)      */
/* -------------------------------------------------------------------------- */

export interface LegalBase {
  id: Id;
  code: string;
  name: string;
  description: string | null;
  article_ref: string | null;
  is_active: boolean;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export interface LegalBaseCreate {
  code: string;
  name: string;
  description?: string | null;
  article_ref?: string | null;
}

export interface LegalBaseUpdate {
  name?: string | null;
  description?: string | null;
  article_ref?: string | null;
  is_active?: boolean | null;
}

export interface DataProcessingOperation {
  id: Id;
  code: string;
  name: string;
  description: string | null;
  legal_base_id: Id;
  legal_base_code: string | null;
  legal_base_name: string | null;
  purpose: string;
  data_categories: string[];      // JSON armazenado no banco
  data_subjects: string[];        // JSON armazenado no banco
  retention_period: string | null;
  retention_justification: string | null;
  controller: string | null;
  dpo_contact: string | null;
  is_active: boolean;
  created_by: Id;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
  deleted_at: string | null;
  deleted_by: Id | null;
}

export interface DataProcessingOperationCreate {
  name: string;
  description?: string | null;
  legal_base_id: Id;
  purpose: string;
  data_categories: string[];
  data_subjects: string[];
  retention_period?: string | null;
  retention_justification?: string | null;
  controller?: string | null;
  dpo_contact?: string | null;
}

export interface DataProcessingOperationUpdate {
  name?: string | null;
  description?: string | null;
  legal_base_id?: Id | null;
  purpose?: string | null;
  data_categories?: string[] | null;
  data_subjects?: string[] | null;
  retention_period?: string | null;
  retention_justification?: string | null;
  controller?: string | null;
  dpo_contact?: string | null;
  is_active?: boolean | null;
}

/* -------------------------------------------------------------------------- */
/* LGPD - Titulares de dados e consentimento (Art. 8º, Lei 13.709/2018)       */
/* -------------------------------------------------------------------------- */

export interface DataSubject {
  id: Id;
  code: string;
  name: string;
  email: string | null;
  document: string | null;
  role: string;
  is_active: boolean;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export interface DataSubjectCreate {
  code: string;
  name: string;
  email?: string | null;
  document?: string | null;
  role?: string | null;
}

export interface DataSubjectUpdate {
  name?: string | null;
  email?: string | null;
  document?: string | null;
  role?: string | null;
  is_active?: boolean | null;
}

export interface Consent {
  id: Id;
  code: string;
  data_subject_id: Id;
  data_subject_code: string | null;
  data_subject_name: string | null;
  operation_id: Id;
  operation_code: string | null;
  operation_name: string | null;
  legal_base_id: Id;
  legal_base_code: string | null;
  legal_base_name: string | null;
  medium: string;
  consented_at: string;
  consented_by: Id;
  consented_by_name: string | null;
  text_version: string;
  highlighted_clause: boolean;
  ip_address: string | null;
  user_agent: string | null;
  status: string;
  revoked_at: string | null;
  revoked_by: Id | null;
  revoked_by_name: string | null;
  revocation_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConsentCreate {
  data_subject_id: Id;
  operation_id: Id;
  legal_base_id: Id;
  medium: string;
  text_version: string;
  highlighted_clause: boolean;
  ip_address?: string | null;
  user_agent?: string | null;
}

export interface ConsentUpdate {
  medium?: string | null;
  text_version?: string | null;
  highlighted_clause?: boolean | null;
  ip_address?: string | null;
  user_agent?: string | null;
  status?: string | null;
  revocation_reason?: string | null;
}

export interface ConsentRevoke {
  revocation_reason?: string | null;
}

/* -------------------------------------------------------------------------- */
/* LGPD - Encarregado (DPO) - Art. 41, Lei 13.709/2018                        */
/* -------------------------------------------------------------------------- */

export interface DataProtectionOfficer {
  id: Id;
  code: string;
  name: string;
  email: string;
  phone: string | null;
  department: string | null;
  active_from: string;
  active_until: string | null;
  is_active: boolean;
  created_by: Id;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
  deactivated_at: string | null;
  deactivated_by: Id | null;
  deactivation_reason: string | null;
}

export interface DataProtectionOfficerCreate {
  code: string;
  name: string;
  email: string;
  phone?: string | null;
  department?: string | null;
  active_from: string;
  active_until?: string | null;
}

export interface DataProtectionOfficerUpdate {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  department?: string | null;
  active_from?: string | null;
  active_until?: string | null;
  is_active?: boolean | null;
}

/* -------------------------------------------------------------------------- */
/* LGPD - Direitos do titular (Arts. 18 e 19, Lei 13.709/2018)                */
/* -------------------------------------------------------------------------- */

export interface DataSubjectRequest {
  id: Id;
  code: string;
  data_subject_id: Id;
  data_subject_code: string | null;
  data_subject_name: string | null;
  request_type: string;
  status: string;
  requested_at: string;
  due_date: string;
  responded_at: string | null;
  response_summary: string | null;
  response_details: string | null;
  responsible_user_id: Id | null;
  responsible_user_name: string | null;
  created_by: Id;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export interface DataSubjectRequestCreate {
  data_subject_id: Id;
  request_type: string;
  requested_at: string;
  response_summary?: string | null;
  response_details?: string | null;
  responsible_user_id?: Id | null;
}

export interface DataSubjectRequestUpdate {
  status?: string | null;
  response_summary?: string | null;
  response_details?: string | null;
  responsible_user_id?: Id | null;
  responded_at?: string | null;
}

/* -------------------------------------------------------------------------- */
/* LGPD - Medidas de segurança (Arts. 46 e 49, Lei 13.709/2018)               */
/* -------------------------------------------------------------------------- */

export interface SecurityMeasure {
  id: Id;
  code: string;
  name: string;
  description: string | null;
  type: string;
  category: string;
  implementation_status: string;
  responsible_user_id: Id | null;
  responsible_user_name: string | null;
  review_frequency: string | null;
  last_review_at: string | null;
  next_review_at: string | null;
  evidence: string | null;
  is_active: boolean;
  deactivated_at: string | null;
  deactivated_by: Id | null;
  deactivation_reason: string | null;
  created_by: Id;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export interface SecurityMeasureCreate {
  code: string;
  name: string;
  description?: string | null;
  type: string;
  category: string;
  implementation_status?: string | null;
  responsible_user_id?: Id | null;
  review_frequency?: string | null;
  last_review_at?: string | null;
  next_review_at?: string | null;
  evidence?: string | null;
}

export interface SecurityMeasureUpdate {
  name?: string | null;
  description?: string | null;
  type?: string | null;
  category?: string | null;
  implementation_status?: string | null;
  responsible_user_id?: Id | null;
  review_frequency?: string | null;
  last_review_at?: string | null;
  next_review_at?: string | null;
  evidence?: string | null;
  is_active?: boolean | null;
}

/* -------------------------------------------------------------------------- */
/* LGPD - Incidentes de segurança (Art. 48, Lei 13.709/2018)                  */
/* -------------------------------------------------------------------------- */

export interface SecurityIncident {
  id: Id;
  code: string;
  title: string;
  description: string;
  severity: string;
  detected_at: string;
  data_affected: string;
  subjects_affected: string;
  security_measures: string | null;
  risks: string | null;
  communication_delay_reason: string | null;
  mitigation_measures: string | null;
  status: string;
  anpd_notified_at: string | null;
  subjects_notified_at: string | null;
  notification_medium: string | null;
  responsible_user_id: Id | null;
  responsible_user_name: string | null;
  resolved_at: string | null;
  resolution_summary: string | null;
  created_by: Id;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

export interface SecurityIncidentCreate {
  title: string;
  description: string;
  severity?: string | null;
  detected_at: string;
  data_affected: string;
  subjects_affected: string;
  security_measures?: string | null;
  risks?: string | null;
  communication_delay_reason?: string | null;
  mitigation_measures?: string | null;
  responsible_user_id?: Id | null;
}

export interface SecurityIncidentUpdate {
  title?: string | null;
  description?: string | null;
  severity?: string | null;
  detected_at?: string | null;
  data_affected?: string | null;
  subjects_affected?: string | null;
  security_measures?: string | null;
  risks?: string | null;
  communication_delay_reason?: string | null;
  mitigation_measures?: string | null;
  status?: string | null;
  anpd_notified_at?: string | null;
  subjects_notified_at?: string | null;
  notification_medium?: string | null;
  responsible_user_id?: Id | null;
  resolved_at?: string | null;
  resolution_summary?: string | null;
}

/* -------------------------------------------------------------------------- */
/* SaaS multi-tenant - Empresa (tenant)                                       */
/* -------------------------------------------------------------------------- */

export const COMPANY_STATUS = ["trial", "active", "suspended"] as const;
export type CompanyStatus = (typeof COMPANY_STATUS)[number];

export const COMPANY_STATUS_LABEL: Record<CompanyStatus, string> = {
  trial: "Em teste",
  active: "Ativa",
  suspended: "Suspensa",
};

/**
 * Empresa (tenant) dona de todo dado operacional. A empresa padrao criada na
 * migration 0035 e `cmp_corpservices` (slug `corpservices`); o isolamento por
 * empresa entra nas fases seguintes (F2/F3).
 */
export interface Company {
  id: Id;
  slug: string;
  legal_name: string;
  trade_name: string;
  cnpj: string | null;
  status: CompanyStatus;
  plan: string;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}
