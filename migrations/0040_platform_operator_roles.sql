-- =============================================================================
-- Facil - Migration 0040 - Papeis de operador da equipe da plataforma (Fase 1)
--
-- Aditiva e idempotente. Cria os quatro papeis fixos na empresa pseudo-tenant
-- `cmp_platform` e promove a conta de plataforma existente do titular
-- (`allanestq@gmail.com`) de `platform_admin` para `platform_owner`.
--
-- Nenhuma permissao/role_permission e necessaria: as rotas de plataforma sao
-- autorizadas por papel (`requirePlatformRole`) no servidor, nao por catalogo
-- de permissoes de tenant.
-- =============================================================================

INSERT OR IGNORE INTO roles
  (id, company_id, name, code, description, is_system, is_active, created_at, updated_at)
VALUES
  ('role_platform_owner', 'cmp_platform', 'Titular da Plataforma', 'platform_owner',
   'Titular da plataforma: tudo, incluindo eliminar empresas e gerir a equipe.', 1, 1,
   '2026-12-31T00:00:00.000Z', '2026-12-31T00:00:00.000Z'),
  ('role_platform_admin', 'cmp_platform', 'Administrador da Plataforma', 'platform_admin',
   'Gestao de empresas e seguranca na plataforma; sem acesso a dados de empresa.', 1, 1,
   '2026-12-27T00:00:00.000Z', '2026-12-27T00:00:00.000Z'),
  ('role_platform_support', 'cmp_platform', 'Suporte da Plataforma', 'platform_support',
   'Leitura de metadados da plataforma; sem mutacoes de empresa ou seguranca.', 1, 1,
   '2026-12-31T00:00:00.000Z', '2026-12-31T00:00:00.000Z'),
  ('role_platform_reader', 'cmp_platform', 'Leitor da Plataforma', 'platform_reader',
   'Somente leitura de metadados da plataforma; sem qualquer mutacao.', 1, 1,
   '2026-12-31T00:00:00.000Z', '2026-12-31T00:00:00.000Z');

-- Promove a conta de plataforma existente do titular para platform_owner.
-- Condicoes idempotentes: so altera enquanto ainda estiver como platform_admin.
UPDATE users
   SET role_id = 'role_platform_owner',
       updated_at = '2026-12-31T00:00:00.000Z'
 WHERE company_id = 'cmp_platform'
   AND is_platform_admin = 1
   AND email = 'allanestq@gmail.com'
   AND role_id = 'role_platform_admin';
