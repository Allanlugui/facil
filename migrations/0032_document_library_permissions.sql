-- =============================================================================
-- Facil - Migration 0032 - Permissões da Central de Documentos (Etapa C)
--
-- Novas permissões `documents.view` / `documents.download`, validadas no
-- backend da Central (Etapa C, D-79): a área é administrativa — concedidas a
-- administração e à gerência de facilities, seguindo o padrão da 0017.
-- Backup lógico do D1 foi feito antes desta migration.
-- =============================================================================

INSERT INTO permissions (code, module, action, description) VALUES
  ('documents.view', 'documents', 'view', 'Consultar a Central de Documentos'),
  ('documents.download', 'documents', 'download', 'Baixar arquivos pela Central de Documentos');

INSERT INTO role_permissions (role_id, permission_code) VALUES
  ('role_admin', 'documents.view'),
  ('role_admin', 'documents.download'),
  ('role_manager', 'documents.view'),
  ('role_manager', 'documents.download');
