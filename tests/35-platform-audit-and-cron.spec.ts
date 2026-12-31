import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src/worker/index";
import { hashPassword } from "../src/worker/util";
import {
  Api,
  assert,
  login,
  queryAll,
  queryOne,
  resetDatabase,
  setupAdmin,
  type Actor,
} from "./helpers";

/**
 * 35: release 0.30.0 — auditoria da plataforma (`GET /api/platform/audit`)
 * escopada em `cmp_platform` e correção do cron do outbox (`scheduled` com
 * `event.cron` igual à expressão cron de 5 minutos configurada no wrangler).
 *
 * A auditoria da plataforma é a fonte do Painel Plataforma externo: nunca
 * pode devolver eventos de empresas clientes e recusa filtro por empresa.
 * O cron só existia com o guard `event.cron === "outbox-consumer"`, que
 * nunca casa com o gatilho real de 5 minutos; o teste chama o handler
 * `scheduled` do Worker com a expressão cron real e prova o consumo.
 */

const DEFAULT_COMPANY_ID = "cmp_corpservices";
const PLATFORM_COMPANY_ID = "cmp_platform";
const PLATFORM_EMAIL = "plataforma@facil.test";
const PLATFORM_PASSWORD = "PlataformaAdmin#2026";
const PLATFORM_USER_ID = "user_platform_test";

async function seedPlatformAdmin(): Promise<Actor> {
  const hashed = await hashPassword(PLATFORM_PASSWORD);
  const ts = "2026-12-27T00:00:00.000Z";
  await env.DB.prepare(
    `INSERT INTO users
       (id, company_id, name, email, password_hash, password_salt, password_iterations,
        role_id, is_active, must_change_password, is_platform_admin, created_at, updated_at)
     VALUES (?, ?, 'Administrador da Plataforma', ?, ?, ?, ?, 'role_platform_admin', 1, 0, 1, ?, ?)`,
  )
    .bind(
      PLATFORM_USER_ID,
      PLATFORM_COMPANY_ID,
      PLATFORM_EMAIL,
      hashed.hash,
      hashed.salt,
      hashed.iterations,
      ts,
      ts,
    )
    .run();
  const api = await login(PLATFORM_EMAIL, PLATFORM_PASSWORD);
  return {
    api,
    id: PLATFORM_USER_ID,
    email: PLATFORM_EMAIL,
    password: PLATFORM_PASSWORD,
    name: "Administrador da Plataforma",
  };
}

interface AuditItem {
  id: string;
  module: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  actorId: string | null;
  actorName: string;
  result: string;
  reason: string | null;
  createdAt: string;
}

interface AuditList {
  items: AuditItem[];
  total: number;
  limit: number;
  offset: number;
}

describe("35a: GET /api/platform/audit (escopo cmp_platform)", () => {
  let adminA: Actor;
  let platform: Actor;

  beforeEach(async () => {
    await resetDatabase();
    adminA = await setupAdmin();
    platform = await seedPlatformAdmin();
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await resetDatabase();
  });

  it("nega anonimo (401), tenant (403) e filtro por empresa (400)", async () => {
    expect((await new Api().get("/api/platform/audit")).status).toBe(401);

    const tenant = await adminA.api.get("/api/platform/audit");
    expect(tenant.status).toBe(403);

    for (const query of [
      "?companyId=cmp_corpservices",
      "?company_id=cmp_corpservices",
      "?limit=5&companyId=cmp_platform",
    ]) {
      const denied = await platform.api.get<{ error?: { code?: string } }>(`/api/platform/audit${query}`);
      expect(denied.status, query).toBe(400);
      expect(denied.body.error?.code).toBe("BAD_REQUEST");
    }

    // Params fora da allowlist/faixa também são 400.
    for (const query of [
      "?limit=0",
      "?limit=101",
      "?limit=abc",
      "?offset=-1",
      "?offset=1.5",
      "?action=bad%20action!",
      "?entityId=bad%20id!",
    ]) {
      const bad = await platform.api.get(`/api/platform/audit${query}`);
      expect(bad.status, query).toBe(400);
    }
  });

  it("devolve somente eventos de cmp_platform, com paginacao e filtros por action/entityId", async () => {
    // Evento real de tenant (marcador) que NUNCA pode aparecer.
    await env.DB.prepare(
      `INSERT INTO audit_log
         (id, company_id, actor_id, actor_name, module, action, entity_type, entity_id, result, created_at)
       VALUES ('audit_tenant_marker', ?, ?, 'Tenant Admin', 'tenant', 'tenant.marker', 'company', ?, 'success', ?)`,
    )
      .bind(DEFAULT_COMPANY_ID, adminA.id, DEFAULT_COMPANY_ID, "2026-12-30T12:00:00.000Z")
      .run();

    // Ações reais da plataforma via API: exportar a empresa padrão grava
    // `company.export` em cmp_platform (duas vezes para paginação).
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const exported = await platform.api.fetchRaw(
        "GET",
        `/api/platform/companies/${DEFAULT_COMPANY_ID}/export?reason=Teste`,
      );
      expect(exported.status).toBe(200);
      await exported.arrayBuffer();
    }

    const platformCount = await queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM audit_log WHERE company_id = ?",
      [PLATFORM_COMPANY_ID],
    );
    assert(platformCount && platformCount.total >= 2, "auditoria da plataforma sem eventos de export");

    const listed = await platform.api.get<AuditList>("/api/platform/audit?limit=100");
    expect(listed.status).toBe(200);
    expect(listed.body.limit).toBe(100);
    expect(listed.body.offset).toBe(0);
    expect(listed.body.total).toBe(platformCount.total);
    expect(listed.body.items.length).toBeGreaterThanOrEqual(2);
    expect(listed.body.items.some((item) => item.id === "audit_tenant_marker")).toBe(false);
    expect(listed.body.items.some((item) => item.action === "tenant.marker")).toBe(false);
    expect(listed.body.items.some((item) => item.action === "company.export")).toBe(true);

    // Todos os itens existem na auditoria da plataforma (confere no banco).
    const platformIds = new Set(
      (
        await queryAll<{ id: string }>("SELECT id FROM audit_log WHERE company_id = ?", [
          PLATFORM_COMPANY_ID,
        ])
      ).map((row) => row.id),
    );
    for (const item of listed.body.items) {
      expect(platformIds.has(item.id), `item ${item.id} nao e da plataforma`).toBe(true);
      expect(typeof item.actorName).toBe("string");
      expect(typeof item.createdAt).toBe("string");
      expect(item.result === "success" || item.result === "failure").toBe(true);
    }

    // Ordenação: created_at DESC, id DESC (o primeiro item e o mais recente).
    const first = listed.body.items[0];
    assert(first, "lista vazia");
    expect(first.action).toBe("company.export");

    // Filtro action permite somente a allowlist de caracteres e escopa em sessão.
    const filtered = await platform.api.get<AuditList>("/api/platform/audit?action=company.export");
    expect(filtered.status).toBe(200);
    expect(filtered.body.items.length).toBe(2);
    expect(filtered.body.total).toBe(2);
    expect(filtered.body.items.every((item) => item.action === "company.export")).toBe(true);

    // Filtro entityId funciona (empresa exportada) e ainda escopa em cmp_platform.
    const byEntity = await platform.api.get<AuditList>(
      `/api/platform/audit?entityId=${DEFAULT_COMPANY_ID}`,
    );
    expect(byEntity.status).toBe(200);
    expect(byEntity.body.total).toBe(2);
    expect(byEntity.body.items.every((item) => item.entityId === DEFAULT_COMPANY_ID)).toBe(true);

    // Paginacao por limit/offset devolve itens distintos.
    const page1 = await platform.api.get<AuditList>("/api/platform/audit?limit=1&offset=0");
    const page2 = await platform.api.get<AuditList>("/api/platform/audit?limit=1&offset=1");
    expect(page1.status).toBe(200);
    expect(page2.status).toBe(200);
    expect(page1.body.items.length).toBe(1);
    expect(page2.body.items.length).toBe(1);
    expect(page1.body.limit).toBe(1);
    expect(page2.body.offset).toBe(1);
    expect(page1.body.items[0]?.id).not.toBe(page2.body.items[0]?.id);
  });
});

