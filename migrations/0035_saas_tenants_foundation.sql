-- =============================================================================
-- Facil - Migration 0035 - Fundacao SaaS multi-tenant (Fase F1)
--
-- OBJETIVO (aditivo, sem apagar dados):
--   1) Cria `companies` (tenant) com a empresa padrao CorpServices.
--   2) Adiciona `company_id` NULLABLE nas tabelas de dados por empresa,
--      com backfill para a empresa padrao. (Sem NOT NULL nesta fase; a
--      restricao entra em fase posterior, depois de F2/F3 gravarem o tenant
--      em todas as escritas.)
--   3) Reconstroi `settings` com chave composta (company_id, key), preservando
--      todas as linhas/valores existentes. `key` continua existindo para os
--      leitores legados (single-tenant) ate F2; o DEFAULT da coluna nova
--      mantem os INSERTs legados funcionando sem alterar rotas.
--   4) Cria indices `idx_<tabela>_company_id` nas tabelas alteradas.
--
-- CLASSIFICACAO DAS TABELAS EXISTENTES (0001..0034):
--   (a) Dados da empresa -> recebem `company_id`:
--       unidades/locais/tipos, catalogo (produtos, categorias, UOMs,
--       fornecedores), estoque/movimentos/consumo/inventario, chamados/OS e
--       filhos com escopo proprio, compras (cabecalhos e itens), patrimonio,
--       setores/formas de pagamento/centros de custo, anexos, auditoria,
--       notificacoes, outboxes, suporte, modulos LGPD, usuarios, perfis e
--       contadores.
--   (b) Catalogo global da plataforma -> SEM `company_id`:
--       `permissions` (codigos de permissao sao contrato do software e
--       compartilhados; o vinculo com a empresa e feito por roles/
--       role_permissions).
--   (c) Derivadas via FK -> SEM `company_id` (escopo vem do pai, sempre
--       NOT NULL, e toda consulta parte do pai ja escopado):
--       sessions (users), role_permissions (roles), user_location_scopes
--       (users/locations), department_managers (departments/users),
--       consumption_items (consumption_records), inventory_items e
--       inventory_counts (inventories/inventory_items), ticket_comments
--       (tickets), work_order_events e work_order_checklist_items
--       (work_orders), support_messages (support_requests),
--       purchase_request_items (purchase_requests), purchase_quote_items
--       (purchase_quotes), purchase_order_items (purchase_orders),
--       purchase_receipt_items (purchase_receipts), asset_movements (assets),
--       notifications (users).
--
-- TRIGGERS: `0006_settings_enforcement.sql` consulta `settings` por `key`.
-- Como `settings` e reconstruida, os dois triggers de estoque sao recriados
-- com o mesmo SQL (escopo por empresa fica para F2, quando houver mais de uma
-- empresa convivendo em producao).
--
-- NAO FAZ: roteamento/isolamento (F2), limpeza de dados, branding (F4),
-- NOT NULL nem UNIQUE compostos novos alem da PK de settings.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Empresa padrao (CorpServices) - dados atuais passam a pertencer a ela
-- -----------------------------------------------------------------------------
CREATE TABLE companies (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  legal_name  TEXT NOT NULL,
  trade_name  TEXT NOT NULL,
  cnpj        TEXT,
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('trial', 'active', 'suspended')),
  plan        TEXT NOT NULL DEFAULT 'standard',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Nomes herdados das configuracoes `company.*` existentes quando presentes;
-- vazio cai no nome historico CorpServices. Nenhuma segunda empresa e criada.
INSERT INTO companies (id, slug, legal_name, trade_name, cnpj, status, plan, created_at, updated_at)
VALUES (
  'cmp_corpservices',
  'corpservices',
  COALESCE(
    NULLIF((SELECT value FROM settings WHERE key = 'company.legal_name'), ''),
    NULLIF((SELECT value FROM settings WHERE key = 'company.name'), ''),
    'CorpServices'
  ),
  COALESCE(
    NULLIF((SELECT value FROM settings WHERE key = 'company.trade_name'), ''),
    NULLIF((SELECT value FROM settings WHERE key = 'company.name'), ''),
    'CorpServices'
  ),
  COALESCE((SELECT value FROM settings WHERE key = 'company.cnpj'), ''),
  'active',
  'standard',
  '2026-12-26T00:00:00.000Z',
  '2026-12-26T00:00:00.000Z'
);

