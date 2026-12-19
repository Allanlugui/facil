-- =============================================================================
-- Facil - Migration 0031 - Identidade institucional para documentos (Etapa A)
--
-- Novas chaves `company.*` (razão social, nome fantasia, CNPJ, endereço,
-- telefone e e-mail institucionais) usadas no cabeçalho dos PDFs gerados.
-- Linhas vazias: o documento omite o campo não cadastrado. O cadastro é
-- feito em Configurações > Geral (mesma seção de company.name/timezone),
-- sem estrutura paralela. Backup lógico do D1 antes desta migration
-- (protocolo da Etapa A, D-79).
-- =============================================================================

INSERT OR IGNORE INTO settings (key, value, description, updated_at) VALUES
  ('company.legal_name', '', 'Razão social da empresa/instituição (documentos)', '2026-12-19T00:00:00.000Z'),
  ('company.trade_name', '', 'Nome fantasia (documentos)', '2026-12-19T00:00:00.000Z'),
  ('company.cnpj', '', 'CNPJ da empresa/instituição (documentos)', '2026-12-19T00:00:00.000Z'),
  ('company.address', '', 'Endereço institucional (documentos)', '2026-12-19T00:00:00.000Z'),
  ('company.phone', '', 'Telefone institucional (documentos)', '2026-12-19T00:00:00.000Z'),
  ('company.email', '', 'E-mail institucional (documentos)', '2026-12-19T00:00:00.000Z');
