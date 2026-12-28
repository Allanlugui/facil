-- =============================================================================
-- Facil - Migration 0038 - Identidade visual por empresa (Fase F4, release 0.26.0)
--
-- Aditiva: apenas semeia chaves vazias de marca para as empresas existentes.
-- Os valores das imagens sao preenchidos pelos endpoints de upload (chave do
-- objeto no R2) e os textos/cor via PATCH /api/settings. Sem linha = padrao
-- atual (arquivos estaticos de /branding/*), portanto nada muda ate configurar.
-- =============================================================================

INSERT OR IGNORE INTO settings (company_id, key, value, description, updated_at) VALUES
  ('cmp_corpservices', 'brand.display_name', '', 'Nome exibido na identidade visual (vazio usa o nome da empresa)', '2026-12-28T00:00:00.000Z'),
  ('cmp_corpservices', 'brand.primary_color', '', 'Cor principal da marca no formato #rrggbb (vazio usa o padrao)', '2026-12-28T00:00:00.000Z'),
  ('cmp_corpservices', 'brand.logo_light', '', 'Logo para fundos claros (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_corpservices', 'brand.logo_dark', '', 'Logo para fundos escuros (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_corpservices', 'brand.favicon', '', 'Favicon / icone da aba (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_corpservices', 'brand.login_background', '', 'Imagem de fundo da tela de login (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_corpservices', 'brand.home_cover', '', 'Imagem de capa da tela inicial (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_platform', 'brand.display_name', '', 'Nome exibido na identidade visual (vazio usa o nome da empresa)', '2026-12-28T00:00:00.000Z'),
  ('cmp_platform', 'brand.primary_color', '', 'Cor principal da marca no formato #rrggbb (vazio usa o padrao)', '2026-12-28T00:00:00.000Z'),
  ('cmp_platform', 'brand.logo_light', '', 'Logo para fundos claros (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_platform', 'brand.logo_dark', '', 'Logo para fundos escuros (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_platform', 'brand.favicon', '', 'Favicon / icone da aba (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_platform', 'brand.login_background', '', 'Imagem de fundo da tela de login (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z'),
  ('cmp_platform', 'brand.home_cover', '', 'Imagem de capa da tela inicial (chave do arquivo no R2)', '2026-12-28T00:00:00.000Z');
