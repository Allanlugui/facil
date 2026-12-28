-- =============================================================================
-- Facil - Migration 0037 - Endurecimento multi-tenant (Fase F3)
--
-- OBJETIVO (aditivo, nenhum dado de negocio e apagado):
--   1) `company_id` NOT NULL em todas as tabelas de dados por empresa
--      (42 tabelas da F1 + `settings`; `counters` ja e NOT NULL desde 0036).
--   2) Unicidades legiveis passam a ser POR EMPRESA: codigos sequenciais
--      (tickets, OS, compras, LGPD, patrimonio...), SKUs, nomes de categoria,
--      chaves de idempotencia e e-mail do DPO usam UNIQUE composto com
--      `company_id`. Ficam GLOBAIS (justificativa em D-84):
--        - users.email (login resolve a conta pela empresa; decisao F2/F3);
--        - permissions.code (catalogo do software);
--        - companies.slug (identidade da empresa na plataforma);
--        - support_requests.token_hash (token publico aleatorio, busca sem sessao);
--        - FKs/PKs de ids globalmente unicos (uuid/codigo estavel) entre tabelas
--          ja escopadas (ex.: work_orders.ticket_id, movement_id em itens).
--   3) `users.is_platform_admin` + empresa/ papel de plataforma
--      (`cmp_platform` / `role_platform_admin`): conta de super-admin da
--      plataforma, sem acesso aos dados de empresa (bloqueado em requireAuth).
--
-- SQLite nao altera coluna para NOT NULL nem remove UNIQUE inline: as tabelas
-- sao reconstruidas. Para nao perder linhas filhas por ON DELETE CASCADE,
-- todas as tabelas envolvidas (42 reconstruidas + 17 derivadas com FK) sao
-- copiadas para `_bk_*`, derrubadas de filha para mae e restauradas na ordem
-- inversa (mesmo principio da migration 0016).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0) Copia de seguranca interna das tabelas que serao reconstruidas
-- -----------------------------------------------------------------------------
CREATE TABLE _bk_asset_movements AS SELECT * FROM asset_movements;
CREATE TABLE _bk_attachments AS SELECT * FROM attachments;
CREATE TABLE _bk_audit_log AS SELECT * FROM audit_log;
CREATE TABLE _bk_consents AS SELECT * FROM consents;
CREATE TABLE _bk_consumption_items AS SELECT * FROM consumption_items;
CREATE TABLE _bk_data_protection_officers AS SELECT * FROM data_protection_officers;
CREATE TABLE _bk_data_subject_requests AS SELECT * FROM data_subject_requests;
CREATE TABLE _bk_department_managers AS SELECT * FROM department_managers;
CREATE TABLE _bk_email_outbox AS SELECT * FROM email_outbox;
CREATE TABLE _bk_integration_outbox AS SELECT * FROM integration_outbox;
CREATE TABLE _bk_inventory_counts AS SELECT * FROM inventory_counts;
CREATE TABLE _bk_notifications AS SELECT * FROM notifications;
CREATE TABLE _bk_purchase_awards AS SELECT * FROM purchase_awards;
CREATE TABLE _bk_purchase_quote_items AS SELECT * FROM purchase_quote_items;
CREATE TABLE _bk_purchase_receipt_items AS SELECT * FROM purchase_receipt_items;
CREATE TABLE _bk_role_permissions AS SELECT * FROM role_permissions;
CREATE TABLE _bk_security_incidents AS SELECT * FROM security_incidents;
CREATE TABLE _bk_security_measures AS SELECT * FROM security_measures;
CREATE TABLE _bk_sessions AS SELECT * FROM sessions;
CREATE TABLE _bk_settings AS SELECT * FROM settings;
CREATE TABLE _bk_stock AS SELECT * FROM stock;
CREATE TABLE _bk_support_articles AS SELECT * FROM support_articles;
CREATE TABLE _bk_support_messages AS SELECT * FROM support_messages;
CREATE TABLE _bk_ticket_comments AS SELECT * FROM ticket_comments;
CREATE TABLE _bk_ticket_intake_events AS SELECT * FROM ticket_intake_events;
CREATE TABLE _bk_user_location_scopes AS SELECT * FROM user_location_scopes;
CREATE TABLE _bk_work_order_checklist_items AS SELECT * FROM work_order_checklist_items;
CREATE TABLE _bk_work_order_events AS SELECT * FROM work_order_events;
CREATE TABLE _bk_assets AS SELECT * FROM assets;
CREATE TABLE _bk_data_processing_operations AS SELECT * FROM data_processing_operations;
CREATE TABLE _bk_consumption_records AS SELECT * FROM consumption_records;
CREATE TABLE _bk_data_subjects AS SELECT * FROM data_subjects;
CREATE TABLE _bk_inventory_items AS SELECT * FROM inventory_items;
CREATE TABLE _bk_purchase_quotes AS SELECT * FROM purchase_quotes;
CREATE TABLE _bk_purchase_order_items AS SELECT * FROM purchase_order_items;
CREATE TABLE _bk_purchase_receipts AS SELECT * FROM purchase_receipts;
CREATE TABLE _bk_support_requests AS SELECT * FROM support_requests;
CREATE TABLE _bk_work_orders AS SELECT * FROM work_orders;
CREATE TABLE _bk_asset_categories AS SELECT * FROM asset_categories;
CREATE TABLE _bk_legal_bases AS SELECT * FROM legal_bases;
CREATE TABLE _bk_movements AS SELECT * FROM movements;
CREATE TABLE _bk_inventories AS SELECT * FROM inventories;
CREATE TABLE _bk_purchase_request_items AS SELECT * FROM purchase_request_items;
CREATE TABLE _bk_purchase_orders AS SELECT * FROM purchase_orders;
CREATE TABLE _bk_tickets AS SELECT * FROM tickets;
CREATE TABLE _bk_products AS SELECT * FROM products;
CREATE TABLE _bk_purchase_requests AS SELECT * FROM purchase_requests;
CREATE TABLE _bk_ticket_categories AS SELECT * FROM ticket_categories;
CREATE TABLE _bk_suppliers AS SELECT * FROM suppliers;
CREATE TABLE _bk_uoms AS SELECT * FROM uoms;
CREATE TABLE _bk_product_categories AS SELECT * FROM product_categories;
CREATE TABLE _bk_users AS SELECT * FROM users;
CREATE TABLE _bk_payment_methods AS SELECT * FROM payment_methods;
CREATE TABLE _bk_cost_centers AS SELECT * FROM cost_centers;
CREATE TABLE _bk_locations AS SELECT * FROM locations;
CREATE TABLE _bk_departments AS SELECT * FROM departments;
CREATE TABLE _bk_roles AS SELECT * FROM roles;
CREATE TABLE _bk_location_types AS SELECT * FROM location_types;
CREATE TABLE _bk_units AS SELECT * FROM units;

-- -----------------------------------------------------------------------------
-- 1) Derruba tabelas (filhas primeiro; nenhum CASCADE dispara)
-- -----------------------------------------------------------------------------
DROP TABLE asset_movements;
DROP TABLE attachments;
DROP TABLE audit_log;
DROP TABLE consents;
DROP TABLE consumption_items;
DROP TABLE data_protection_officers;
DROP TABLE data_subject_requests;
DROP TABLE department_managers;
DROP TABLE email_outbox;
DROP TABLE integration_outbox;
DROP TABLE inventory_counts;
DROP TABLE notifications;
DROP TABLE purchase_awards;
DROP TABLE purchase_quote_items;
DROP TABLE purchase_receipt_items;
DROP TABLE role_permissions;
DROP TABLE security_incidents;
DROP TABLE security_measures;
DROP TABLE sessions;
DROP TABLE settings;
DROP TABLE stock;
DROP TABLE support_articles;
DROP TABLE support_messages;
DROP TABLE ticket_comments;
DROP TABLE ticket_intake_events;
DROP TABLE user_location_scopes;
DROP TABLE work_order_checklist_items;
DROP TABLE work_order_events;
DROP TABLE assets;
DROP TABLE data_processing_operations;
DROP TABLE consumption_records;
DROP TABLE data_subjects;
DROP TABLE inventory_items;
DROP TABLE purchase_quotes;
DROP TABLE purchase_order_items;
DROP TABLE purchase_receipts;
DROP TABLE support_requests;
DROP TABLE work_orders;
DROP TABLE asset_categories;
DROP TABLE legal_bases;
DROP TABLE movements;
DROP TABLE inventories;
DROP TABLE purchase_request_items;
DROP TABLE purchase_orders;
DROP TABLE tickets;
DROP TABLE products;
DROP TABLE purchase_requests;
DROP TABLE ticket_categories;
DROP TABLE suppliers;
DROP TABLE uoms;
DROP TABLE product_categories;
DROP TABLE users;
DROP TABLE payment_methods;
DROP TABLE cost_centers;
DROP TABLE locations;
DROP TABLE departments;
DROP TABLE roles;
DROP TABLE location_types;
DROP TABLE units;

-- -----------------------------------------------------------------------------
-- 2) Recria tabelas de dados por empresa (company_id NOT NULL + UNIQUEs)
-- -----------------------------------------------------------------------------
CREATE TABLE asset_categories (
  id          TEXT PRIMARY KEY,
  code        TEXT NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  deleted_at  TEXT,
  deleted_by  TEXT REFERENCES users(id),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE assets (
  id                    TEXT PRIMARY KEY,
  code                  TEXT NOT NULL,          -- PAT-2026-000001
  tag                   TEXT,                   -- Etiqueta patrimonial (opcional, ├║nica quando preenchida)
  name                  TEXT NOT NULL,
  description           TEXT,
  category_id           TEXT NOT NULL REFERENCES asset_categories(id),
  status                TEXT NOT NULL DEFAULT 'in_use'
                        CHECK (status IN ('in_use','in_stock','maintenance','loaned','retired','disposed','lost')),
  condition             TEXT NOT NULL DEFAULT 'good'
                        CHECK (condition IN ('new','good','fair','poor','unserviceable')),
  criticality           TEXT NOT NULL DEFAULT 'normal'
                        CHECK (criticality IN ('low','normal','high','critical')),
  location_id           TEXT NOT NULL REFERENCES locations(id),
  department_id         TEXT REFERENCES departments(id),
  custodian_user_id     TEXT REFERENCES users(id),
  cost_center_id        TEXT REFERENCES cost_centers(id),
  supplier_id           TEXT REFERENCES suppliers(id),
  acquisition_date      TEXT,
  acquisition_value_cents INTEGER CHECK (acquisition_value_cents >= 0),
  invoice_number        TEXT,
  invoice_series        TEXT,
  warranty_until        TEXT,
  serial_number         TEXT,
  manufacturer          TEXT,
  model                 TEXT,
  manufacture_year      INTEGER CHECK (manufacture_year >= 1900 AND manufacture_year <= 2100),
  notes                 TEXT,
  retired_at            TEXT,
  retired_reason        TEXT,
  retired_by            TEXT REFERENCES users(id),
  created_by            TEXT NOT NULL REFERENCES users(id),
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code),
  UNIQUE (company_id, tag));

