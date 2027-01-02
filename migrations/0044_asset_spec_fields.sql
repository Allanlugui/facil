-- =============================================================================
-- Facil - Migration 0044 - Ficha tecnica por categoria do ativo (Patrimonio)
--
-- Campos tecnicos estruturados por categoria (EAV): `asset_spec_fields` define
-- os campos da categoria (texto, numero, selecao ou data; unidade, obrigatorio,
-- opcoes, ordem, ativo) e `asset_spec_values` guarda um valor por ativo/campo
-- no tipo correspondente (texto para text/select, numero para number, data ISO
-- para date). Desativar um campo preserva os valores historicos.
-- Aditiva; nenhuma tabela existente e alterada.
-- =============================================================================

CREATE TABLE asset_spec_fields (
  id           TEXT PRIMARY KEY,
  company_id   TEXT NOT NULL REFERENCES companies(id),
  category_id  TEXT NOT NULL REFERENCES asset_categories(id) ON DELETE CASCADE,
  key          TEXT NOT NULL,
  label        TEXT NOT NULL,
  type         TEXT NOT NULL CHECK (type IN ('text','number','select','date')),
  unit         TEXT,
  required     INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0,1)),
  options_json TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  is_active    INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  UNIQUE (company_id, category_id, key)
);

CREATE INDEX idx_asset_spec_fields_company_id ON asset_spec_fields(company_id);
CREATE INDEX idx_asset_spec_fields_company_category ON asset_spec_fields(company_id, category_id, sort_order);

CREATE TABLE asset_spec_values (
  id           TEXT PRIMARY KEY,
  company_id   TEXT NOT NULL REFERENCES companies(id),
  asset_id     TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  field_id     TEXT NOT NULL REFERENCES asset_spec_fields(id) ON DELETE CASCADE,
  value_text   TEXT,
  value_number REAL,
  value_date   TEXT,
  updated_at   TEXT NOT NULL,
  UNIQUE (asset_id, field_id)
);

CREATE INDEX idx_asset_spec_values_company_id ON asset_spec_values(company_id);
CREATE INDEX idx_asset_spec_values_company_asset ON asset_spec_values(company_id, asset_id);
CREATE INDEX idx_asset_spec_values_company_field ON asset_spec_values(company_id, field_id);
