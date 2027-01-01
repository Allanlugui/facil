-- =============================================================================
-- Facil - Migration 0041 - Comunicacao equipe <-> clientes (Fase 2)
--
-- Aditiva sobre a Central de Suporte existente (`support_requests` /
-- `support_messages`): o canal "Suporte Facil" usa `audience = 'platform'`;
-- o suporte interno da empresa continua `audience = 'company'`.
--
--   - linhas antigas viram `company` pelo DEFAULT + backfill explicito;
--   - `platform_status` e NULL para `company` (o suporte interno continua com
--     o `status` legado queued/in_progress/resolved, sincronizado para platform);
--   - `support_messages.visibility` distingue resposta publica de nota interna
--     (nota interna nunca aparece para o tenant, nem vai para email_outbox);
--   - SLA: alvos em minutos uteis calculados em `src/worker/support-sla.ts`,
--     gravados em `sla_due_first_response_at` / `sla_due_resolution_at`;
--     `waiting_started_at` + `waiting_seconds` pausam o relogio em
--     `waiting_customer`.
-- =============================================================================

ALTER TABLE support_requests ADD COLUMN subject TEXT;
ALTER TABLE support_requests ADD COLUMN audience TEXT NOT NULL DEFAULT 'company'
  CHECK (audience IN ('company','platform'));
ALTER TABLE support_requests ADD COLUMN priority TEXT NOT NULL DEFAULT 'p2'
  CHECK (priority IN ('p0','p1','p2','p3'));
ALTER TABLE support_requests ADD COLUMN category TEXT;
ALTER TABLE support_requests ADD COLUMN assignee_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE support_requests ADD COLUMN platform_status TEXT
  CHECK (platform_status IN ('new','in_progress','waiting_customer','waiting_internal','resolved','closed'));
ALTER TABLE support_requests ADD COLUMN first_response_at TEXT;
ALTER TABLE support_requests ADD COLUMN sla_due_first_response_at TEXT;
ALTER TABLE support_requests ADD COLUMN sla_due_resolution_at TEXT;
ALTER TABLE support_requests ADD COLUMN waiting_started_at TEXT;
ALTER TABLE support_requests ADD COLUMN waiting_seconds INTEGER NOT NULL DEFAULT 0;

-- Backfill explicito: todo pedido pre-existente pertence ao suporte interno.
UPDATE support_requests SET audience = 'company' WHERE audience IS NULL OR audience <> 'company';

ALTER TABLE support_messages ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public'
  CHECK (visibility IN ('public','internal'));

CREATE INDEX idx_support_requests_audience ON support_requests(company_id, audience, platform_status);
CREATE INDEX idx_support_requests_platform_status ON support_requests(platform_status, updated_at);
CREATE INDEX idx_support_requests_assignee ON support_requests(assignee_id);
CREATE INDEX idx_support_messages_visibility ON support_messages(request_id, visibility);
