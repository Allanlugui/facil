-- =============================================================================
-- Facil - Migration 0036 - Isolamento multi-tenant (Fase F2)
--
-- OBJETIVO (aditivo, sem apagar dados de negocio):
--   1) `counters` com PK composta (company_id, name): cada empresa tem a propria
--      sequencia (o mesmo codigo pode existir em empresas diferentes).
--   2) Unicidade de `attachments.request_key` escopada por empresa + entidade
--      (o retry idempotente continua valendo dentro da empresa; duas empresas
--      nao colidem na mesma chave).
--   3) Triggers de estoque `trg_stock_no_negative_*` leem `stock.allow_negative`
--      da empresa da linha (`settings.company_id = NEW.company_id`).
--
-- CLASSIFICACAO: apenas as 3 mudancas acima. `company_id` continua nullable
-- (NOT NULL e responsabilidade da F3), demais UNIQUEs globais (inclusive
-- codigos legiveis e users.email) ficam como estao nesta fase.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) counters: PK (company_id, name), preservando todos os contadores
-- -----------------------------------------------------------------------------
CREATE TABLE counters_new (
  company_id  TEXT NOT NULL DEFAULT 'cmp_corpservices' REFERENCES companies(id),
  name        TEXT NOT NULL,
  value       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, name)
);

INSERT INTO counters_new (company_id, name, value)
SELECT COALESCE(company_id, 'cmp_corpservices'), name, value
  FROM counters;

DROP TABLE counters;
ALTER TABLE counters_new RENAME TO counters;

-- O indice antigo e removido junto com a tabela; recriado com o mesmo nome
-- para manter o inventario de indices por empresa (idx_%_company_id).
CREATE INDEX idx_counters_company_id ON counters(company_id);

-- -----------------------------------------------------------------------------
-- 2) attachments.request_key: unicidade por empresa + entidade
-- -----------------------------------------------------------------------------
DROP INDEX IF EXISTS idx_attachments_request_key;

CREATE UNIQUE INDEX idx_attachments_request_key
  ON attachments(company_id, entity_type, entity_id, request_key)
  WHERE request_key IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3) Triggers de estoque escopados pela empresa da linha de stock
-- -----------------------------------------------------------------------------
-- `settings` tem PK (company_id, key). Sem `company_id` na subconsulta, uma
-- empresa com allow_negative=true liberaria (ou bloquearia) o estoque das
-- demais. Se NEW.company_id for NULL, a subconsulta nao acha linha e o
-- trigger mantem o comportamento seguro (bloqueia saldo negativo).
DROP TRIGGER IF EXISTS trg_stock_no_negative_insert;
DROP TRIGGER IF EXISTS trg_stock_no_negative_update;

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
