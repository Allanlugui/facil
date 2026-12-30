-- =============================================================================
-- Facil - Migration 0039 - Reconciliação das permissões legal.* e perfil admin
-- (release 0.31.0)
--
-- Aditiva e idempotente:
--   1) Garante as duas permissões do módulo LGPD - Base legal no catálogo
--      global (`permissions`). Em produção essa migration (0024) foi aplicada
--      por script manual parcial e as linhas legal.view/legal.manage não
--      existiam; sem elas a FK de role_permissions recusava gravá-las em
--      qualquer perfil.
--   2) Concede TODAS as permissões do catálogo a todo perfil `admin` das
--      empresas clientes (o perfil Administrador passa a ter 100% e fica
--      editável pela tela de perfis). `cmp_platform` e `role_platform_admin`
--      não são tocados.
-- =============================================================================

INSERT OR IGNORE INTO permissions (code, module, action, description) VALUES
  ('legal.view',   'legal', 'view',   'Visualizar bases legais e operações de tratamento'),
  ('legal.manage', 'legal', 'manage', 'Criar, editar e desativar bases legais e operações de tratamento');

INSERT OR IGNORE INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code
  FROM roles r
 CROSS JOIN permissions p
 WHERE r.code = 'admin'
   AND r.company_id <> 'cmp_platform';
