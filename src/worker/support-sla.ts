/**
 * SLA simples do canal "Suporte Facil" (Fase 2, D-104).
 *
 * Regras (documentadas e testadas em `tests/45-platform-support-fase2.spec.ts`):
 *   - o relogio so corre em horario util: segunda a sexta, 08:00–18:00,
 *     fuso America/Sao_Paulo;
 *   - alvos em minutos uteis por prioridade (shared/support-platform.ts);
 *   - o prazo de 1a resposta parte de `created_at`; o de resolucao tambem;
 *   - entrar em `waiting_customer` grava `waiting_started_at` (relogio pausa);
 *     ao sair, o tempo pausado e acumulado em `waiting_seconds` e o MESMO
 *     tempo (de relogio) e somado aos dois prazos (`sla_due_*`);
 *   - mudanca de prioridade recalcula os prazos a partir de `created_at`,
 *     somando `waiting_seconds` (a espera ja acumulada), mantendo a pausa em
 *     curso quando o chamado esta em `waiting_customer`.
 */
import {
  SUPPORT_SLA_FIRST_RESPONSE_MINUTES,
  SUPPORT_SLA_RESOLUTION_MINUTES,
  type SupportPlatformStatus,
  type SupportPriority,
} from "@shared/support-platform";

export const SLA_TIMEZONE = "America/Sao_Paulo";
/** Segunda a sexta, 08:00–18:00 no fuso de SLA. */
const BUSINESS_OPEN_MINUTE = 8 * 60;
const BUSINESS_CLOSE_MINUTE = 18 * 60;

function zoneOffsetMillis(timestamp: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date(timestamp));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  const wallClockAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second"),
  );
  return wallClockAsUtc - timestamp;
}

function isBusinessDay(weekday: number): boolean {
  return weekday >= 1 && weekday <= 5;
}

/** Inicio local (meia-noite) do dia `dayOffset` apos a data local informada. */
function localMidnight(local: Date, dayOffset: number): number {
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset);
}

/**
 * Soma `minutes` de relogio UTIL a partir de `startIso`. Fora do horario util
 * espera a proxima abertura; fins de semana sao pulados.
 */
export function addBusinessMinutes(startIso: string, minutes: number): string {
  let ts = new Date(startIso).getTime();
  let remaining = minutes * 60_000;
  if (remaining <= 0) return new Date(ts).toISOString();

  for (let guard = 0; guard < 120 && remaining > 0; guard += 1) {
    const offset = zoneOffsetMillis(ts, SLA_TIMEZONE);
    // "Relogio de parede" local tratado como UTC apenas para leitura de componentes.
    const local = new Date(ts + offset);
    const weekday = local.getUTCDay();
    const minuteOfDay =
      local.getUTCHours() * 60 + local.getUTCMinutes() + local.getUTCSeconds() / 60;

    if (!isBusinessDay(weekday) || minuteOfDay >= BUSINESS_CLOSE_MINUTE) {
      const next = localMidnight(local, 1) + BUSINESS_OPEN_MINUTE * 60_000;
      ts = next - offset;
      continue;
    }
    if (minuteOfDay < BUSINESS_OPEN_MINUTE) {
      const open = localMidnight(local, 0) + BUSINESS_OPEN_MINUTE * 60_000;
      ts = open - offset;
      continue;
    }
    const close = localMidnight(local, 0) + BUSINESS_CLOSE_MINUTE * 60_000;
    const closeTs = close - offset;
    const available = closeTs - ts;
    if (remaining <= available) return new Date(ts + remaining).toISOString();
    remaining -= available;
    ts = closeTs;
  }
  return new Date(ts).toISOString();
}

export interface SlaDue {
  firstResponseDueAt: string;
  resolutionDueAt: string;
}

/** Prazos de SLA a partir de `createdAt` + espera acumulada (`waitingSeconds`). */
export function computeSlaDue(
  createdAt: string,
  priority: SupportPriority,
  waitingSeconds = 0,
): SlaDue {
  const first = addBusinessMinutes(createdAt, SUPPORT_SLA_FIRST_RESPONSE_MINUTES[priority]);
  const resolution = addBusinessMinutes(createdAt, SUPPORT_SLA_RESOLUTION_MINUTES[priority]);
  const pauseMs = Math.max(0, waitingSeconds) * 1000;
  return {
    firstResponseDueAt: new Date(new Date(first).getTime() + pauseMs).toISOString(),
    resolutionDueAt: new Date(new Date(resolution).getTime() + pauseMs).toISOString(),
  };
}

export interface WaitingColumns {
  platformStatus: SupportPlatformStatus;
  waitingStartedAt: string | null;
  waitingSeconds: number;
  slaDueFirstResponseAt: string | null;
  slaDueResolutionAt: string | null;
}

/**
 * Aplica a transicao de status ao relogio de SLA. Devolve as colunas que
 * devem ser gravadas (o chamador persiste no mesmo UPDATE/statement).
 */
export function applyStatusToSla(
  current: WaitingColumns,
  nextStatus: SupportPlatformStatus,
  nowIso: string,
): WaitingColumns {
  const result: WaitingColumns = { ...current, platformStatus: nextStatus };
  const wasWaiting = current.platformStatus === "waiting_customer";
  const willWait = nextStatus === "waiting_customer";

  if (!wasWaiting && willWait) {
    result.waitingStartedAt = nowIso;
    return result;
  }
  if (wasWaiting && willWait) {
    return result;
  }
  if (wasWaiting && !willWait) {
    const startedAt = current.waitingStartedAt ? new Date(current.waitingStartedAt).getTime() : NaN;
    const nowMs = new Date(nowIso).getTime();
    const pausedMs = Number.isFinite(startedAt) ? Math.max(0, nowMs - startedAt) : 0;
    result.waitingStartedAt = null;
    result.waitingSeconds = current.waitingSeconds + Math.round(pausedMs / 1000);
    result.slaDueFirstResponseAt = current.slaDueFirstResponseAt
      ? new Date(new Date(current.slaDueFirstResponseAt).getTime() + pausedMs).toISOString()
      : null;
    result.slaDueResolutionAt = current.slaDueResolutionAt
      ? new Date(new Date(current.slaDueResolutionAt).getTime() + pausedMs).toISOString()
      : null;
  }
  return result;
}