CREATE TABLE attachments (
  id          TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id   TEXT NOT NULL,
  filename    TEXT NOT NULL,
  mime_type   TEXT NOT NULL,
  size_bytes  INTEGER NOT NULL CHECK (size_bytes > 0),
  content     BLOB,
  storage     TEXT NOT NULL DEFAULT 'd1' CHECK (storage IN ('d1', 'r2')),
  r2_key      TEXT,
  uploaded_by TEXT REFERENCES users(id),
  author_name TEXT,
  created_at  TEXT NOT NULL, display_name TEXT, archived_at TEXT, archived_by TEXT REFERENCES users(id), deleted_at TEXT, deleted_by TEXT REFERENCES users(id), request_key TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  CHECK (content IS NOT NULL OR r2_key IS NOT NULL)
);

CREATE TABLE audit_log (
  id          TEXT PRIMARY KEY,
  actor_id    TEXT REFERENCES users(id),
  actor_name  TEXT NOT NULL,
  module      TEXT NOT NULL,
  action      TEXT NOT NULL,
  entity_type TEXT,
  entity_id   TEXT,
  before_json TEXT,
  after_json  TEXT,
  result      TEXT NOT NULL DEFAULT 'success' CHECK (result IN ('success','failure')),
  reason      TEXT,
  ip          TEXT,
  user_agent  TEXT,
  created_at  TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE consents (
  id                   TEXT PRIMARY KEY,
  code                 TEXT NOT NULL,          -- CONS-2026-000001
  data_subject_id      TEXT NOT NULL REFERENCES data_subjects(id),
  operation_id         TEXT NOT NULL REFERENCES data_processing_operations(id),
  legal_base_id        TEXT NOT NULL REFERENCES legal_bases(id),
  medium               TEXT NOT NULL                   -- written, electronic, verbal, form
                       CHECK (medium IN ('written','electronic','verbal','form')),
  consented_at         TEXT NOT NULL,                  -- instante da manifesta├º├úo
  consented_by         TEXT NOT NULL REFERENCES users(id),-- quem colheu/registrou
  text_version         TEXT NOT NULL,                  -- vers├úo do texto apresentado ao titular
  highlighted_clause   INTEGER NOT NULL DEFAULT 0 CHECK (highlighted_clause IN (0,1)),
                      -- 1 se a cl├íusula de consentimento foi apresentada destacada (escrito)
  ip_address           TEXT,
  user_agent           TEXT,
  status               TEXT NOT NULL DEFAULT 'active'  -- active, revoked, expired
                       CHECK (status IN ('active','revoked','expired')),
  revoked_at           TEXT,
  revoked_by           TEXT REFERENCES users(id),
  revocation_reason    TEXT,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE consumption_records (
  id           TEXT PRIMARY KEY,
  code         TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end   TEXT NOT NULL,
  location_id  TEXT REFERENCES locations(id),
  scope_note   TEXT,
  status       TEXT NOT NULL DEFAULT 'registered'
                 CHECK (status IN ('draft','registered','cancelled')),
  notes        TEXT,
  cancel_reason TEXT,
  cancelled_at TEXT,
  cancelled_by TEXT REFERENCES users(id),
  created_by   TEXT NOT NULL REFERENCES users(id),
  created_at   TEXT NOT NULL, request_key TEXT, periodicity TEXT NOT NULL DEFAULT 'weekly'
    CHECK (periodicity IN ('daily','weekly','biweekly','monthly','quarterly','annual','custom')), company_id TEXT NOT NULL REFERENCES companies(id),
  CHECK (period_end >= period_start),
  UNIQUE (company_id, code));

CREATE TABLE cost_centers (
  id         TEXT PRIMARY KEY,
  code       TEXT NOT NULL,
  name       TEXT NOT NULL,
  is_active  INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  notes      TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE data_processing_operations (
  id                  TEXT PRIMARY KEY,
  code                TEXT NOT NULL,
  name                TEXT NOT NULL,
  description         TEXT,
  legal_base_id       TEXT NOT NULL REFERENCES legal_bases(id),
  purpose             TEXT NOT NULL,
  data_categories     TEXT NOT NULL,
  data_subjects       TEXT NOT NULL,
  retention_period    TEXT,
  retention_justification TEXT,
  controller          TEXT DEFAULT 'Facil',
  dpo_contact         TEXT,
  is_active           INTEGER DEFAULT 1 CHECK (is_active IN (0,1)),
  created_by          TEXT REFERENCES users(id),
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  deleted_at          TEXT,
  deleted_by          TEXT REFERENCES users(id)
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE data_protection_officers (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL,          -- DPO-2026-000001
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT,
  department    TEXT,                          -- setor/├írea a que pertence
  active_from   TEXT NOT NULL,                 -- data de in├¡cio da designa├º├úo
  active_until  TEXT,                          -- data de t├®rmino (null = vigente)
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_by    TEXT NOT NULL REFERENCES users(id),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  deactivated_at TEXT,
  deactivated_by TEXT REFERENCES users(id),
  deactivation_reason TEXT
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE data_subject_requests (
  id                   TEXT PRIMARY KEY,
  code                 TEXT NOT NULL,          -- DSR-2026-000001
  data_subject_id      TEXT NOT NULL REFERENCES data_subjects(id),
  request_type         TEXT NOT NULL                   -- tipo de direito solicitado
                       CHECK (request_type IN (
                         'access',          -- confirma├º├úo de exist├¬ncia / acesso
                         'correction',      -- corre├º├úo de dados
                         'deletion',        -- elimina├º├úo/anonymiza├º├úo/bloqueio
                         'portability',     -- portabilidade dos dados
                         'revocation',      -- revoga├º├úo do consentimento
                         'information',     -- informa├º├úo de compartilhamento
                         'consequences',    -- consequ├¬ncias da negativa
                         'other'            -- outro
                       )),
  status               TEXT NOT NULL DEFAULT 'received'
                       CHECK (status IN ('received', 'in_progress', 'responded', 'rejected')),
  requested_at         TEXT NOT NULL,                  -- data da solicita├º├úo pelo titular
  due_date             TEXT NOT NULL,                  -- prazo de 15 dias (Art. 19)
  responded_at         TEXT,                           -- data da resposta
  response_summary     TEXT,                           -- resumo da resposta dada ao titular
  response_details     TEXT,                           -- detalhes completos da resposta
  responsible_user_id  TEXT REFERENCES users(id),      -- quem est├í tratando
  created_by           TEXT NOT NULL REFERENCES users(id),
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE data_subjects (
  id          TEXT PRIMARY KEY,
  code        TEXT NOT NULL,          -- SUBJ-2026-000001
  name        TEXT NOT NULL,
  email       TEXT,
  document    TEXT,                          -- CPF/CNPJ (apenas d├¡gitos)
  role        TEXT NOT NULL DEFAULT 'cliente',-- cliente, funcionario, fornecedor
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE departments (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL,
  name          TEXT NOT NULL,
  is_purchasing INTEGER NOT NULL DEFAULT 0 CHECK (is_purchasing IN (0,1)),
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  notes         TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE email_outbox (
  id         TEXT PRIMARY KEY,
  to_email   TEXT NOT NULL,
  subject    TEXT NOT NULL,
  body       TEXT NOT NULL,
  kind       TEXT NOT NULL,
  related_id TEXT,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed')),
  error      TEXT,
  created_at TEXT NOT NULL,
  sent_at    TEXT
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE integration_outbox (
  id              TEXT PRIMARY KEY,
  event_type      TEXT NOT NULL,
  aggregate_type  TEXT NOT NULL,
  aggregate_id    TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  payload_json    TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','processing','sent','failed')),
  attempts        INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at TEXT,
  last_error      TEXT,
  created_at      TEXT NOT NULL,
  processed_at    TEXT
, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, idempotency_key));

CREATE TABLE inventories (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL,
  period_label  TEXT NOT NULL,
  location_id   TEXT NOT NULL REFERENCES locations(id),
  status        TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open','closed','cancelled')),
  opened_by     TEXT NOT NULL REFERENCES users(id),
  opened_at     TEXT NOT NULL,
  closed_by     TEXT REFERENCES users(id),
  closed_at     TEXT,
  reopen_count  INTEGER NOT NULL DEFAULT 0,
  notes         TEXT
, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE legal_bases (
  id          TEXT PRIMARY KEY,
  code        TEXT NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,
  article_ref TEXT NOT NULL,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE location_types (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL,
  description TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 100,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE locations (
  id          TEXT PRIMARY KEY,
  unit_id     TEXT NOT NULL REFERENCES units(id),
  parent_id   TEXT REFERENCES locations(id),
  type_id     TEXT NOT NULL REFERENCES location_types(id),
  name        TEXT NOT NULL,
  code        TEXT,
  path        TEXT NOT NULL DEFAULT '',
  notes       TEXT,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE movements (
  id                   TEXT PRIMARY KEY,
  request_key          TEXT NOT NULL,
  type                 TEXT NOT NULL CHECK (type IN (
                         'purchase_receipt',  -- entrada por recebimento de compra
                         'issue',             -- sa├¡da definitiva / consumo direto
                         'transfer',          -- transfer├¬ncia entre locais
                         'replenish',         -- reposi├º├úo de ambiente (almoxarifado -> ambiente)
                         'consumption',       -- baixa por consumo medido
                         'maintenance_use',   -- consumo vinculado a ticket/OS
                         'return',            -- devolu├º├úo ao estoque
                         'loss',              -- perda, descarte ou vencimento
                         'inventory_adjust',  -- ajuste de invent├írio
                         'correction'         -- lan├ºamento corretivo / revers├úo
                       )),
  product_id           TEXT NOT NULL REFERENCES products(id),
  qty_milli            INTEGER NOT NULL CHECK (qty_milli > 0),
  from_location_id     TEXT REFERENCES locations(id),
  to_location_id       TEXT REFERENCES locations(id),
  reason               TEXT,
  ref_type             TEXT CHECK (ref_type IS NULL OR ref_type IN (
                         'ticket','work_order','purchase_request','purchase_receipt',
                         'inventory','consumption','manual'
                       )),
  ref_id               TEXT,
  reverses_movement_id TEXT REFERENCES movements(id),
  user_id              TEXT NOT NULL REFERENCES users(id),
  occurred_at          TEXT NOT NULL,
  created_at           TEXT NOT NULL,
  notes                TEXT,
  unit_cost_cents      INTEGER, counterparty TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  CHECK (from_location_id IS NOT NULL OR to_location_id IS NOT NULL),
  CHECK (from_location_id IS NULL OR to_location_id IS NULL OR from_location_id <> to_location_id),
  UNIQUE (company_id, request_key));

CREATE TABLE payment_methods (
  id                     TEXT PRIMARY KEY,
  code                   TEXT NOT NULL,
  name                   TEXT NOT NULL,
  requires_authorization INTEGER NOT NULL DEFAULT 1 CHECK (requires_authorization IN (0,1)),
  requires_quote         INTEGER NOT NULL DEFAULT 0 CHECK (requires_quote IN (0,1)),
  is_active              INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  sort_order             INTEGER NOT NULL DEFAULT 0,
  notes                  TEXT,
  created_at             TEXT NOT NULL,
  updated_at             TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE product_categories (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  parent_id   TEXT REFERENCES product_categories(id),
  description TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 100,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE products (
  id                  TEXT PRIMARY KEY,
  sku                 TEXT,
  name                TEXT NOT NULL,
  description         TEXT,
  category_id         TEXT REFERENCES product_categories(id),
  -- unidade de consumo
  uom_id              TEXT NOT NULL REFERENCES uoms(id),
  -- embalagem comercial e fator de convers├úo (1 embalagem = pack_factor unidades de consumo)
  pack_uom_id         TEXT REFERENCES uoms(id),
  pack_factor         INTEGER NOT NULL DEFAULT 1 CHECK (pack_factor > 0),
  min_qty_milli       INTEGER NOT NULL DEFAULT 0 CHECK (min_qty_milli >= 0),
  default_supplier_id TEXT REFERENCES suppliers(id),
  requires_location   INTEGER NOT NULL DEFAULT 1 CHECK (requires_location IN (0,1)),
  is_active           INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  notes               TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
, catalog_status TEXT NOT NULL DEFAULT 'complete'
  CHECK (catalog_status IN ('complete', 'incomplete')), deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, sku));

CREATE TABLE purchase_awards (
  id              TEXT PRIMARY KEY,
  request_id      TEXT NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  request_item_id TEXT NOT NULL UNIQUE REFERENCES purchase_request_items(id) ON DELETE CASCADE,
  quote_id        TEXT NOT NULL REFERENCES purchase_quotes(id),
  supplier_id     TEXT NOT NULL REFERENCES suppliers(id),
  qty_milli       INTEGER NOT NULL CHECK (qty_milli > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  awarded_by      TEXT NOT NULL REFERENCES users(id),
  awarded_at      TEXT NOT NULL,
  notes           TEXT,
  created_at      TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE purchase_orders (
  id              TEXT PRIMARY KEY,
  code            TEXT NOT NULL,
  request_id      TEXT NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  supplier_id     TEXT NOT NULL REFERENCES suppliers(id),
  order_ref       TEXT,
  status          TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open','sent','confirmed','partially_received','received','cancelled')),
  currency        TEXT NOT NULL DEFAULT 'BRL',
  total_cents     INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  cost_center_id  TEXT REFERENCES cost_centers(id),
  gl_account      TEXT,
  external_system TEXT,
  external_id     TEXT,
  external_status TEXT,
  sync_status     TEXT NOT NULL DEFAULT 'pending'
                    CHECK (sync_status IN ('pending','synced','error','not_applicable')),
  sync_error      TEXT,
  notes           TEXT,
  created_by      TEXT NOT NULL REFERENCES users(id),
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
, payment_method_id TEXT REFERENCES payment_methods(id), payment_terms TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE purchase_quotes (
  id             TEXT PRIMARY KEY,
  code           TEXT NOT NULL,
  request_id     TEXT NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  supplier_id    TEXT NOT NULL REFERENCES suppliers(id),
  status         TEXT NOT NULL DEFAULT 'registered'
                   CHECK (status IN ('registered','approved','rejected')),
  notes          TEXT,
  created_by     TEXT NOT NULL REFERENCES users(id),
  approved_by    TEXT REFERENCES users(id),
  approved_at    TEXT,
  approval_notes TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
, payment_method_id TEXT REFERENCES payment_methods(id), payment_terms TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE purchase_receipts (
  id           TEXT PRIMARY KEY,
  code         TEXT NOT NULL,
  request_key  TEXT NOT NULL,          -- idempotencia do recebimento
  request_id   TEXT REFERENCES purchase_requests(id),
  supplier_id  TEXT REFERENCES suppliers(id),
  received_by  TEXT NOT NULL REFERENCES users(id),
  received_at  TEXT NOT NULL,
  document_ref TEXT,
  notes        TEXT,
  status       TEXT NOT NULL DEFAULT 'confirmed'
                 CHECK (status IN ('draft','confirmed','cancelled')),
  cancel_reason TEXT,
  created_at   TEXT NOT NULL
, purchase_order_id TEXT REFERENCES purchase_orders(id), invoice_number TEXT, invoice_series TEXT, invoice_date TEXT, invoice_total_cents INTEGER
  CHECK (invoice_total_cents IS NULL OR invoice_total_cents >= 0), company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code),
  UNIQUE (company_id, request_key));

CREATE TABLE "purchase_requests" (
  id             TEXT PRIMARY KEY,
  code           TEXT NOT NULL,
  requester_id   TEXT NOT NULL REFERENCES users(id),
  location_id    TEXT REFERENCES locations(id),
  justification  TEXT,
  priority       TEXT NOT NULL DEFAULT 'normal'
                   CHECK (priority IN ('low','normal','high','urgent')),
  status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
                   'draft','pending_approval','approved','rejected','quoting',
                   'quote_returned','quote_approved','purchasing','ordered',
                   'partially_received','received','cancelled')),
  desired_date   TEXT,
  approved_by    TEXT REFERENCES users(id),
  approved_at    TEXT,
  approval_notes TEXT,
  cancel_reason  TEXT,
  notes          TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
, workflow_version INTEGER NOT NULL DEFAULT 1
  CHECK (workflow_version IN (1,2)), approval_stage TEXT NOT NULL DEFAULT 'completed'
  CHECK (approval_stage IN ('manager','direction','purchasing','buyer','award','receipt','completed')), routing TEXT NOT NULL DEFAULT 'standard'
  CHECK (routing IN ('standard','direct_to_purchasing')), budget_status TEXT NOT NULL DEFAULT 'not_required'
  CHECK (budget_status IN ('pending','approved','rejected','not_required')), budget_notes TEXT, cost_center_id TEXT REFERENCES cost_centers(id), gl_account TEXT, external_ref TEXT, finance_status TEXT NOT NULL DEFAULT 'not_required'
  CHECK (finance_status IN ('pending','committed','received','not_required')), manager_approved_by TEXT REFERENCES users(id), manager_approved_at TEXT, direction_approved_by TEXT REFERENCES users(id), direction_approved_at TEXT, direct_authorized_by TEXT REFERENCES users(id), direct_authorized_at TEXT, flow_revision INTEGER NOT NULL DEFAULT 2
  CHECK (flow_revision IN (1,2,3)), department_id TEXT REFERENCES departments(id), purchase_mode TEXT
  CHECK (purchase_mode IS NULL OR purchase_mode IN ('quote','budget','direct')), payment_method_id TEXT REFERENCES payment_methods(id), payment_terms TEXT, purchasing_authorized_by TEXT REFERENCES users(id), purchasing_authorized_at TEXT, triage_completed_at TEXT, triage_completed_by TEXT REFERENCES users(id), returned_at TEXT, returned_by TEXT REFERENCES users(id), returned_reason TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE roles (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL,
  description TEXT,
  is_system   INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0,1)),
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE security_incidents (
  id                    TEXT PRIMARY KEY,
  code                  TEXT NOT NULL,          -- INC-2026-000001
  title                 TEXT NOT NULL,
  description           TEXT NOT NULL,                 -- natureza do incidente
  severity              TEXT NOT NULL DEFAULT 'medium'
                        CHECK (severity IN ('low','medium','high','critical')),
  detected_at           TEXT NOT NULL,                 -- data/hora da detec├º├úo
  data_affected         TEXT NOT NULL,                 -- JSON: natureza dos dados pessoais afetados (I)
  subjects_affected     TEXT NOT NULL,                 -- JSON/descri├º├úo: titulares envolvidos (II)
  security_measures     TEXT,                          -- medidas de prote├º├úo usadas (III)
  risks                 TEXT,                          -- riscos relacionados (IV)
  communication_delay_reason TEXT,                     -- motivo da demora (V)
  mitigation_measures   TEXT,                          -- medidas de revers├úo/mitiga├º├úo (VI)
  status                TEXT NOT NULL DEFAULT 'detected'
                        CHECK (status IN ('detected','in_analysis','communicating','communicated','resolved')),
  anpd_notified_at      TEXT,                          -- comunica├º├úo ├á autoridade nacional
  subjects_notified_at  TEXT,                          -- comunica├º├úo aos titulares
  notification_medium   TEXT,                          -- meio da comunica├º├úo aos titulares
  responsible_user_id   TEXT REFERENCES users(id),     -- respons├ível pelo tratamento do incidente
  resolved_at           TEXT,
  resolution_summary    TEXT,
  created_by            TEXT NOT NULL REFERENCES users(id),
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE security_measures (
  id                TEXT PRIMARY KEY,
  code              TEXT NOT NULL,          -- SEC-2026-000001
  name              TEXT NOT NULL,
  description       TEXT,
  type              TEXT NOT NULL                   -- t├®cnica ou administrativa
                    CHECK (type IN ('technical','administrative')),
  category          TEXT NOT NULL                   -- categoria da medida
                    CHECK (category IN (
                      'encryption',        -- criptografia
                      'access_control',    -- controle de acesso
                      'backup',            -- backup e recupera├º├úo
                      'logging',           -- logs e auditoria
                      'training',          -- treinamento e conscientiza├º├úo
                      'incident_response', -- resposta a incidentes
                      'governance',        -- governan├ºa e boas pr├íticas
                      'network',           -- seguran├ºa de rede
                      'other'              -- outro
                    )),
  implementation_status TEXT NOT NULL DEFAULT 'planned'
                        CHECK (implementation_status IN (
                          'implemented',       -- implementada
                          'partially',         -- parcialmente implementada
                          'planned',           -- planejada
                          'not_implemented'    -- n├úo implementada
                        )),
  responsible_user_id TEXT REFERENCES users(id),     -- respons├ível pela medida
  review_frequency  TEXT,                           -- periodicidade de revis├úo (ex: anual, trimestral)
  last_review_at    TEXT,                           -- data da ├║ltima revis├úo
  next_review_at    TEXT,                           -- pr├│xima revis├úo prevista
  evidence          TEXT,                           -- evid├¬ncia de implementa├º├úo (refer├¬ncia, documento, controle)
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  deactivated_at    TEXT,
  deactivated_by    TEXT REFERENCES users(id),
  deactivation_reason TEXT,
  created_by        TEXT NOT NULL REFERENCES users(id),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE stock (
  product_id  TEXT NOT NULL REFERENCES products(id),
  location_id TEXT NOT NULL REFERENCES locations(id),
  qty_milli   INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL, company_id TEXT NOT NULL REFERENCES companies(id),
  PRIMARY KEY (product_id, location_id)
);

CREATE TABLE suppliers (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  doc          TEXT,
  contact_name TEXT,
  phone        TEXT,
  email        TEXT,
  notes        TEXT,
  is_active    INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE support_articles (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  category   TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general','security','news','faq')),
  summary    TEXT,
  body       TEXT NOT NULL,
  pinned     INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0,1)),
  published  INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE support_requests (
  id                     TEXT PRIMARY KEY,
  code                   TEXT NOT NULL,
  kind                   TEXT NOT NULL CHECK (kind IN ('password_reset','help')),
  status                 TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','in_progress','resolved')),
  requester_name         TEXT NOT NULL,
  requester_email        TEXT NOT NULL,
  requester_sector       TEXT,
  requester_registration TEXT,
  reason                 TEXT NOT NULL,
  -- Preenchido quando o pedido e aberto por um usuario logado.
  user_id                TEXT REFERENCES users(id) ON DELETE SET NULL,
  -- Apenas o hash do token de acompanhamento; o token em si so existe no link.
  token_hash             TEXT NOT NULL UNIQUE,
  created_at             TEXT NOT NULL,
  updated_at             TEXT NOT NULL,
  resolved_at            TEXT,
  resolved_by            TEXT REFERENCES users(id) ON DELETE SET NULL
, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE ticket_categories (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  code         TEXT,
  default_kind TEXT NOT NULL DEFAULT 'maintenance'
                 CHECK (default_kind IN ('cleaning','maintenance','other')),
  description  TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 100,
  is_active    INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, name));

CREATE TABLE ticket_intake_events (
  id          TEXT PRIMARY KEY,
  source      TEXT NOT NULL,
  ip          TEXT,
  external_ref TEXT,
  ticket_id   TEXT REFERENCES tickets(id),
  outcome     TEXT NOT NULL CHECK (outcome IN ('accepted','rejected','duplicate')),
  created_at  TEXT NOT NULL
, company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE tickets (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL,
  title         TEXT NOT NULL,
  description   TEXT,
  category_id   TEXT REFERENCES ticket_categories(id),
  location_id   TEXT REFERENCES locations(id),
  priority      TEXT NOT NULL DEFAULT 'normal'
                  CHECK (priority IN ('low','normal','high','urgent')),
  status        TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open','in_progress','waiting_material','resolved','converted','cancelled')),
  requester_id  TEXT NOT NULL REFERENCES users(id),
  assignee_id   TEXT REFERENCES users(id),
  resolution    TEXT,
  resolved_at   TEXT,
  resolved_by   TEXT REFERENCES users(id),
  cancel_reason TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
, source TEXT NOT NULL DEFAULT 'internal'
  CHECK (source IN ('internal','api','servicenow','public')), external_ref TEXT, intake_name TEXT, intake_email TEXT, intake_phone TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE units (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL,
  address     TEXT,
  notes       TEXT,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE uoms (
  id         TEXT PRIMARY KEY,
  code       TEXT NOT NULL,
  name       TEXT NOT NULL,
  allows_decimal INTEGER NOT NULL DEFAULT 0 CHECK (allows_decimal IN (0,1)),
  is_active  INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL
, deleted_at TEXT, deleted_by TEXT, company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE users (
  id                   TEXT PRIMARY KEY,
  name                 TEXT NOT NULL,
  email                TEXT NOT NULL UNIQUE,
  password_hash        TEXT,
  password_salt        TEXT,
  password_iterations  INTEGER,
  role_id              TEXT NOT NULL REFERENCES roles(id),
  unit_id              TEXT REFERENCES units(id),
  employee_code        TEXT,
  phone                TEXT,
  job_title            TEXT,
  notes                TEXT,
  is_active            INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0,1)),
  last_login_at        TEXT,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL
, theme TEXT, department_id TEXT REFERENCES departments(id), deleted_at TEXT, deleted_by TEXT, is_platform_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_platform_admin IN (0,1)), company_id TEXT NOT NULL REFERENCES companies(id));

CREATE TABLE work_orders (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL,
  ticket_id     TEXT UNIQUE REFERENCES tickets(id),
  title         TEXT NOT NULL,
  description   TEXT,
  category_id   TEXT REFERENCES ticket_categories(id),
  location_id   TEXT REFERENCES locations(id),
  assignee_id   TEXT REFERENCES users(id),
  priority      TEXT NOT NULL DEFAULT 'normal'
                  CHECK (priority IN ('low','normal','high','urgent')),
  status        TEXT NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open','planned','in_progress','waiting_material','done','cancelled')),
  requires_material INTEGER NOT NULL DEFAULT 0 CHECK (requires_material IN (0,1)),
  planned_at    TEXT,
  started_at    TEXT,
  finished_at   TEXT,
  result        TEXT,
  cancel_reason TEXT,
  notes         TEXT,
  created_by    TEXT NOT NULL REFERENCES users(id),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
, parent_work_order_id TEXT REFERENCES work_orders(id), company_id TEXT NOT NULL REFERENCES companies(id),
  UNIQUE (company_id, code));

CREATE TABLE "settings" (
  company_id  TEXT NOT NULL DEFAULT 'cmp_corpservices' REFERENCES companies(id),
  key         TEXT NOT NULL,
  value       TEXT NOT NULL,
  description TEXT,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT REFERENCES users(id),
  PRIMARY KEY (company_id, key)
);

-- -----------------------------------------------------------------------------
-- 3) Recria tabelas derivadas (sem company_id proprio, inalteradas)
-- -----------------------------------------------------------------------------
CREATE TABLE asset_movements (
  id                  TEXT PRIMARY KEY,
  asset_id            TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  type                TEXT NOT NULL
                      CHECK (type IN ('acquisition','transfer','assignment','status_change','condition_change','maintenance','disposal','inventory')),
  from_location_id    TEXT REFERENCES locations(id),
  to_location_id      TEXT REFERENCES locations(id),
  from_user_id        TEXT REFERENCES users(id),
  to_user_id          TEXT REFERENCES users(id),
  from_status         TEXT,
  to_status           TEXT,
  from_condition      TEXT,
  to_condition        TEXT,
  reason              TEXT,
  reference_type      TEXT,        -- ticket, work_order, purchase_receipt, etc.
  reference_id        TEXT,
  movement_date       TEXT NOT NULL,
  created_by          TEXT NOT NULL REFERENCES users(id),
  created_at          TEXT NOT NULL
);

CREATE TABLE consumption_items (
  id             TEXT PRIMARY KEY,
  consumption_id TEXT NOT NULL REFERENCES consumption_records(id) ON DELETE CASCADE,
  product_id     TEXT NOT NULL REFERENCES products(id),
  qty_milli      INTEGER NOT NULL CHECK (qty_milli > 0),
  location_id    TEXT REFERENCES locations(id),
  -- v├¡nculo com a baixa efetiva de estoque. UNIQUE impede dupla dedu├º├úo.
  movement_id    TEXT UNIQUE REFERENCES movements(id),
  notes          TEXT
);

CREATE TABLE department_managers (
  department_id TEXT NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at    TEXT NOT NULL,
  PRIMARY KEY (department_id, user_id)
);

CREATE TABLE inventory_counts (
  id                 TEXT PRIMARY KEY,
  inventory_item_id  TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  counted_qty_milli  INTEGER NOT NULL CHECK (counted_qty_milli >= 0),
  system_qty_milli   INTEGER NOT NULL,
  justification      TEXT,
  notes              TEXT,
  counted_by         TEXT NOT NULL REFERENCES users(id),
  counted_at         TEXT NOT NULL,
  is_correction      INTEGER NOT NULL DEFAULT 0 CHECK (is_correction IN (0,1)),
  superseded_by      TEXT REFERENCES inventory_counts(id)
);

CREATE TABLE inventory_items (
  id                    TEXT PRIMARY KEY,
  inventory_id          TEXT NOT NULL REFERENCES inventories(id) ON DELETE CASCADE,
  product_id            TEXT NOT NULL REFERENCES products(id),
  system_qty_milli      INTEGER NOT NULL,
  counted_qty_milli     INTEGER CHECK (counted_qty_milli IS NULL OR counted_qty_milli >= 0),
  difference_milli      INTEGER,
  status                TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','counted','divergent','adjusted','skipped')),
  counted_by            TEXT REFERENCES users(id),
  counted_at            TEXT,
  justification         TEXT,
  notes                 TEXT,
  is_inactive_product   INTEGER NOT NULL DEFAULT 0 CHECK (is_inactive_product IN (0,1)),
  adjustment_movement_id TEXT UNIQUE REFERENCES movements(id),
  UNIQUE (inventory_id, product_id)
);

CREATE TABLE notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT,
  link        TEXT,
  entity_type TEXT,
  entity_id   TEXT,
  read_at     TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE purchase_order_items (
  id              TEXT PRIMARY KEY,
  order_id        TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  request_item_id TEXT NOT NULL REFERENCES purchase_request_items(id),
  qty_milli       INTEGER NOT NULL CHECK (qty_milli > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  received_qty_milli INTEGER NOT NULL DEFAULT 0 CHECK (received_qty_milli >= 0),
  notes           TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE purchase_quote_items (
  id               TEXT PRIMARY KEY,
  quote_id         TEXT NOT NULL REFERENCES purchase_quotes(id) ON DELETE CASCADE,
  request_item_id  TEXT NOT NULL REFERENCES purchase_request_items(id) ON DELETE CASCADE,
  qty_milli        INTEGER NOT NULL CHECK (qty_milli > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  notes            TEXT,
  created_at       TEXT NOT NULL,
  UNIQUE (quote_id, request_item_id)
);

CREATE TABLE purchase_receipt_items (
  id               TEXT PRIMARY KEY,
  receipt_id       TEXT NOT NULL REFERENCES purchase_receipts(id) ON DELETE CASCADE,
  request_item_id  TEXT REFERENCES purchase_request_items(id),
  product_id       TEXT REFERENCES products(id),
  qty_milli        INTEGER NOT NULL CHECK (qty_milli > 0),
  to_location_id   TEXT REFERENCES locations(id),
  movement_id      TEXT UNIQUE REFERENCES movements(id),
  has_discrepancy  INTEGER NOT NULL DEFAULT 0 CHECK (has_discrepancy IN (0,1)),
  discrepancy_note TEXT,
  notes            TEXT,
  created_at       TEXT NOT NULL
, purchase_order_item_id TEXT REFERENCES purchase_order_items(id));

CREATE TABLE purchase_request_items (
  id                  TEXT PRIMARY KEY,
  request_id          TEXT NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
  product_id          TEXT REFERENCES products(id),
  description         TEXT,
  qty_milli           INTEGER NOT NULL CHECK (qty_milli > 0),
  uom_id              TEXT REFERENCES uoms(id),
  qty_approved_milli  INTEGER CHECK (qty_approved_milli IS NULL OR qty_approved_milli >= 0),
  qty_ordered_milli   INTEGER CHECK (qty_ordered_milli IS NULL OR qty_ordered_milli >= 0),
  qty_received_milli  INTEGER NOT NULL DEFAULT 0 CHECK (qty_received_milli >= 0),
  supplier_id         TEXT REFERENCES suppliers(id),
  order_ref           TEXT,
  unit_price_cents    INTEGER CHECK (unit_price_cents IS NULL OR unit_price_cents >= 0),
  purchase_mode       TEXT CHECK (purchase_mode IS NULL OR purchase_mode IN ('direct','quote')),
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
                        'pending','approved','rejected','ordered',
                        'partially_received','received','cancelled')),
  notes               TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);

CREATE TABLE role_permissions (
  role_id         TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_code TEXT NOT NULL REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_code)
);

CREATE TABLE sessions (
  token_hash   TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  user_agent   TEXT,
  ip           TEXT
);

CREATE TABLE support_messages (
  id          TEXT PRIMARY KEY,
  request_id  TEXT NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  author_type TEXT NOT NULL CHECK (author_type IN ('requester','staff')),
  author_name TEXT NOT NULL,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE TABLE ticket_comments (
  id         TEXT PRIMARY KEY,
  ticket_id  TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  is_internal INTEGER NOT NULL DEFAULT 0 CHECK (is_internal IN (0,1)),
  user_id    TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE user_location_scopes (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, location_id)
);

CREATE TABLE work_order_checklist_items (
  id            TEXT PRIMARY KEY,
  work_order_id TEXT NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,
  notes         TEXT,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_done       INTEGER NOT NULL DEFAULT 0 CHECK (is_done IN (0, 1)),
  done_at       TEXT,
  done_by       TEXT REFERENCES users(id),
  created_by    TEXT NOT NULL REFERENCES users(id),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE work_order_events (
  id            TEXT PRIMARY KEY,
  work_order_id TEXT NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('created','status_change','comment','material_use','assignment','checklist')),
  from_status   TEXT,
  to_status     TEXT,
  body          TEXT,
  user_id       TEXT NOT NULL REFERENCES users(id),
  created_at    TEXT NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4) Restaura as linhas (pais antes das filhas)
-- -----------------------------------------------------------------------------
INSERT INTO units (id, name, code, address, notes, is_active, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, name, code, address, notes, is_active, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_units;
INSERT INTO location_types (id, name, code, description, sort_order, is_active, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, name, code, description, sort_order, is_active, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_location_types;
INSERT INTO roles (id, name, code, description, is_system, is_active, created_at, updated_at, company_id) SELECT id, name, code, description, is_system, is_active, created_at, updated_at, company_id FROM _bk_roles;
INSERT INTO departments (id, code, name, is_purchasing, is_active, notes, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, code, name, is_purchasing, is_active, notes, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_departments;
INSERT INTO locations (id, unit_id, parent_id, type_id, name, code, path, notes, is_active, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, unit_id, parent_id, type_id, name, code, path, notes, is_active, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_locations;
INSERT INTO cost_centers (id, code, name, is_active, notes, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, code, name, is_active, notes, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_cost_centers;
INSERT INTO payment_methods (id, code, name, requires_authorization, requires_quote, is_active, sort_order, notes, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, code, name, requires_authorization, requires_quote, is_active, sort_order, notes, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_payment_methods;
INSERT INTO users (id, name, email, password_hash, password_salt, password_iterations, role_id, unit_id, employee_code, phone, job_title, notes, is_active, must_change_password, last_login_at, created_at, updated_at, theme, department_id, deleted_at, deleted_by, company_id) SELECT id, name, email, password_hash, password_salt, password_iterations, role_id, unit_id, employee_code, phone, job_title, notes, is_active, must_change_password, last_login_at, created_at, updated_at, theme, department_id, deleted_at, deleted_by, company_id FROM _bk_users;
INSERT INTO product_categories (id, name, parent_id, description, sort_order, is_active, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, name, parent_id, description, sort_order, is_active, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_product_categories;
INSERT INTO uoms (id, code, name, allows_decimal, is_active, created_at, deleted_at, deleted_by, company_id) SELECT id, code, name, allows_decimal, is_active, created_at, deleted_at, deleted_by, company_id FROM _bk_uoms;
INSERT INTO suppliers (id, name, doc, contact_name, phone, email, notes, is_active, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, name, doc, contact_name, phone, email, notes, is_active, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_suppliers;
INSERT INTO ticket_categories (id, name, code, default_kind, description, sort_order, is_active, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, name, code, default_kind, description, sort_order, is_active, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_ticket_categories;
INSERT INTO purchase_requests (id, code, requester_id, location_id, justification, priority, status, desired_date, approved_by, approved_at, approval_notes, cancel_reason, notes, created_at, updated_at, workflow_version, approval_stage, routing, budget_status, budget_notes, cost_center_id, gl_account, external_ref, finance_status, manager_approved_by, manager_approved_at, direction_approved_by, direction_approved_at, direct_authorized_by, direct_authorized_at, flow_revision, department_id, purchase_mode, payment_method_id, payment_terms, purchasing_authorized_by, purchasing_authorized_at, triage_completed_at, triage_completed_by, returned_at, returned_by, returned_reason, company_id) SELECT id, code, requester_id, location_id, justification, priority, status, desired_date, approved_by, approved_at, approval_notes, cancel_reason, notes, created_at, updated_at, workflow_version, approval_stage, routing, budget_status, budget_notes, cost_center_id, gl_account, external_ref, finance_status, manager_approved_by, manager_approved_at, direction_approved_by, direction_approved_at, direct_authorized_by, direct_authorized_at, flow_revision, department_id, purchase_mode, payment_method_id, payment_terms, purchasing_authorized_by, purchasing_authorized_at, triage_completed_at, triage_completed_by, returned_at, returned_by, returned_reason, company_id FROM _bk_purchase_requests;
INSERT INTO products (id, sku, name, description, category_id, uom_id, pack_uom_id, pack_factor, min_qty_milli, default_supplier_id, requires_location, is_active, notes, created_at, updated_at, catalog_status, deleted_at, deleted_by, company_id) SELECT id, sku, name, description, category_id, uom_id, pack_uom_id, pack_factor, min_qty_milli, default_supplier_id, requires_location, is_active, notes, created_at, updated_at, catalog_status, deleted_at, deleted_by, company_id FROM _bk_products;
INSERT INTO tickets (id, code, title, description, category_id, location_id, priority, status, requester_id, assignee_id, resolution, resolved_at, resolved_by, cancel_reason, created_at, updated_at, source, external_ref, intake_name, intake_email, intake_phone, company_id) SELECT id, code, title, description, category_id, location_id, priority, status, requester_id, assignee_id, resolution, resolved_at, resolved_by, cancel_reason, created_at, updated_at, source, external_ref, intake_name, intake_email, intake_phone, company_id FROM _bk_tickets;
INSERT INTO purchase_orders (id, code, request_id, supplier_id, order_ref, status, currency, total_cents, cost_center_id, gl_account, external_system, external_id, external_status, sync_status, sync_error, notes, created_by, created_at, updated_at, payment_method_id, payment_terms, company_id) SELECT id, code, request_id, supplier_id, order_ref, status, currency, total_cents, cost_center_id, gl_account, external_system, external_id, external_status, sync_status, sync_error, notes, created_by, created_at, updated_at, payment_method_id, payment_terms, company_id FROM _bk_purchase_orders;
INSERT INTO purchase_request_items (id, request_id, product_id, description, qty_milli, uom_id, qty_approved_milli, qty_ordered_milli, qty_received_milli, supplier_id, order_ref, unit_price_cents, purchase_mode, status, notes, created_at, updated_at) SELECT id, request_id, product_id, description, qty_milli, uom_id, qty_approved_milli, qty_ordered_milli, qty_received_milli, supplier_id, order_ref, unit_price_cents, purchase_mode, status, notes, created_at, updated_at FROM _bk_purchase_request_items;
INSERT INTO inventories (id, code, period_label, location_id, status, opened_by, opened_at, closed_by, closed_at, reopen_count, notes, company_id) SELECT id, code, period_label, location_id, status, opened_by, opened_at, closed_by, closed_at, reopen_count, notes, company_id FROM _bk_inventories;
INSERT INTO movements (id, request_key, type, product_id, qty_milli, from_location_id, to_location_id, reason, ref_type, ref_id, reverses_movement_id, user_id, occurred_at, created_at, notes, unit_cost_cents, counterparty, company_id) SELECT id, request_key, type, product_id, qty_milli, from_location_id, to_location_id, reason, ref_type, ref_id, reverses_movement_id, user_id, occurred_at, created_at, notes, unit_cost_cents, counterparty, company_id FROM _bk_movements;
INSERT INTO legal_bases (id, code, name, description, article_ref, is_active, created_at, updated_at, company_id) SELECT id, code, name, description, article_ref, is_active, created_at, updated_at, company_id FROM _bk_legal_bases;
INSERT INTO asset_categories (id, code, name, description, sort_order, is_active, deleted_at, deleted_by, created_at, updated_at, company_id) SELECT id, code, name, description, sort_order, is_active, deleted_at, deleted_by, created_at, updated_at, company_id FROM _bk_asset_categories;
INSERT INTO work_orders (id, code, ticket_id, title, description, category_id, location_id, assignee_id, priority, status, requires_material, planned_at, started_at, finished_at, result, cancel_reason, notes, created_by, created_at, updated_at, parent_work_order_id, company_id) SELECT id, code, ticket_id, title, description, category_id, location_id, assignee_id, priority, status, requires_material, planned_at, started_at, finished_at, result, cancel_reason, notes, created_by, created_at, updated_at, parent_work_order_id, company_id FROM _bk_work_orders;
INSERT INTO support_requests (id, code, kind, status, requester_name, requester_email, requester_sector, requester_registration, reason, user_id, token_hash, created_at, updated_at, resolved_at, resolved_by, company_id) SELECT id, code, kind, status, requester_name, requester_email, requester_sector, requester_registration, reason, user_id, token_hash, created_at, updated_at, resolved_at, resolved_by, company_id FROM _bk_support_requests;
INSERT INTO purchase_receipts (id, code, request_key, request_id, supplier_id, received_by, received_at, document_ref, notes, status, cancel_reason, created_at, purchase_order_id, invoice_number, invoice_series, invoice_date, invoice_total_cents, company_id) SELECT id, code, request_key, request_id, supplier_id, received_by, received_at, document_ref, notes, status, cancel_reason, created_at, purchase_order_id, invoice_number, invoice_series, invoice_date, invoice_total_cents, company_id FROM _bk_purchase_receipts;
INSERT INTO purchase_order_items (id, order_id, request_item_id, qty_milli, unit_price_cents, received_qty_milli, notes, created_at, updated_at) SELECT id, order_id, request_item_id, qty_milli, unit_price_cents, received_qty_milli, notes, created_at, updated_at FROM _bk_purchase_order_items;
INSERT INTO purchase_quotes (id, code, request_id, supplier_id, status, notes, created_by, approved_by, approved_at, approval_notes, created_at, updated_at, payment_method_id, payment_terms, company_id) SELECT id, code, request_id, supplier_id, status, notes, created_by, approved_by, approved_at, approval_notes, created_at, updated_at, payment_method_id, payment_terms, company_id FROM _bk_purchase_quotes;
INSERT INTO inventory_items (id, inventory_id, product_id, system_qty_milli, counted_qty_milli, difference_milli, status, counted_by, counted_at, justification, notes, is_inactive_product, adjustment_movement_id) SELECT id, inventory_id, product_id, system_qty_milli, counted_qty_milli, difference_milli, status, counted_by, counted_at, justification, notes, is_inactive_product, adjustment_movement_id FROM _bk_inventory_items;
INSERT INTO data_subjects (id, code, name, email, document, role, is_active, created_at, updated_at, company_id) SELECT id, code, name, email, document, role, is_active, created_at, updated_at, company_id FROM _bk_data_subjects;
INSERT INTO consumption_records (id, code, period_start, period_end, location_id, scope_note, status, notes, cancel_reason, cancelled_at, cancelled_by, created_by, created_at, request_key, periodicity, company_id) SELECT id, code, period_start, period_end, location_id, scope_note, status, notes, cancel_reason, cancelled_at, cancelled_by, created_by, created_at, request_key, periodicity, company_id FROM _bk_consumption_records;
INSERT INTO data_processing_operations (id, code, name, description, legal_base_id, purpose, data_categories, data_subjects, retention_period, retention_justification, controller, dpo_contact, is_active, created_by, created_at, updated_at, deleted_at, deleted_by, company_id) SELECT id, code, name, description, legal_base_id, purpose, data_categories, data_subjects, retention_period, retention_justification, controller, dpo_contact, is_active, created_by, created_at, updated_at, deleted_at, deleted_by, company_id FROM _bk_data_processing_operations;
INSERT INTO assets (id, code, tag, name, description, category_id, status, condition, criticality, location_id, department_id, custodian_user_id, cost_center_id, supplier_id, acquisition_date, acquisition_value_cents, invoice_number, invoice_series, warranty_until, serial_number, manufacturer, model, manufacture_year, notes, retired_at, retired_reason, retired_by, created_by, created_at, updated_at, company_id) SELECT id, code, tag, name, description, category_id, status, condition, criticality, location_id, department_id, custodian_user_id, cost_center_id, supplier_id, acquisition_date, acquisition_value_cents, invoice_number, invoice_series, warranty_until, serial_number, manufacturer, model, manufacture_year, notes, retired_at, retired_reason, retired_by, created_by, created_at, updated_at, company_id FROM _bk_assets;
INSERT INTO work_order_events (id, work_order_id, type, from_status, to_status, body, user_id, created_at) SELECT id, work_order_id, type, from_status, to_status, body, user_id, created_at FROM _bk_work_order_events;
INSERT INTO work_order_checklist_items (id, work_order_id, label, notes, sort_order, is_done, done_at, done_by, created_by, created_at, updated_at) SELECT id, work_order_id, label, notes, sort_order, is_done, done_at, done_by, created_by, created_at, updated_at FROM _bk_work_order_checklist_items;
INSERT INTO user_location_scopes (user_id, location_id) SELECT user_id, location_id FROM _bk_user_location_scopes;
INSERT INTO ticket_intake_events (id, source, ip, external_ref, ticket_id, outcome, created_at, company_id) SELECT id, source, ip, external_ref, ticket_id, outcome, created_at, company_id FROM _bk_ticket_intake_events;
INSERT INTO ticket_comments (id, ticket_id, body, is_internal, user_id, created_at) SELECT id, ticket_id, body, is_internal, user_id, created_at FROM _bk_ticket_comments;
INSERT INTO support_messages (id, request_id, author_type, author_name, user_id, body, created_at) SELECT id, request_id, author_type, author_name, user_id, body, created_at FROM _bk_support_messages;
INSERT INTO support_articles (id, title, category, summary, body, pinned, published, created_by, created_at, updated_at, company_id) SELECT id, title, category, summary, body, pinned, published, created_by, created_at, updated_at, company_id FROM _bk_support_articles;
INSERT INTO stock (product_id, location_id, qty_milli, updated_at, company_id) SELECT product_id, location_id, qty_milli, updated_at, company_id FROM _bk_stock;
INSERT INTO settings (company_id, key, value, description, updated_at, updated_by) SELECT company_id, key, value, description, updated_at, updated_by FROM _bk_settings;
INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at, user_agent, ip) SELECT token_hash, user_id, created_at, expires_at, last_seen_at, user_agent, ip FROM _bk_sessions;
INSERT INTO security_measures (id, code, name, description, type, category, implementation_status, responsible_user_id, review_frequency, last_review_at, next_review_at, evidence, is_active, deactivated_at, deactivated_by, deactivation_reason, created_by, created_at, updated_at, company_id) SELECT id, code, name, description, type, category, implementation_status, responsible_user_id, review_frequency, last_review_at, next_review_at, evidence, is_active, deactivated_at, deactivated_by, deactivation_reason, created_by, created_at, updated_at, company_id FROM _bk_security_measures;
INSERT INTO security_incidents (id, code, title, description, severity, detected_at, data_affected, subjects_affected, security_measures, risks, communication_delay_reason, mitigation_measures, status, anpd_notified_at, subjects_notified_at, notification_medium, responsible_user_id, resolved_at, resolution_summary, created_by, created_at, updated_at, company_id) SELECT id, code, title, description, severity, detected_at, data_affected, subjects_affected, security_measures, risks, communication_delay_reason, mitigation_measures, status, anpd_notified_at, subjects_notified_at, notification_medium, responsible_user_id, resolved_at, resolution_summary, created_by, created_at, updated_at, company_id FROM _bk_security_incidents;
INSERT INTO role_permissions (role_id, permission_code) SELECT role_id, permission_code FROM _bk_role_permissions;
INSERT INTO purchase_receipt_items (id, receipt_id, request_item_id, product_id, qty_milli, to_location_id, movement_id, has_discrepancy, discrepancy_note, notes, created_at, purchase_order_item_id) SELECT id, receipt_id, request_item_id, product_id, qty_milli, to_location_id, movement_id, has_discrepancy, discrepancy_note, notes, created_at, purchase_order_item_id FROM _bk_purchase_receipt_items;
INSERT INTO purchase_quote_items (id, quote_id, request_item_id, qty_milli, unit_price_cents, notes, created_at) SELECT id, quote_id, request_item_id, qty_milli, unit_price_cents, notes, created_at FROM _bk_purchase_quote_items;
INSERT INTO purchase_awards (id, request_id, request_item_id, quote_id, supplier_id, qty_milli, unit_price_cents, awarded_by, awarded_at, notes, created_at, company_id) SELECT id, request_id, request_item_id, quote_id, supplier_id, qty_milli, unit_price_cents, awarded_by, awarded_at, notes, created_at, company_id FROM _bk_purchase_awards;
INSERT INTO notifications (id, user_id, type, title, body, link, entity_type, entity_id, read_at, created_at) SELECT id, user_id, type, title, body, link, entity_type, entity_id, read_at, created_at FROM _bk_notifications;
INSERT INTO inventory_counts (id, inventory_item_id, counted_qty_milli, system_qty_milli, justification, notes, counted_by, counted_at, is_correction, superseded_by) SELECT id, inventory_item_id, counted_qty_milli, system_qty_milli, justification, notes, counted_by, counted_at, is_correction, superseded_by FROM _bk_inventory_counts;
INSERT INTO integration_outbox (id, event_type, aggregate_type, aggregate_id, idempotency_key, payload_json, status, attempts, next_attempt_at, last_error, created_at, processed_at, company_id) SELECT id, event_type, aggregate_type, aggregate_id, idempotency_key, payload_json, status, attempts, next_attempt_at, last_error, created_at, processed_at, company_id FROM _bk_integration_outbox;
INSERT INTO email_outbox (id, to_email, subject, body, kind, related_id, status, error, created_at, sent_at, company_id) SELECT id, to_email, subject, body, kind, related_id, status, error, created_at, sent_at, company_id FROM _bk_email_outbox;
INSERT INTO department_managers (department_id, user_id, created_at) SELECT department_id, user_id, created_at FROM _bk_department_managers;
INSERT INTO data_subject_requests (id, code, data_subject_id, request_type, status, requested_at, due_date, responded_at, response_summary, response_details, responsible_user_id, created_by, created_at, updated_at, company_id) SELECT id, code, data_subject_id, request_type, status, requested_at, due_date, responded_at, response_summary, response_details, responsible_user_id, created_by, created_at, updated_at, company_id FROM _bk_data_subject_requests;
INSERT INTO data_protection_officers (id, code, name, email, phone, department, active_from, active_until, is_active, created_by, created_at, updated_at, deactivated_at, deactivated_by, deactivation_reason, company_id) SELECT id, code, name, email, phone, department, active_from, active_until, is_active, created_by, created_at, updated_at, deactivated_at, deactivated_by, deactivation_reason, company_id FROM _bk_data_protection_officers;
INSERT INTO consumption_items (id, consumption_id, product_id, qty_milli, location_id, movement_id, notes) SELECT id, consumption_id, product_id, qty_milli, location_id, movement_id, notes FROM _bk_consumption_items;
INSERT INTO consents (id, code, data_subject_id, operation_id, legal_base_id, medium, consented_at, consented_by, text_version, highlighted_clause, ip_address, user_agent, status, revoked_at, revoked_by, revocation_reason, created_at, updated_at, company_id) SELECT id, code, data_subject_id, operation_id, legal_base_id, medium, consented_at, consented_by, text_version, highlighted_clause, ip_address, user_agent, status, revoked_at, revoked_by, revocation_reason, created_at, updated_at, company_id FROM _bk_consents;
INSERT INTO audit_log (id, actor_id, actor_name, module, action, entity_type, entity_id, before_json, after_json, result, reason, ip, user_agent, created_at, company_id) SELECT id, actor_id, actor_name, module, action, entity_type, entity_id, before_json, after_json, result, reason, ip, user_agent, created_at, company_id FROM _bk_audit_log;
INSERT INTO attachments (id, entity_type, entity_id, filename, mime_type, size_bytes, content, storage, r2_key, uploaded_by, author_name, created_at, display_name, archived_at, archived_by, deleted_at, deleted_by, request_key, company_id) SELECT id, entity_type, entity_id, filename, mime_type, size_bytes, content, storage, r2_key, uploaded_by, author_name, created_at, display_name, archived_at, archived_by, deleted_at, deleted_by, request_key, company_id FROM _bk_attachments;
INSERT INTO asset_movements (id, asset_id, type, from_location_id, to_location_id, from_user_id, to_user_id, from_status, to_status, from_condition, to_condition, reason, reference_type, reference_id, movement_date, created_by, created_at) SELECT id, asset_id, type, from_location_id, to_location_id, from_user_id, to_user_id, from_status, to_status, from_condition, to_condition, reason, reference_type, reference_id, movement_date, created_by, created_at FROM _bk_asset_movements;

-- -----------------------------------------------------------------------------
-- 5) Remove copias internas
-- -----------------------------------------------------------------------------
DROP TABLE _bk_asset_movements;
DROP TABLE _bk_attachments;
DROP TABLE _bk_audit_log;
DROP TABLE _bk_consents;
DROP TABLE _bk_consumption_items;
DROP TABLE _bk_data_protection_officers;
DROP TABLE _bk_data_subject_requests;
DROP TABLE _bk_department_managers;
DROP TABLE _bk_email_outbox;
DROP TABLE _bk_integration_outbox;
DROP TABLE _bk_inventory_counts;
DROP TABLE _bk_notifications;
DROP TABLE _bk_purchase_awards;
DROP TABLE _bk_purchase_quote_items;
DROP TABLE _bk_purchase_receipt_items;
DROP TABLE _bk_role_permissions;
DROP TABLE _bk_security_incidents;
DROP TABLE _bk_security_measures;
DROP TABLE _bk_sessions;
DROP TABLE _bk_settings;
DROP TABLE _bk_stock;
DROP TABLE _bk_support_articles;
DROP TABLE _bk_support_messages;
DROP TABLE _bk_ticket_comments;
DROP TABLE _bk_ticket_intake_events;
DROP TABLE _bk_user_location_scopes;
DROP TABLE _bk_work_order_checklist_items;
DROP TABLE _bk_work_order_events;
DROP TABLE _bk_assets;
DROP TABLE _bk_data_processing_operations;
DROP TABLE _bk_consumption_records;
DROP TABLE _bk_data_subjects;
DROP TABLE _bk_inventory_items;
DROP TABLE _bk_purchase_quotes;
DROP TABLE _bk_purchase_order_items;
DROP TABLE _bk_purchase_receipts;
DROP TABLE _bk_support_requests;
DROP TABLE _bk_work_orders;
DROP TABLE _bk_asset_categories;
DROP TABLE _bk_legal_bases;
DROP TABLE _bk_movements;
DROP TABLE _bk_inventories;
DROP TABLE _bk_purchase_request_items;
DROP TABLE _bk_purchase_orders;
DROP TABLE _bk_tickets;
DROP TABLE _bk_products;
DROP TABLE _bk_purchase_requests;
DROP TABLE _bk_ticket_categories;
DROP TABLE _bk_suppliers;
DROP TABLE _bk_uoms;
DROP TABLE _bk_product_categories;
DROP TABLE _bk_users;
DROP TABLE _bk_payment_methods;
DROP TABLE _bk_cost_centers;
DROP TABLE _bk_locations;
DROP TABLE _bk_departments;
DROP TABLE _bk_roles;
DROP TABLE _bk_location_types;
DROP TABLE _bk_units;

-- -----------------------------------------------------------------------------
-- 6) Indices de todas as tabelas reconstruidas/derivadas
-- -----------------------------------------------------------------------------
CREATE INDEX idx_asset_categories_company_id      ON asset_categories(company_id);
CREATE INDEX idx_asset_categories_deleted ON asset_categories(deleted_at);
CREATE INDEX idx_asset_movements_asset   ON asset_movements(asset_id);
CREATE INDEX idx_asset_movements_date    ON asset_movements(movement_date);
CREATE INDEX idx_asset_movements_ref     ON asset_movements(reference_type, reference_id);
CREATE INDEX idx_asset_movements_type    ON asset_movements(type);
CREATE INDEX idx_assets_category    ON assets(category_id);
CREATE INDEX idx_assets_code        ON assets(code);
CREATE INDEX idx_assets_company_id                ON assets(company_id);
CREATE INDEX idx_assets_cost_center ON assets(cost_center_id);
CREATE INDEX idx_assets_custodian   ON assets(custodian_user_id);
CREATE INDEX idx_assets_department  ON assets(department_id);
CREATE INDEX idx_assets_location    ON assets(location_id);
CREATE INDEX idx_assets_retired     ON assets(retired_at);
CREATE INDEX idx_assets_status      ON assets(status);
CREATE INDEX idx_assets_tag         ON assets(tag);
CREATE INDEX idx_attachments_archived ON attachments(archived_at);
CREATE INDEX idx_attachments_company_id           ON attachments(company_id);
CREATE INDEX idx_attachments_deleted ON attachments(deleted_at);
CREATE INDEX idx_attachments_entity ON attachments(entity_type, entity_id);
CREATE UNIQUE INDEX idx_attachments_request_key
  ON attachments(company_id, entity_type, entity_id, request_key)
  WHERE request_key IS NOT NULL;
CREATE INDEX idx_audit_actor   ON audit_log(actor_id);
CREATE INDEX idx_audit_created ON audit_log(created_at);
CREATE INDEX idx_audit_entity  ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_company_id             ON audit_log(company_id);
CREATE INDEX idx_audit_module  ON audit_log(module, action);
CREATE UNIQUE INDEX idx_categories_parent_name ON product_categories(company_id, parent_id, name);
CREATE UNIQUE INDEX idx_consents_code ON consents(company_id, code);
CREATE INDEX idx_consents_company_id              ON consents(company_id);
CREATE INDEX idx_consents_created   ON consents(consented_at);
CREATE INDEX idx_consents_operation ON consents(operation_id);
CREATE INDEX idx_consents_status    ON consents(status);
CREATE INDEX idx_consents_subject   ON consents(data_subject_id);
CREATE INDEX idx_consumption_items_prd ON consumption_items(product_id);
CREATE INDEX idx_consumption_items_rec ON consumption_items(consumption_id);
CREATE INDEX idx_consumption_location ON consumption_records(location_id);
CREATE INDEX idx_consumption_period   ON consumption_records(period_start, period_end);
CREATE INDEX idx_consumption_periodicity ON consumption_records(periodicity);
CREATE INDEX idx_consumption_records_company_id   ON consumption_records(company_id);
CREATE UNIQUE INDEX idx_consumption_request_key
  ON consumption_records(company_id, request_key)
  WHERE request_key IS NOT NULL;
CREATE INDEX idx_cost_centers_company_id          ON cost_centers(company_id);
CREATE INDEX idx_data_processing_operations_company_id ON data_processing_operations(company_id);
CREATE INDEX idx_data_protection_officers_company_id   ON data_protection_officers(company_id);
CREATE INDEX idx_data_subject_requests_company_id ON data_subject_requests(company_id);
CREATE INDEX idx_data_subjects_active ON data_subjects(is_active);
CREATE INDEX idx_data_subjects_code   ON data_subjects(code);
CREATE INDEX idx_data_subjects_company_id         ON data_subjects(company_id);
CREATE UNIQUE INDEX idx_data_subjects_email ON data_subjects(company_id, email);
CREATE INDEX idx_department_managers_user ON department_managers(user_id);
CREATE INDEX idx_departments_company_id           ON departments(company_id);
CREATE INDEX idx_departments_purchasing ON departments(is_purchasing, is_active);
CREATE INDEX idx_dpo_active ON data_protection_officers(is_active);
CREATE UNIQUE INDEX idx_dpo_code ON data_protection_officers(company_id, code);
CREATE UNIQUE INDEX idx_dpo_email ON data_protection_officers(company_id, email);
CREATE INDEX idx_dpo_operations_active     ON data_processing_operations(is_active);
CREATE UNIQUE INDEX idx_dpo_operations_code ON data_processing_operations(company_id, code);
CREATE INDEX idx_dpo_operations_created    ON data_processing_operations(created_at);
CREATE INDEX idx_dpo_operations_legal_base ON data_processing_operations(legal_base_id);
CREATE UNIQUE INDEX idx_dsr_code ON data_subject_requests(company_id, code);
CREATE INDEX idx_dsr_due_date  ON data_subject_requests(due_date);
CREATE INDEX idx_dsr_status    ON data_subject_requests(status);
CREATE INDEX idx_dsr_subject   ON data_subject_requests(data_subject_id);
CREATE INDEX idx_dsr_type      ON data_subject_requests(request_type);
CREATE INDEX idx_email_outbox_company_id          ON email_outbox(company_id);
CREATE INDEX idx_email_outbox_status ON email_outbox(status, created_at);
CREATE INDEX idx_inc_code      ON security_incidents(code);
CREATE UNIQUE INDEX idx_inc_code_unique ON security_incidents(company_id, code);
CREATE INDEX idx_inc_detected  ON security_incidents(detected_at);
CREATE INDEX idx_inc_severity  ON security_incidents(severity);
CREATE INDEX idx_inc_status    ON security_incidents(status);
CREATE INDEX idx_intake_events_ip_created ON ticket_intake_events(ip, created_at);
CREATE INDEX idx_integration_outbox_company_id    ON integration_outbox(company_id);
CREATE INDEX idx_inventories_company_id           ON inventories(company_id);
CREATE INDEX idx_inventories_location ON inventories(location_id);
CREATE INDEX idx_inventories_status   ON inventories(status);
CREATE INDEX idx_inventory_counts_item ON inventory_counts(inventory_item_id);
CREATE INDEX idx_inventory_items_status ON inventory_items(inventory_id, status);
CREATE INDEX idx_legal_bases_active ON legal_bases(is_active);
CREATE UNIQUE INDEX idx_legal_bases_code ON legal_bases(company_id, code);
CREATE INDEX idx_legal_bases_company_id           ON legal_bases(company_id);
CREATE INDEX idx_location_types_company_id        ON location_types(company_id);
CREATE INDEX idx_locations_company_id             ON locations(company_id);
CREATE INDEX idx_locations_deleted ON locations(deleted_at);
CREATE INDEX idx_locations_parent ON locations(parent_id);
CREATE INDEX idx_locations_type   ON locations(type_id);
CREATE INDEX idx_locations_unit   ON locations(unit_id);
CREATE UNIQUE INDEX idx_locations_unit_name ON locations(unit_id, parent_id, name);
CREATE INDEX idx_movements_company_id             ON movements(company_id);
CREATE INDEX idx_movements_created   ON movements(created_at);
CREATE INDEX idx_movements_from      ON movements(from_location_id);
CREATE INDEX idx_movements_product   ON movements(product_id);
CREATE INDEX idx_movements_ref       ON movements(ref_type, ref_id);
CREATE INDEX idx_movements_to        ON movements(to_location_id);
CREATE INDEX idx_movements_user      ON movements(user_id);
CREATE INDEX idx_notifications_user ON notifications(user_id, read_at);
CREATE INDEX idx_outbox_aggregate      ON integration_outbox(aggregate_type, aggregate_id);
CREATE INDEX idx_outbox_status_created ON integration_outbox(status, created_at);
CREATE INDEX idx_payment_methods_company_id       ON payment_methods(company_id);
CREATE INDEX idx_pr_cost_center    ON purchase_requests(cost_center_id);
CREATE INDEX idx_pr_department    ON purchase_requests(department_id);
CREATE INDEX idx_pr_external_ref   ON purchase_requests(external_ref);
CREATE INDEX idx_pr_flow_revision ON purchase_requests(flow_revision, approval_stage);
CREATE INDEX idx_pr_payment       ON purchase_requests(payment_method_id);
CREATE INDEX idx_pr_requester ON purchase_requests(requester_id);
CREATE INDEX idx_pr_status    ON purchase_requests(status);
CREATE INDEX idx_pr_triage
  ON purchase_requests(flow_revision, approval_stage, triage_completed_at);
CREATE INDEX idx_pr_workflow_stage ON purchase_requests(workflow_version, approval_stage);
CREATE INDEX idx_pri_request ON purchase_request_items(request_id);
CREATE INDEX idx_pri_status  ON purchase_request_items(status);
CREATE INDEX idx_product_categories_company_id    ON product_categories(company_id);
CREATE INDEX idx_products_active   ON products(is_active);
CREATE INDEX idx_products_catalog_status ON products(catalog_status);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_company_id              ON products(company_id);
CREATE INDEX idx_products_deleted ON products(deleted_at);
CREATE INDEX idx_purchase_awards_company_id       ON purchase_awards(company_id);
CREATE INDEX idx_purchase_awards_quote    ON purchase_awards(quote_id);
CREATE INDEX idx_purchase_awards_request  ON purchase_awards(request_id);
CREATE INDEX idx_purchase_awards_supplier ON purchase_awards(supplier_id);
CREATE INDEX idx_purchase_order_items_item  ON purchase_order_items(request_item_id);
CREATE INDEX idx_purchase_order_items_order ON purchase_order_items(order_id);
CREATE INDEX idx_purchase_orders_company_id       ON purchase_orders(company_id);
CREATE INDEX idx_purchase_orders_request  ON purchase_orders(request_id);
CREATE INDEX idx_purchase_orders_supplier ON purchase_orders(supplier_id);
CREATE INDEX idx_purchase_orders_sync     ON purchase_orders(sync_status);
CREATE INDEX idx_purchase_quote_items_item  ON purchase_quote_items(request_item_id);
CREATE INDEX idx_purchase_quote_items_quote ON purchase_quote_items(quote_id);
CREATE INDEX idx_purchase_quotes_company_id       ON purchase_quotes(company_id);
CREATE INDEX idx_purchase_quotes_request  ON purchase_quotes(request_id);
CREATE INDEX idx_purchase_quotes_supplier ON purchase_quotes(supplier_id);
CREATE INDEX idx_purchase_receipts_company_id     ON purchase_receipts(company_id);
CREATE INDEX idx_purchase_requests_company_id     ON purchase_requests(company_id);
CREATE INDEX idx_purchase_requests_returned ON purchase_requests(returned_at);
CREATE INDEX idx_receipt_items_order_item ON purchase_receipt_items(purchase_order_item_id);
CREATE INDEX idx_receipt_items_pri     ON purchase_receipt_items(request_item_id);
CREATE INDEX idx_receipt_items_receipt ON purchase_receipt_items(receipt_id);
CREATE INDEX idx_receipts_order ON purchase_receipts(purchase_order_id);
CREATE INDEX idx_receipts_request ON purchase_receipts(request_id);
CREATE INDEX idx_roles_company_id                 ON roles(company_id);
CREATE INDEX idx_sec_active     ON security_measures(is_active);
CREATE INDEX idx_sec_category   ON security_measures(category);
CREATE INDEX idx_sec_code       ON security_measures(code);
CREATE UNIQUE INDEX idx_sec_code_unique ON security_measures(company_id, code);
CREATE INDEX idx_sec_status     ON security_measures(implementation_status);
CREATE INDEX idx_sec_type       ON security_measures(type);
CREATE INDEX idx_security_incidents_company_id    ON security_incidents(company_id);
CREATE INDEX idx_security_measures_company_id     ON security_measures(company_id);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_stock_company_id                 ON stock(company_id);
CREATE INDEX idx_stock_location ON stock(location_id);
CREATE INDEX idx_suppliers_company_id             ON suppliers(company_id);
CREATE INDEX idx_support_articles_company_id      ON support_articles(company_id);
CREATE INDEX idx_support_articles_pub ON support_articles(published, pinned, updated_at);
CREATE INDEX idx_support_messages_request ON support_messages(request_id, created_at);
CREATE INDEX idx_support_requests_company_id      ON support_requests(company_id);
CREATE INDEX idx_support_requests_email ON support_requests(requester_email);
CREATE INDEX idx_support_requests_status ON support_requests(status, created_at);
CREATE INDEX idx_support_requests_user ON support_requests(user_id);
CREATE INDEX idx_ticket_categories_company_id     ON ticket_categories(company_id);
CREATE INDEX idx_ticket_comments_ticket ON ticket_comments(ticket_id);
CREATE INDEX idx_ticket_intake_events_company_id  ON ticket_intake_events(company_id);
CREATE INDEX idx_tickets_company_id               ON tickets(company_id);
CREATE INDEX idx_tickets_created   ON tickets(created_at);
CREATE INDEX idx_tickets_location  ON tickets(location_id);
CREATE INDEX idx_tickets_requester ON tickets(requester_id);
CREATE UNIQUE INDEX idx_tickets_source_external
  ON tickets(company_id, source, external_ref) WHERE external_ref IS NOT NULL;
CREATE INDEX idx_tickets_status    ON tickets(status);
CREATE INDEX idx_units_company_id                 ON units(company_id);
CREATE INDEX idx_uoms_company_id                  ON uoms(company_id);
CREATE INDEX idx_users_company_id                 ON users(company_id);
CREATE INDEX idx_users_deleted ON users(deleted_at);
CREATE INDEX idx_users_department ON users(department_id);
CREATE INDEX idx_users_role ON users(role_id);
CREATE INDEX idx_wo_assignee ON work_orders(assignee_id);
CREATE INDEX idx_wo_checklist_wo ON work_order_checklist_items(work_order_id, sort_order);
CREATE INDEX idx_wo_events_wo ON work_order_events(work_order_id);
CREATE INDEX idx_wo_location ON work_orders(location_id);
CREATE INDEX idx_wo_parent ON work_orders(parent_work_order_id);
CREATE INDEX idx_wo_status   ON work_orders(status);
CREATE INDEX idx_work_orders_company_id           ON work_orders(company_id);

-- -----------------------------------------------------------------------------
-- 7) Triggers de estoque (recriados apos a reconstrucao de stock/settings)
-- -----------------------------------------------------------------------------
CREATE TRIGGER trg_stock_no_negative_insert
AFTER INSERT ON stock
WHEN NEW.qty_milli < 0
 AND COALESCE((
       SELECT value FROM settings
        WHERE company_id = NEW.company_id AND key = 'stock.allow_negative'
     ), 'false') <> 'true'
BEGIN
  SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;
CREATE TRIGGER trg_stock_no_negative_update
BEFORE UPDATE OF qty_milli ON stock
WHEN NEW.qty_milli < 0
 AND COALESCE((
       SELECT value FROM settings
        WHERE company_id = NEW.company_id AND key = 'stock.allow_negative'
     ), 'false') <> 'true'
BEGIN
  SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK');
END;

-- -----------------------------------------------------------------------------
-- 8) Empresa e papel de plataforma (super-admin sem acesso a dados de empresa)
-- -----------------------------------------------------------------------------
-- A conta de plataforma e criada fora de banda por scripts/create-platform-admin.mjs
-- (nenhuma credencial fixa em migration). Slug 'platform' fica reservado.
INSERT INTO companies (id, slug, legal_name, trade_name, cnpj, status, plan, created_at, updated_at)
VALUES ('cmp_platform', 'platform', 'Facil Plataforma', 'Facil Plataforma', NULL, 'active', 'platform',
        '2026-12-27T00:00:00.000Z', '2026-12-27T00:00:00.000Z');

INSERT INTO roles (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
VALUES ('role_platform_admin', 'cmp_platform', 'Administrador da Plataforma', 'platform_admin',
        'Gestao de empresas na plataforma; sem acesso a dados de empresa.', 1, 1,
        '2026-12-27T00:00:00.000Z', '2026-12-27T00:00:00.000Z');

INSERT INTO settings (company_id, key, value, description, updated_at) VALUES
  ('cmp_platform', 'company.name', 'Facil Plataforma', 'Nome exibido no topo da aplicação', '2026-12-27T00:00:00.000Z'),
  ('cmp_platform', 'company.timezone', 'America/Sao_Paulo', 'Fuso horário de apresentação', '2026-12-27T00:00:00.000Z'),
  ('cmp_platform', 'ui.theme', 'classico', 'Tema padrão da interface do sistema', '2026-12-27T00:00:00.000Z');
