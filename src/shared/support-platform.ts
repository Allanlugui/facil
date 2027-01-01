/**
 * Canal "Suporte Facil" (plataforma) — taxonomia, prioridades, status e SLA.
 *
 * Contrato compartilhado entre Worker (validação no servidor) e cliente
 * (selects/rótulos). Nenhum texto livre entra no enum: a categoria é sempre
 * um código controlado desta lista.
 */

export const SUPPORT_PLATFORM_CATEGORIES = [
  "ACE-01",
  "ACE-02",
  "ACE-03",
  "ACE-04",
  "MAIL-01",
  "MARCA-01",
  "LOGIN-01",
  "BUG-01",
  "SYNC-01",
  "PERF-01",
  "ANEXO-01",
  "USO-01",
  "USO-02",
  "LGPD-01",
  "LGPD-02",
  "ACC-01",
  "ACC-02",
  "FEAT-01",
  "PLAN-01",
  "INC-01",
  "SEG-01",
  "OUTRO",
] as const;

export type SupportPlatformCategory = (typeof SUPPORT_PLATFORM_CATEGORIES)[number];

export const SUPPORT_PLATFORM_CATEGORY_LABEL: Record<SupportPlatformCategory, string> = {
  "ACE-01": "Acesso — login bloqueado",
  "ACE-02": "Acesso — senha esquecida",
  "ACE-03": "Acesso — sessão expirada",
  "ACE-04": "Acesso — permissão/visibilidade",
  "MAIL-01": "E-mails não chegam",
  "MARCA-01": "Marca/identidade visual",
  "LOGIN-01": "Login e autenticação",
  "BUG-01": "Erro ou comportamento inesperado",
  "SYNC-01": "Sincronização / dados divergentes",
  "PERF-01": "Lentidão ou desempenho",
  "ANEXO-01": "Anexos e downloads",
  "USO-01": "Dúvida de uso",
  "USO-02": "Treinamento / orientação",
  "LGPD-01": "LGPD — exportação de dados",
  "LGPD-02": "LGPD — eliminação/retenção",
  "ACC-01": "Conta de usuário / perfil",
  "ACC-02": "Equipe e permissões",
  "FEAT-01": "Sugestão de melhoria",
  "PLAN-01": "Plano / contratação",
  "INC-01": "Incidente crítico (sistema fora)",
  "SEG-01": "Suspeita de segurança",
  OUTRO: "Outro assunto",
};

export const SUPPORT_PRIORITIES = ["p0", "p1", "p2", "p3"] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_PRIORITY_LABEL: Record<SupportPriority, string> = {
  p0: "P0 — Urgente",
  p1: "P1 — Alta",
  p2: "P2 — Normal",
  p3: "P3 — Baixa",
};

export const SUPPORT_PLATFORM_STATUSES = [
  "new",
  "in_progress",
  "waiting_customer",
  "waiting_internal",
  "resolved",
  "closed",
] as const;
export type SupportPlatformStatus = (typeof SUPPORT_PLATFORM_STATUSES)[number];

export const SUPPORT_PLATFORM_STATUS_LABEL: Record<SupportPlatformStatus, string> = {
  new: "Novo",
  in_progress: "Em atendimento",
  waiting_customer: "Aguardando cliente",
  waiting_internal: "Aguardando interno",
  resolved: "Resolvido",
  closed: "Fechado",
};

export const SUPPORT_MESSAGE_VISIBILITIES = ["public", "internal"] as const;
export type SupportMessageVisibility = (typeof SUPPORT_MESSAGE_VISIBILITIES)[number];

/** Alvos de SLA em MINUTOS ÚTEIS (seg–sex 08:00–18:00 America/Sao_Paulo). */
export const SUPPORT_SLA_FIRST_RESPONSE_MINUTES: Record<SupportPriority, number> = {
  p0: 15,
  p1: 120,
  p2: 480,
  p3: 1440,
};

export const SUPPORT_SLA_RESOLUTION_MINUTES: Record<SupportPriority, number> = {
  p0: 240,
  p1: 480,
  p2: 2400,
  p3: 5760,
};

/**
 * Prioridade inicial derivada da categoria: incidente crítico e suspeita de
 * segurança entram como P0; bloqueios de acesso entram como P1; o resto P2.
 */
export function priorityForCategory(category: SupportPlatformCategory): SupportPriority {
  if (category === "INC-01" || category === "SEG-01") return "p0";
  if (category === "ACE-01" || category === "ACE-02" || category === "ACE-03") return "p1";
  return "p2";
}

/**
 * Transições válidas de `platform_status`. `closed` é terminal (encerramento
 * definitivo do chamado; reabertura exige novo chamado).
 */
export const SUPPORT_PLATFORM_TRANSITIONS: Record<SupportPlatformStatus, SupportPlatformStatus[]> = {
  new: ["in_progress", "waiting_customer", "waiting_internal", "resolved", "closed"],
  in_progress: ["waiting_customer", "waiting_internal", "resolved", "closed"],
  waiting_customer: ["in_progress", "waiting_internal", "resolved", "closed"],
  waiting_internal: ["in_progress", "waiting_customer", "resolved", "closed"],
  resolved: ["in_progress", "closed"],
  // Reabertura de chamado arquivado/fechado volta para `in_progress` e limpa `archived_at`.
  closed: ["in_progress"],
};

/** Ano no fuso da aplicação (America/Sao_Paulo), como em `buildCode`. */
function appYear(date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
  }).formatToParts(date);
  return Number(parts.find((part) => part.type === "year")?.value ?? date.getUTCFullYear());
}

/** Protocolo publico unico: `FAC-<ano>-<seq 6 digitos>` (sequencial global). */
export function buildSupportProtocol(sequence: number, year = appYear()): string {
  return `FAC-${year}-${String(sequence).padStart(6, "0")}`;
}

/** Grupos de situacao usados na fila e nas contagens. */
export type SupportSituation = "open" | "pending" | "in_progress" | "finished";

export const SUPPORT_SITUATION_STATUSES: Record<SupportSituation, SupportPlatformStatus[]> = {
  open: ["new"],
  pending: ["waiting_customer", "waiting_internal"],
  in_progress: ["in_progress"],
  finished: ["resolved", "closed"],
};

export function situationForStatus(status: string): SupportSituation {
  if (status === "new") return "open";
  if (status === "waiting_customer" || status === "waiting_internal") return "pending";
  if (status === "in_progress") return "in_progress";
  return "finished";
}

/** Status legado (`support_requests.status`) espelhando `platform_status`. */
export function legacyStatusForPlatformStatus(
  platformStatus: SupportPlatformStatus,
): "queued" | "in_progress" | "resolved" {
  if (platformStatus === "new") return "queued";
  if (platformStatus === "resolved" || platformStatus === "closed") return "resolved";
  return "in_progress";
}

export function isOpenPlatformStatus(status: string): boolean {
  return (
    status === "new" ||
    status === "in_progress" ||
    status === "waiting_customer" ||
    status === "waiting_internal"
  );
}
