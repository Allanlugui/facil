-- =============================================================================
-- Facil - Migration 0042 - Protocolo unico e arquivamento (Fase 2, ajustes titular)
--
-- Aditiva sobre 0041:
--   - `protocol`: protocolo publico unico por solicitacao, gerado so para
--     `audience='platform'` no formato `FAC-<ano>-<seq 6 digitos>` com
--     sequencial GLOBAL (contador da empresa `cmp_platform`, nome
--     `support_protocol`). O codigo `SUP-` por empresa permanece.
--   - `archived_at`: gravado automaticamente ao entrar em `resolved`/`closed`
--     e limpo ao reabrir (`in_progress`). A fila operacional exclui arquivados
--     por padrao; a visao Arquivados lista so `archived_at IS NOT NULL`.
-- A Fase 2 nunca foi publicada: nao ha chamados platform em producao para
-- backfill; a unicidade fica garantida pelo indice parcial unico.
-- =============================================================================

ALTER TABLE support_requests ADD COLUMN protocol TEXT;
ALTER TABLE support_requests ADD COLUMN archived_at TEXT;

CREATE UNIQUE INDEX idx_support_requests_protocol
  ON support_requests(protocol) WHERE protocol IS NOT NULL;

CREATE INDEX idx_support_requests_archived
  ON support_requests(audience, archived_at);