-- -----------------------------------------------------------------------------
-- 2) Coluna company_id (nullable, aditiva) nas tabelas de dados da empresa
-- -----------------------------------------------------------------------------
ALTER TABLE asset_categories      ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE assets                ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE attachments           ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE audit_log             ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE consents              ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE consumption_records   ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE cost_centers          ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE counters              ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE data_processing_operations ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE data_protection_officers   ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE data_subject_requests ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE data_subjects         ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE departments           ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE email_outbox          ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE integration_outbox    ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE inventories           ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE legal_bases           ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE location_types        ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE locations             ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE movements             ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE payment_methods       ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE product_categories    ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE products              ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE purchase_awards       ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE purchase_orders       ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE purchase_quotes       ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE purchase_receipts     ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE purchase_requests     ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE roles                 ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE security_incidents    ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE security_measures     ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE stock                 ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE suppliers             ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE support_articles      ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE support_requests      ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE ticket_categories     ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE ticket_intake_events  ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE tickets               ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE units                 ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE uoms                  ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE users                 ADD COLUMN company_id TEXT REFERENCES companies(id);
ALTER TABLE work_orders           ADD COLUMN company_id TEXT REFERENCES companies(id);

-- -----------------------------------------------------------------------------
-- 3) Backfill: todo registro existente pertence a empresa padrao
-- -----------------------------------------------------------------------------
UPDATE asset_categories      SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE assets                SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE attachments           SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE audit_log             SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE consents              SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE consumption_records   SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE cost_centers          SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE counters              SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE data_processing_operations SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE data_protection_officers   SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE data_subject_requests SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE data_subjects         SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE departments           SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE email_outbox          SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE integration_outbox    SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE inventories           SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE legal_bases           SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE location_types        SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE locations             SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE movements             SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE payment_methods       SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE product_categories    SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE products              SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE purchase_awards       SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE purchase_orders       SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE purchase_quotes       SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE purchase_receipts     SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE purchase_requests     SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE roles                 SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE security_incidents    SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE security_measures     SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE stock                 SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE suppliers             SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE support_articles      SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE support_requests      SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE ticket_categories     SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE ticket_intake_events  SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE tickets               SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE units                 SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE uoms                  SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE users                 SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;
UPDATE work_orders           SET company_id = 'cmp_corpservices' WHERE company_id IS NULL;

-- -----------------------------------------------------------------------------
-- 4) settings com PK composta (company_id, key) - preserva todas as linhas
-- -----------------------------------------------------------------------------
-- Triggers de estoque sao removidos antes e recriados depois (referenciam
-- `settings` por nome; reconstruir a tabela sem isso poderia deixa-los
-- apontando para a tabela intermediaria/renomeada).
DROP TRIGGER IF EXISTS trg_stock_no_negative_insert;
DROP TRIGGER IF EXISTS trg_stock_no_negative_update;

-- company_id fica nullable nesta fase (regra aditiva). O DEFAULT garante que
-- os INSERTs legados (setup/PATCH de chave nova) continuem gravando na empresa
-- padrao sem alterar rotas; F2/F3 passam a informar a empresa da sessao.
CREATE TABLE settings_new (
  company_id  TEXT DEFAULT 'cmp_corpservices' REFERENCES companies(id),
  key         TEXT NOT NULL,
  value       TEXT NOT NULL,
  description TEXT,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT REFERENCES users(id),
  PRIMARY KEY (company_id, key)
);

INSERT INTO settings_new (company_id, key, value, description, updated_at, updated_by)
SELECT 'cmp_corpservices', key, value, description, updated_at, updated_by
  FROM settings;

DROP TABLE settings;
ALTER TABLE settings_new RENAME TO settings;

CREATE TRIGGER trg_stock_no_negative_insert
AFTER INSERT ON stock
WHEN NEW.qty_milli < 0
 AND COALESCE((SELECT value FROM settings WHERE key = 'stock.allow_negative'), 'false') <> 'true'
