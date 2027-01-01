-- =============================================================================
-- Facil - Migration 0043 - Encerramento/cancelamento pelo admin cliente (Fase 2)
--
-- Aditiva sobre 0041/0042: o administrador da empresa cliente pode encerrar o
-- proprio chamado `audience='platform'` pela aba Suporte Facil. Guarda motivo,
-- autor e instante do cancelamento; o chamado vai para `closed`/`resolved`
-- (arquivado) e a reabertura pelo Painel limpa estes campos.
-- =============================================================================

ALTER TABLE support_requests ADD COLUMN cancel_reason TEXT;
ALTER TABLE support_requests ADD COLUMN cancelled_by TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE support_requests ADD COLUMN cancelled_at TEXT;

CREATE INDEX idx_support_requests_cancelled ON support_requests(company_id, cancelled_at);