describe("35b: cron do outbox — scheduled com event.cron = '*/5 * * * *'", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await resetDatabase();
  });

  it("processa a linha pendente do integration_outbox usando a expressao cron real", async () => {
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO integration_outbox
         (id, company_id, event_type, aggregate_type, aggregate_id, idempotency_key,
          payload_json, status, attempts, next_attempt_at, last_error, created_at, processed_at)
       VALUES (?, ?, 'purchase.created', 'purchase_request', 'req_test', 'idem-cron-test',
               ?, 'pending', 0, NULL, NULL, ?, NULL)`,
    )
      .bind("outbox_cron_test", DEFAULT_COMPANY_ID, JSON.stringify({ hello: "mundo" }), now)
      .run();

    const calls: Array<{ url: string; auth: string | null }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), auth: headers.get("authorization") });
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
    });

    const scheduledEnv = {
      DB: env.DB,
      TICKET_INTAKE_KEY: "test-intake-key",
      SERVICENOW_INSTANCE_URL: "https://snow.example.test",
    };
    const event = {
      cron: "*/5 * * * *",
      scheduledTime: Date.now(),
      noRetry: () => undefined,
    } as unknown as ScheduledEvent;

    await worker.scheduled(event, scheduledEnv as never, {
      waitUntil: () => undefined,
      passThroughOnException: () => undefined,
    } as never);

    // O consumidor chamou o destino externo com a chave e marcou a linha como sent.
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://snow.example.test/api/now/table/import_set");
    expect(calls[0]?.auth).toBe("Bearer test-intake-key");

    const row = await queryOne<{ status: string; attempts: number; processed_at: string | null }>(
      "SELECT status, attempts, processed_at FROM integration_outbox WHERE id = ?",
      ["outbox_cron_test"],
    );
    expect(row?.status).toBe("sent");
    expect(row?.attempts).toBe(1);
    expect(row?.processed_at).not.toBeNull();
  });

  it("sem chaves de integracao o scheduled nao chama a rede e mantem a linha pendente", async () => {
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO integration_outbox
         (id, company_id, event_type, aggregate_type, aggregate_id, idempotency_key,
          payload_json, status, attempts, next_attempt_at, last_error, created_at, processed_at)
       VALUES (?, ?, 'purchase.created', 'purchase_request', 'req_test_2', 'idem-cron-test-2',
               ?, 'pending', 0, NULL, NULL, ?, NULL)`,
    )
      .bind("outbox_cron_test_2", DEFAULT_COMPANY_ID, "{}", now)
      .run();

    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    await worker.scheduled(
      { cron: "*/5 * * * *", scheduledTime: Date.now(), noRetry: () => undefined } as unknown as ScheduledEvent,
      { DB: env.DB } as never,
      { waitUntil: () => undefined, passThroughOnException: () => undefined } as never,
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    const row = await queryOne<{ status: string }>(
      "SELECT status FROM integration_outbox WHERE id = ?",
      ["outbox_cron_test_2"],
    );
    expect(row?.status).toBe("pending");
  });
});
