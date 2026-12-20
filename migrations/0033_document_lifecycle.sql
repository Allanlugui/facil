-- =============================================================================
-- Facil - Migration 0033 - Administração da Central de Documentos (Etapa D)
--
-- `attachments` ganha o ciclo de vida administrativo:
--   - display_name: nome de exibição renomeável sem tocar no arquivo físico;
--   - archived_at/by: arquivado (some da visão ativa da Central, continua
--     visível e baixável no registro de origem);
--   - deleted_at/by: exclusão lógica (invisível em todo o sistema até
--     restaurar; o binário não é apagado nesta etapa).
-- Nova permissão documents.manage (renomear/arquivar/excluir/restaurar),
-- concedida à administração e à gerência de facilities (mesmo padrão da
-- 0032). Backup lógico do D1 foi feito antes desta migration.
-- =============================================================================

ALTER TABLE attachments ADD COLUMN display_name TEXT;
ALTER TABLE attachments ADD COLUMN archived_at TEXT;
ALTER TABLE attachments ADD COLUMN archived_by TEXT REFERENCES users(id);
ALTER TABLE attachments ADD COLUMN deleted_at TEXT;
ALTER TABLE attachments ADD COLUMN deleted_by TEXT REFERENCES users(id);

CREATE INDEX idx_attachments_deleted ON attachments(deleted_at);
CREATE INDEX idx_attachments_archived ON attachments(archived_at);

INSERT INTO permissions (code, module, action, description) VALUES
  ('documents.manage', 'documents', 'manage', 'Renomear, arquivar, excluir e restaurar documentos da Central');

INSERT INTO role_permissions (role_id, permission_code) VALUES
  ('role_admin', 'documents.manage'),
  ('role_manager', 'documents.manage');
