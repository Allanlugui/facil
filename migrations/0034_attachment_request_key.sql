-- =============================================================================
-- Facil - Migration 0034 - Idempotência de anexos (app do técnico, Fase 1)
--
-- `request_key` opcional em attachments: o app gera a chave UMA vez por
-- intenção de envio e a persiste na fila local; em reenvio (timeout/retry)
-- o servidor devolve o anexo já criado em vez de duplicar a evidência.
-- Mesmo padrão de movements/consumption/receipts (request_keys existentes).
-- Backups foram feitos antes das migrations 0031–0033 (D-79); esta é
-- aditiva (coluna nullable + índice único parcial), sem tocar dados.
-- =============================================================================

ALTER TABLE attachments ADD COLUMN request_key TEXT;

CREATE UNIQUE INDEX idx_attachments_request_key
  ON attachments(request_key) WHERE request_key IS NOT NULL;