BEGIN
  SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;

CREATE TRIGGER trg_stock_no_negative_update
BEFORE UPDATE OF qty_milli ON stock
WHEN NEW.qty_milli < 0
 AND COALESCE((SELECT value FROM settings WHERE key = 'stock.allow_negative'), 'false') <> 'true'
BEGIN
  SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;

-- -----------------------------------------------------------------------------
-- 5) Indices por empresa nas tabelas alteradas
-- -----------------------------------------------------------------------------
-- `settings` nao recebe indice extra: a PK (company_id, key) ja indexa
-- company_id como primeira coluna.
CREATE INDEX idx_asset_categories_company_id      ON asset_categories(company_id);
CREATE INDEX idx_assets_company_id                ON assets(company_id);
CREATE INDEX idx_attachments_company_id           ON attachments(company_id);
CREATE INDEX idx_audit_log_company_id             ON audit_log(company_id);
CREATE INDEX idx_consents_company_id              ON consents(company_id);
CREATE INDEX idx_consumption_records_company_id   ON consumption_records(company_id);
CREATE INDEX idx_cost_centers_company_id          ON cost_centers(company_id);
CREATE INDEX idx_counters_company_id              ON counters(company_id);
CREATE INDEX idx_data_processing_operations_company_id ON data_processing_operations(company_id);
CREATE INDEX idx_data_protection_officers_company_id   ON data_protection_officers(company_id);
CREATE INDEX idx_data_subject_requests_company_id ON data_subject_requests(company_id);
CREATE INDEX idx_data_subjects_company_id         ON data_subjects(company_id);
CREATE INDEX idx_departments_company_id           ON departments(company_id);
CREATE INDEX idx_email_outbox_company_id          ON email_outbox(company_id);
CREATE INDEX idx_integration_outbox_company_id    ON integration_outbox(company_id);
CREATE INDEX idx_inventories_company_id           ON inventories(company_id);
CREATE INDEX idx_legal_bases_company_id           ON legal_bases(company_id);
CREATE INDEX idx_location_types_company_id        ON location_types(company_id);
CREATE INDEX idx_locations_company_id             ON locations(company_id);
CREATE INDEX idx_movements_company_id             ON movements(company_id);
CREATE INDEX idx_payment_methods_company_id       ON payment_methods(company_id);
CREATE INDEX idx_product_categories_company_id    ON product_categories(company_id);
CREATE INDEX idx_products_company_id              ON products(company_id);
CREATE INDEX idx_purchase_awards_company_id       ON purchase_awards(company_id);
CREATE INDEX idx_purchase_orders_company_id       ON purchase_orders(company_id);
CREATE INDEX idx_purchase_quotes_company_id       ON purchase_quotes(company_id);
CREATE INDEX idx_purchase_receipts_company_id     ON purchase_receipts(company_id);
CREATE INDEX idx_purchase_requests_company_id     ON purchase_requests(company_id);
CREATE INDEX idx_roles_company_id                 ON roles(company_id);
CREATE INDEX idx_security_incidents_company_id    ON security_incidents(company_id);
CREATE INDEX idx_security_measures_company_id     ON security_measures(company_id);
CREATE INDEX idx_stock_company_id                 ON stock(company_id);
CREATE INDEX idx_suppliers_company_id             ON suppliers(company_id);
CREATE INDEX idx_support_articles_company_id      ON support_articles(company_id);
CREATE INDEX idx_support_requests_company_id      ON support_requests(company_id);
CREATE INDEX idx_ticket_categories_company_id     ON ticket_categories(company_id);
CREATE INDEX idx_ticket_intake_events_company_id  ON ticket_intake_events(company_id);
CREATE INDEX idx_tickets_company_id               ON tickets(company_id);
CREATE INDEX idx_units_company_id                 ON units(company_id);
CREATE INDEX idx_uoms_company_id                  ON uoms(company_id);
CREATE INDEX idx_users_company_id                 ON users(company_id);
CREATE INDEX idx_work_orders_company_id           ON work_orders(company_id);
