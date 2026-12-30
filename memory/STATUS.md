# Status do Projeto: Facil

- **Release 0.31.5 PUBLICADA - menu lateral aberto com largura automática ajustada ao conteúdo real (30/12/2026):** ajuste visual pedido pelo titular ("o menu lateral aberto está muito largo") — a largura fixa 208px que estava enfileirada NÃO foi publicada (adendo do titular antes do deploy: "ele deve se ajustar de acordo com as informações do menu e a logo que estiver lá para ocupar somente o necessário"). Implementação: `src/client/app/layout.tsx` (`AppShell` → `measureExpanded`, `useLayoutEffect`/`ResizeObserver`/listener de `load` da imagem): `total = ceil(max(navNeeded, headNeeded))`; `navNeeded` = largura natural do maior `.nav-link` visível medido por clone offscreen com `.nav-label` em `nowrap`/opacidade 1 + padding horizontal do `<nav>` + 2px; `headNeeded` = paddings/gap reais do `.facil-sidebar-head` + logo na altura fixa 52px (`round(52 × naturalWidth/naturalHeight)`) + largura real do botão toggle; valores injetados no `<aside>` via `--sidebar-expanded-w` e `--sidebar-logo-w` (atualização só quando o par muda — sem loop). `src/client/styles.css`: `.facil-sidebar.expanded { width: var(--sidebar-expanded-w, 208px); }`; `.facil-sidebar.expanded .brand-swap { width: var(--sidebar-logo-w, 148px); height: 52px; }`; `.facil-drawer-in .brand-swap` mantido (196×67); fechado 56px + orelha intactos; logo aberta `object-fit: contain`/`left center`. Provas Playwright locais (D1+R2 isolados, porta 8794, `D:\backups\verificacao-menu-auto-0.31.5\`, 29 asserções verdes, 0 erro de console): Caso A (logo padrão 641×320 — itens mandam): menu **203px** em 1440×900 e 1280×800 (maior link "Ordens de serviço" 177 + 24 + 2; headNeeded 164; logo 104×52; zero truncamento; sem sobreposição com a seta); Caso B (logo do cliente larga 1200×200): menu cresce para **372px** (headNeeded 372 = 60+312; logo 312×52 inteira); Caso C (logo quadrada 200×200): menu volta a **203px** (logo 52×52; folga 0px além de `navNeeded`); fechar vai a **56px** com orelha saliente 24px e reabrir restaura a largura calculada em A e C. Screenshots lidos: `auto-menu-casoA.png`, `auto-menu-casoB-logo-larga.png`, `auto-menu-casoC-logo-compacta.png`, `auto-menu-fechado-56.png`; `medidas-auto.json`, `asserts-ui.json`. `npm run check` **42 arquivos / 282 testes verdes** (`check:api` OK); `npm run sign` 281 arquivos tree `ba35518d43310e2683df4c44f655a0a791667907e3cb8675aa49bf77e119bb35`; `npm run verify` OK; `npm run build` OK; `npx wrangler deploy` Worker `c619eb13-741b-4a90-babc-971a59eecdf6`. Produção: `/build-info.json` 0.31.5 tree `ba35518d4331...` (= assinado), `/api/health` 200 release 0.31.5, anônimo `/api/settings` 401; CSS servido `/assets/index-BCQTznpf.css` (63.518 bytes) contém `var(--sidebar-expanded-w,208px)` e `--sidebar-logo-w`, sem `width:256px` fixo no `.expanded` (`collapsed` 56px True); JS servido `/assets/index-DProv9D7.js` (393.070 bytes) contém `--sidebar-expanded-w`, `--sidebar-logo-w` e `facil-sidebar-ear`. D1 remoto somente leitura ANTES × DEPOIS idênticos: users 3, companies 2, settings_total 25, migrations_count 39 (sem migration; zero escrita). Commit `d19e991`, tag `v0.31.5` enviada (`ls-remote`). **NÃO VALIDADO:** visual no navegador do titular após Ctrl+F5.
- **Release 0.31.4 PUBLICADA - Estrutura › Tipos de local: ordenação automática em ordem alfabética pelo nome (30/12/2026):** ajuste pontual pedido pelo titular ("nessa aba os tipos de local devem ser feitos em ordem alfabética"), sem tocar em nenhum outro módulo. `src/worker/routes/structure.ts` (`GET /api/structure/location-types`): `ORDER BY is_active DESC, name` (retirou `sort_order` do critério); schema `locationTypeBody`, INSERT (`sort_order: body.sortOrder ?? 500`) e `sortOrder` no retorno (`mapLocationType`) mantidos por compatibilidade — a coluna continua no banco, só não controla mais a ordem. `src/client/pages/structure.tsx`: coluna "Ordem" removida da tabela de tipos, campo "Ordem"/estado `sortOrder` removidos do `TypeDialog` (payload de criar/editar sem `sortOrder`; ficam Nome, Código, Descrição e Status); tabela da aba Tipos e `typeOptions` do cadastro de Local passam por `sortLocationTypesPtBr`. Novo helper puro `src/client/lib/structure-order.ts` (`sortLocationTypesPtBr`): ativos primeiro e `localeCompare("pt-BR", { sensitivity: "base" })` — português com acentos/caixa ("Água" < "almoxarifado" < "Área técnica" < "Banheiro"). Nova suíte `tests/40-location-types-alphabetical.spec.ts` (2 cenários: helper pt-BR + API com `sortOrder` invertido — "Alfa de Teste 9401" 900 e "Zeta de Teste 9401" 10 — provando que o GET devolve Alfa antes de Zeta ignorando `sort_order`; cleanup `afterAll`). `npm run check` **42 arquivos / 282 testes verdes** (`check:api` OK); `npm run sign` 281 arquivos tree `c9232c3a322dbf077543739fb85c7718acf4c6321b6dad409a59c419fc9d5b0d`; `npm run verify` OK; `npm run build` OK; `npx wrangler deploy` Worker `cb236195-cf8e-4ab0-94fb-0244444ba013`. Produção: `/build-info.json` 0.31.4 tree `c9232c3a322d...` (= assinado), `/api/health` 200 release 0.31.4, anônimo `/api/structure/location-types` 401 e `/api/settings` 401; chunk servido `/assets/structure-DJLPUlJn.js` (14.754 bytes, baixado da produção) contém `pt-BR`, `sensitivity` e `/api/structure/location-types` e NÃO contém `header:"Ordem"`, `label:"Ordem"` nem `sortOrder` (True/True/True e False/False/False). D1 remoto somente leitura ANTES × DEPOIS idênticos: users 3, companies 2, settings_total 25, migrations_count 39 (sem migration; zero escrita). Commit `0dc05c8`, tag `v0.31.4` enviada (`ls-remote` = `1283675a441fa3409ccd8ddec74f5685230568d5`). **NÃO VALIDADO:** visual na aba Tipos de local no navegador do titular após Ctrl+F5.
- **Release 0.31.3 PUBLICADA - pacote de UI aprovado pelo titular: Configurações limpa, menu 56px com orelha, logo do cliente no recolhido e orientação das duas logos (30/12/2026):** publicada após revisão local completa e autorização explícita do titular (contenção cumprida até a liberação; D-94). Produção anterior era 0.31.2 (`/build-info.json` 0.31.2 tree `3735758e.`). Itens aprovados em 2 etapas (adendos): (1) `src/client/pages/settings.tsx` sem `<PageHeader title="Configurações" description="Regras do sistema...">` externo (raiz só devolve o corpo) e sem `SettingsSectionNav` (componente removido); cada seção com `<PageHeader title backTo="/configuracoes" backLabel="Voltar">` sem `description`; visão geral (`SettingsOverview.tsx`) em 3 grupos/15 cartões sem o selo "abre tela"; textos de `settings-groups.ts` sem "nome exibido"; (2) `company.name` fora da topbar, do rodapé lateral, do catálogo editável (`SETTINGS_CATALOG` em `src/worker/routes/settings.ts`; `GET /api/settings` projeta 26 chaves) e do Passo 1 do wizard (`StepCompany.tsx` sem campo "Nome exibido" e sem `company.name` no PATCH) — valor preservado no banco e lido internamente (loadAppSettings/branding/documentos/provisionamento); (3) menu lateral recolhido de 56px com orelha externa `.facil-sidebar-ear` (26×46, saliente 24px, seta →, `aria-label="Expandir menu lateral"`) e botão no cabeçalho aberto com seta ← (`ChevronIcon rotate-180`), ícones centralizados (~28px do left), rodapé só com a versão; (4) logo reduzida do cliente no recolhido: `src/client/lib/logo-resolver.ts` (`resolveEffectiveLogo(branding, dark, compact)`) — empresa com QUALQUER logo personalizada usa a própria marca nos dois temas (claro e Noturno) em aberto e recolhido, nunca caindo no símbolo do produto; padrão do produto só sem personalização; `Logo`/`LogoMark` usam o resolver e `LogoMark` aplica `object-fit: contain` no slot 36×32; (5) Identidade Visual (`settings-branding.tsx`) com banner "Cadastre os dois tipos de logo: tema claro e tema escuro.", hints reforçados, aviso âmbar do slot faltante e status real "Personalizado/Usando padrão" (agora via `branding` resolvido, corrigindo também o botão "Remover"); campo `brand.display_name` ("Nome de exibição") mantido por decisão do titular. Testes: nova suíte `39-logo-resolver.spec.ts` (4 cenários: nenhum/só claro/só escuro/os dois); `08`/`29`/`30`/`37` ajustados a 26 chaves, isolamento provado com `company.timezone`/`company.trade_name` e `company.name` interno intacto. Primeira rodada do `npm run check` teve 1 falha intermitente em `tests/23-documents.spec.ts:205` (PDF, arquivo não tocado); suíte isolada passou e a rodada completa seguinte fechou **41 arquivos / 280 testes verdes** (`check:api` 78 caminhos × 200 rotas). **Publicação (30/12/2026):** `npm run sign` 279 arquivos tree `87a1269927291f81e726e47445df357575c8e0202a3fd6430476c0ad1a17f0a7`; `npm run verify` manifesto intacto (279); `npm run build` ok; `npx wrangler deploy` Worker `7fa12ec9-d1c1-4705-bc23-f3e34513e0cb`. Produção: `/build-info.json` 0.31.3 tree `87a126992729...` (após ~10s de propagação), `/api/health` 200 release 0.31.3 `signedAt 2026-12-30T15:10:06-03:00`, anônimo `/api/settings` 401 e `/api/tickets` 401. Prova de código novo nos arquivos públicos baixados de produção: CSS `/assets/index-w2tPhBxT.css` contém `.facil-sidebar-ear` (True), regra `.facil-sidebar.collapsed{width:56px}` (True), sem `width:88px` no collapsed (True) e sem a regra antiga `.facil-sidebar.collapsed .facil-sidebar-toggle{...rotate(180deg)...}` (True); JS `/assets/settings-uA2RBZiQ.js` contém "Cadastre os dois tipos de logo" (True), "Logo (tema claro)" (True) e "Falta cadastrar a Logo" (True); JS `/assets/index-BvAjrPCB.js` contém "facil-sidebar-ear" (True). D1 remoto somente leitura ANTES × DEPOIS idênticos (diff 0): users 3, companies 2, settings_total 25, corp_settings 15, corp_setup_flag 1, roles_total 5, migrations_count 39 — banco intocado, sem migration/R2. Provas locais: `D:\backups\verificacao-ui-layout-0.31.3\` (Playwright em D1+R2 isolados, 101 asserções verdes, 0 erro de console; `01-visao-geral.png`, `02-tela-suporte-limpa.png`, `03-tela-geral-sem-nome-exibido.png`, `04-menu-fechado-56-orelha.png`, `05-menu-fechado-logo-cliente.png`, `06-menu-recolhido-tema-escuro-logo-cliente.png`, `07-identidade-visual-aviso-dois-tipos.png`, `08-menu-aberto-tema-escuro-logo-dark.png`, `medicoes-menu.json`, `provas-logo-cliente.json`, `asserts-ui.json`, `d1-antes.json`, `d1-depois.json`, `prod/`; PNGs principais abertos e conferidos com `read`). Commit `8fa244d`, tag `v0.31.3` enviada (`git ls-remote` = `d20af2974c217c67d996f3880ce3f3d68d951295`). **NÃO VALIDADO:** clique real do titular no navegador após Ctrl+F5 (Configurações limpa sem chips/cabeçalho, menu 56px + orelha, logos clara/escura em tema claro e Noturno).
- **Release 0.31.2 PUBLICADA - Configurações completa restaurada/reorganizada e GET de settings projetando o catálogo (30/12/2026):** publicada após verificação local completa e autorização explícita do titular (contenção cumprida até a liberação; D-93). Produção anterior era 0.31.1 (`/build-info.json` 0.31.1 tree `8f7a48ae…`). Correção de escopo (D-93): `src/client/pages/settings.tsx` restaurado da versão pré-0.31.0 (`5d52041`, base conferida byte a byte com hash de blob `be280c0f…`) preservando todos os componentes internos (`AppearanceSection`/`ThemePicker`, `TicketCategoriesTab`/`TicketCategoryDialog`, `SettingsSectionEditor`, `BrandingSection` em Geral) e reorganizado só na moldura em `components/settings/` (`settings-groups.ts`, `SettingsOverview`, `SettingsSectionNav`): visão geral em 3 grupos (Dados e aparência da empresa: Geral, Aparência; Parâmetros operacionais: Estoque, Consumo e inventário, Compras, Suporte e e-mail, Anexos, Categorias de chamados; Módulos, cadastros e relatórios: Catálogo, Estrutura, Usuários, Controle do sistema, Relatórios, Auditoria, Central de Documentos — selo "abre tela") e nav chips agrupada Empresa/Parâmetros em toda seção (8 seções a 1 clique, flex-wrap). `GET /api/settings` (`src/worker/routes/settings.ts`) agora projeta o `SETTINGS_CATALOG` completo (27 chaves) com `CATALOG_DEFAULT_VALUE` (defaults reais de runtime verificados: `ui.theme=classico` auth.ts:324, `company.timezone=America/Sao_Paulo` auth.ts:323, `stock.allow_negative=false` stock.ts:31+trigger 0036, `stock.low_stock_scope=per_location` reports.ts:105, `consumption.periodicity=weekly` consumption.ts:268, `inventory.periodicity=monthly` inventory.ts:51, `purchases.require_approval=true` purchases.ts:56, `mail.enabled=false` mailer.ts:98, `mail.provider=none` mailer.ts:99, `attachments.max_bytes=20971520` attachments.ts:193/support.ts:202/216, `captcha.enabled=false` captcha.ts:21; demais `""`), sem gravar nada (itens ausentes com `hasValue=false`, `updatedAt=""`); `PATCH` insere a linha quando ausente; `includeHidden` preservado. Dados de produção intocados (sem migration; sem restaurar `mail.*`, `ui.theme`, `attachments.max_bytes`, perfis/estrutura). Testes novos: `tests/37-settings-clean-state.spec.ts` (GET projeta catálogo sem gravar — contagem antes=depois; PATCH em lote das 27 chaves cria linhas; isolamento A×B; empresa mínima com settings limpos/estrutura zerada: login, me, dashboard/alerts, tickets/workorders/purchases/catalog/stock, 1 perfil admin 71 permissões, chamado e suporte público sem quebrar com e-mail desligado) e `tests/38-settings-groups.spec.ts` (8 seções e 7 atalhos originais sem faltar/duplicar, kinds e rótulos); `08`/`29` ajustados à projeção de 27 chaves. `npm run check` **40 arquivos / 275 testes verdes** (check:api 78×200); `npx vite build` ok (arquivos assinados intactos). Prova visual Playwright local em D1 isolado (`D:\backups\verificacao-pre-deploy-0.31.2\persist`, port 8791, encerrado): wizard 3 passos concluído, visão geral com 15 cartões/3 grupos, 8 seções com controles > 0 (geral 21, suporte 11, aparência 5, estoque 3, consumo 3, compras 2, anexos 2, categorias 1), nav com 8 chips, sem overflow/`undefined`/`Invalid Date`, módulos `/estrutura /controle /catalogo /usuarios` sem erro de rota; evidências em `D:\backups\verificacao-pre-deploy-0.31.2\` (`visao-geral-organizada.png`, `secao-*.png`, `cartoes-config.txt`, `campos-por-secao.json`, `wizard-passo*.png`; PNGs abertos e conferidos). Varredura de reflexos dos dados limpos: chamados/OS funcionam sem local/categoria (campos opcionais, selects "Sem categoria"/"Sem local específico"; converter em OS testado), e-mail desligado retorna `skipped: true` em `deliverOutbox` (não quebra chamado/suporte); produto exige UOM (`catalog.ts:68`), patrimônio exige categoria+local (`assets.ts:68/73`), inventário exige local (`inventory.ts:76`), compras exige itens (produto opcional, `purchases.ts:67`); novo usuário só tem perfil admin até o admin criar outros. **Publicação (30/12/2026):** `npm run check` **40 arquivos / 276 testes verdes** (check:api 78×200); `npm run sign` 278 arquivos tree `3735758eb87a66f0fcef4065e377f6fa5141fac31789c066515e1d47dd013795`; `npm run verify` manifesto intacto; `npm run build` ok; `wrangler deploy` Worker `0c551694-f1d5-4bff-ac0c-ad05b7c2fe77`. Produção: `/build-info.json` 0.31.2 tree `3735758e…`, `/api/health` 200 release 0.31.2, anônimo `/api/tickets` 401 e `/api/settings` 401; chunk servido `/assets/settings-B0ub3bbE.js` (24.041 bytes) contém "Módulos, cadastros e relatórios", "Parâmetros operacionais", "Dados e aparência da empresa", "Suporte e e-mail" e "abre tela" (UTF-8). D1 remoto somente leitura ANTES × DEPOIS do deploy idênticos (DIFF_COUNT=0): users 3, companies 2, settings_total 25, corp_settings 15, roles_total 5, units_total 3, ticket_cats_total 0, migrations_count 39 — banco intocado (os números já refletiam uso do titular pós-0.31.0/wizard; nenhum dado criado/recriado pela release). Sem migration. Commit `ff1966c`, tag `v0.31.2` enviada (`ls-remote`). Provas locais: `D:\backups\verificacao-pre-deploy-0.31.2\` (`secao-geral-preenchida-real.png` com valores reais de produção nos inputs, `visao-geral-organizada.png` com ícones originais distintos, `geral-valores-inputs.json` conferido, `campos-por-secao.json`). **NÃO VALIDADO:** clique real do titular no navegador após Ctrl+F5 e 1º login pós-release para conferir a tela completa/wizard em produção.
- **Release 0.31.1 - ajuste fino da capa do dashboard no desktop (30/12/2026):** patch só de CSS/versão, sem migration. `HomeCover` em `src/client/pages/dashboard.tsx`: container ganhou `md:aspect-[47/10] md:h-auto` e o `<picture>` ganhou `block h-full w-full`, mantendo `<img class="h-full w-full object-cover">` (não exibe a arte inteira, não altera tamanho da logo, sem `object-contain`/`object-position`). Medição Playwright com o CSS real do build (viewports/containers): 1060px → 225,53px de altura (proporção 4,7) contra 200px do clamp anterior (viewport de teste 1600px; +25,5px); 1440px → 306,38px; a logo ("Facil" + "GESTÃO DE FACILITIES", arte 2000×1125, logo em y 35,73%–64,18%) fica completa com ~4,7% de respiro acima/abaixo (faixa visível y 31,09%–68,91%). Mobile (<768px, `cover-mobile.webp`) e asset de imagem intocados; capas personalizadas herdam a proporção da janela. Regra gerada conferida no CSS local e no **servido em produção** (`/assets/index-DWuBOhQv.css`, 62.623 bytes): `@media(min-width:48rem){... .md\:aspect-\[47\/10\]{aspect-ratio:47/10} .md\:h-auto{height:auto}}` (HAS=True). Screenshot final em `D:\backups\facil-ajuste-capa-pos-0.31.1.png` (aberto e lido: logo inteira com folga acima/abaixo); script temporário do %TEMP% apagado. `npm run check` **38 arquivos / 267 testes verdes** (check:api 77×200); sign 273 arquivos tree `8f7a48ae8d213ef3cd3541ce76644f004678ce1f0a48ab8bdb7568eb4a967f7d`; deploy Worker `5d0a28a6-00ff-4684-8b1f-4b5887175040`; produção `/build-info.json` 0.31.1 tree `8f7a48ae…`, `/api/health` 200 release 0.31.1, anônimo `/api/tickets` 401. Commit `3b04b92`, tag `v0.31.1` enviada (`ls-remote`). **NÃO VALIDADO:** abertura no navegador do titular (depende de recarregar sem cache a página do painel após o deploy).
- **Release 0.31.0 — Permissões LGPD reconciliadas (migration 0039), Administrador 100% editável, Configurações enxuta, provisão mínima e assistente de primeira configuração (30/12/2026):** sem dados novos fora do autorizado; migration `0039_legal_permissions_reconcile.sql` aditiva/idempotente. **Causa raiz do bug "LGPD - Base legal":** produção tinha 69 linhas em `permissions` e ZERO `legal.*` (0024 aplicada por script manual parcial); a FK de `role_permissions` recusava gravar `legal.view`/`legal.manage` em qualquer perfil; além disso `PUT /api/users/roles/:id/permissions` devolvia 409 para `role.code === 'admin'` e `PATCH /roles/:id` bloqueava o admin. **0039** insere as duas permissões e concede TODAS as 71 a todo perfil `admin` de empresa cliente (`cmp_platform` intocada). `src/worker/routes/users.ts`: `PUT /roles/:id/permissions` libera a edição do Administrador com guarda mínima (precisa manter `users.permissions`, senão 400); `PATCH /roles/:id` permite editar nome/descrição do Admin, recusa desativar (`isActive:false` → 400) e trocar o código `admin` (400). UI `users.tsx`: toast sempre "Permissões salvas.", alerta azul no diálogo do Admin e botão Editar visível para o Admin. `src/client/pages/settings.tsx` reescrita: Configurações mostra somente cartões Geral, Identidade Visual (nova seção própria com `BrandingSection`) e Usuários; demais áreas (Aparência/Estoque/Consumo/Compras/Suporte/Anexos/Categorias/Catálogo/Estrutura/Controle/Relatórios/Auditoria/Documentos) seguem nas URLs próprias, sem cartões; código morto removido. `src/worker/provisioning.ts`: provisão mínima — `companies` + 8 chaves `company.*` + UM perfil `admin` ("Administrador do sistema") com as 71 permissões (`ALL_PERMISSION_CODES`) + 1º admin com troca obrigatória + auditoria; sem perfis extras, estrutura, categorias, UOMs, formas de pagamento ou bases legais; resposta preserva `company/created/temporaryPassword/admin/ids` (`unitId`/`warehouseId` = `null`). Assistente inicial: `AppInfo.initialSetupRequired` (aditivo; `loadAppSettings` lê `setup.completed_at`), `POST /api/settings/complete-initial-setup` (`INSERT OR IGNORE` idempotente/imutável + auditoria `initial_setup.complete`; flag fora do `SETTINGS_CATALOG`); rota `/configuracao-inicial` (`pages/initial-setup.tsx` + `components/initial-setup/StepCompany|StepStructure|StepRoles.tsx`): Passo 1 dados da companhia pelo mesmo `PATCH /api/settings` da Geral, Passo 2 unidade inicial opcional, Passo 3 perfis sugeridos opcionais (desmarcados: `solicitante`, `tecnico`, `comprador`; 409 ignorado com aviso) + concluir; `AppShell` redireciona admin (`settings.manage`) enquanto `initialSetupRequired` (após `mustChangePassword`), e a página mostra "já concluída" depois. Nova suíte `tests/36-permissions-and-initial-setup.spec.ts` (3 cenários) + ajustes `31`/`34` para o contrato mínimo; `npm run check` **38 arquivos / 267 testes verdes** (check:api 77×200). Backup lógico pré-0039 em `D:\backups\facil-saas-20261230-pre-0039\` (`d1-remoto-pre-0039.sql` 175.740 bytes, SHA-256 `3F0FB7B7C064A5206F76EB1179AEE40325A6A148C89CEF4931DBDACCF8EEC98A`, `MANIFEST.txt`, `pre-counts.json`, `company-settings-pre.json`, `users-corp-pre.json`, `cleanup-corpservices.sql`, `post-cleanup-counts.json`). Ordem: backup → migration local+check → sign 273 arquivos tree `d34564ff8fda0236e5977907c0fa88f6d54497c0be07bfab628e52a0fdbf3568` → migration remota (permissions 69→71, migrations 39, `role_admin` da CorpServices 71) → deploy Worker `e7fb4a0e-c24e-44c4-a74a-72484689f428` → limpeza dirigida da `cmp_corpservices` (pré-checagem confirmou exatamente os 2 admins esperados e zero dados operacionais; alterou 318 linhas): settings restantes 14 = 6 `brand.*` válidos (sem `brand.favicon`, `brand.primary_color=#ff7300` preservado) + 8 `company.*` com valores IDÊNTICOS ao backup (mismatch 0); `roles` CorpServices = 1 (`role_admin`, 71 permissões); `users` = 2 admins; `units/locations/location_types/ticket_categories/product_categories/asset_categories/uoms/payment_methods/departments` = 0; `legal_bases` = 10 mantidos (referência legal do módulo LGPD, decisão do primário informada ao titular); `cmp_platform` intacta (1 usuário `allanestq@gmail.com` admin de plataforma, 1 `role_platform_admin`, 10 settings). Produção: `/build-info.json` 0.31.0 tree `d34564ff…`, `/api/health` 200 release 0.31.0, anônimo `/api/tickets` 401 e `/api/platform/audit` 401, APK público 200 31.718.168 bytes (inalterado). Commit `2eeb262`, tag `v0.31.0` enviada (`ls-remote`). D-92 em `DECISOES.md`. **NÃO VALIDADO:** visual do assistente e da nova Configurações em navegador real de produção (titular fará no 1º login pós-0.31.0), tela de permissões clicada por admin real em produção, login real em produção.
- **Release 0.30.0 — `GET /api/platform/audit` escopada em `cmp_platform` e correção do cron do outbox (30/12/2026):** sem migration (migrations 38). `src/worker/routes/platform.ts`: rota nova `GET /api/platform/audit` (sob `requirePlatformAdmin`) devolve SOMENTE `audit_log` de `cmp_platform` — qualquer `companyId`/`company_id` na query → 400 "Filtro de empresa não é permitido."; allowlist `limit` 1..100 (padrão 50), `offset` int >=0, `action` (até 80, `[A-Za-z0-9._-]`), `entityId` (até 80, `[A-Za-z0-9._:@-]`); resposta `{ items, total, limit, offset }` ordenada `created_at DESC, id DESC` com campos reais de `audit_log` (`id, module, action, entityType, entityId, actorId, actorName, result, reason, createdAt`). Cron: `src/worker/index.ts` `scheduled` filtrava `event.cron === "outbox-consumer"`, mas no Workers `event.cron` é a expressão do gatilho (`*/5 * * * *` em `wrangler.jsonc`) — o cron nunca processava o outbox; agora qualquer disparo `scheduled` chama `runOutboxConsumer` (continua pulando sem `TICKET_INTAKE_KEY`/`SERVICENOW_INSTANCE_URL`). No mesmo fluxo, `src/worker/outbox-consumer.ts` tinha três `UPDATE` terminando em `.bind()` sem `.run()` (`sent`, `failed`, `pending`/backoff) e não persistia o status — corrigido com `.run()`. Nova suíte `tests/35-platform-audit-and-cron.spec.ts` (4 cenários: 401/403/companyId 400/params inválidos; listagem só de `cmp_platform` com marcador de tenant excluído, paginação, filtro action/entityId e total conferido no banco; handler `scheduled` real do Worker chamado com `event.cron = "*/5 * * * *"` consumindo linha real de `integration_outbox` até `status='sent'` com fetch stubado; sem chaves não chama a rede). `npm run check` **37 arquivos / 264 testes verdes** (check:api 77×199); `npm run sign` 267 arquivos tree `0636f94cc7860713c4908d53109806af8f878ddb854f0f00d5b5b0b780d8fbb4`; deploy Worker `58c839c0-8d57-49cf-844c-4e4ff317c16e`; produção `/build-info.json` 0.30.0 tree `0636f94c…`, `/api/health` 200 release 0.30.0, anônimo `/api/platform/audit` 401 e `/api/platform/companies` 401; D1 remoto somente leitura: companies 2, users 3, platform_admins 1, migrations 38 (nada alterado). Commit `6355c97`, tag `v0.30.0` enviada (`git ls-remote`). **NÃO VALIDADO:** autenticação real na rota de auditoria em produção (só testes locais; conta de plataforma sem senha definitiva neste contexto), disparo real do cron na nuvem (testado o handler `scheduled`).
- **Painel Plataforma v1 PUBLICADO — projeto separado `D:\DEV\Opencode\FacilPainel` (30/12/2026):** sistema web desktop próprio, Worker `facil-painel` (sem relação com `D:\f`), endereço `https://facil-painel.cf-pilot-disposable.workers.dev`, KV próprio `PANEL_KV` id `33d693d3244a4907aa62d0910b7579e4`; site do Facil sem referência ao painel (`/` do Facil não contém `facil-painel` nem `painel`). Stack TypeScript + Hono 4 + React 19 + Vite 7 + Tailwind v4; BFF no Worker do painel (token Bearer da plataforma guardado só no KV do servidor — nunca no navegador), 2FA: senha da conta de plataforma (`POST /api/auth/login` mobile:true) → OTP de 6 dígitos por Gmail SMTP para allowlist `allanestq@gmail.com` (hash SHA-256 com pepper no KV, TTL 10 min, 5 tentativas, uso único, cooldown 60s, teto 3 envios/15 min, rate limit 20/15 min por IP), troca de senha obrigatória no painel quando `mustChangePassword: true` (relogin com a nova senha e depois OTP), sessão em cookie `facil_panel_session` `HttpOnly; Secure; SameSite=Strict` 2h; deny-by-default em `/api/panel/*` (exceções explícitas: health, session e login-start/change-password/verify-otp/resend-otp); CSRF (`X-Requested-With` + Origin same-origin) em POST/PATCH/DELETE; headers CSP restritiva/HSTS/nosniff/DENY/no-referrer/`X-Robots-Tag: noindex`; `cmp_platform` separada dos clientes no servidor e na UI; telas Visão Geral, Empresas clientes (cadastrar com senha temporária exibida 1x, suspender/reativar com confirmação, exportar ZIP streaming, eliminar com prévia/confirmação/409 + recarga), Auditoria da plataforma (filtro + paginação). `npm install` sem vulnerabilidades; `npm run check` = typecheck + lint + **10 testes verdes** (deny-by-default em todas as rotas; login passo 1; fluxo OTP completo com 5 erros/uso único/logout; expiração e rate limit; troca de senha obrigatória; CSRF; DELETE guards + 409; SMTP ausente 503 `PANEL_MAIL_NOT_CONFIGURED`; overview/companies separando `cmp_platform`); build Vite ok; `wrangler deploy` Worker `b4c8b82a-8243-492b-abc5-b7337a301584`. `PANEL_OTP_PEPPER` configurado via `wrangler secret put` (valor nunca impresso); `PANEL_SMTP_USER` = `lima.atecnica@gmail.com` (lido de `settings.mail.from` do Facil, só chave não secreta) em `vars`; **`PANEL_SMTP_PASS` NÃO configurado (pendente do titular)** → login real responde `503 PANEL_MAIL_NOT_CONFIGURED` até configurar. Produção do painel conferida (sem autenticar): `/api/panel/health` 200 `{status:"ok",panelVersion:"1.0.0"}`, `/` e `/empresas` 200 HTML `<title>Painel Plataforma — Facil</title>` com CSP/HSTS/nosniff/X-Frame-Options/DENY/X-Robots-Tag noindex/`Cache-Control: no-store`; anônimo 401 em overview, companies GET/POST, audit, deletion-preview, export, DELETE e logout. Git local do painel (sem remote): commit `63923c9` (`63923c9e764a1bafd0a3ddedde9de64813abc6ce`), árvore limpa, `.dev.vars` inexistente. D-91 em `DECISOES.md`. **NÃO VALIDADO:** envio real de e-mail OTP pelo painel e login real completo em produção (dependem de `PANEL_SMTP_PASS` e da troca da senha temporária da conta de plataforma pelo titular).
- **Release 0.29.1 — 3 pendências técnicas fechadas antes do Painel Plataforma (30/12/2026):** patch sem migration e sem mudança de runtime (migrations 38; suíte segue **36 arquivos / 260 testes verdes**, check:api 77×198). (1) `scripts/create-platform-admin.mjs`: trocava `npx`/`npx.cmd` (Node moderno recusa `.cmd` sem `shell: true` → EINVAL no Windows, D-87) por execução direta do entrypoint JS do Wrangler instalado — `resolveWranglerEntry()` com `createRequire` → `wrangler/package.json` → `bin.wrangler` (`bin/wrangler.js`), chamado via `execFileSync(process.execPath, [WRANGLER_ENTRY, ...args])`, sem `npx`/`shell`; guardas preservadas (senha mín. 15, `cmp_platform`/`role_platform_admin`, e-mail único) e formato PBKDF2-HMAC-SHA256 100.000 iterações + salt 16 bytes conferido igual a `src/worker/util.ts` (`DEFAULT_PBKDF2_ITERATIONS = 100_000`; sem divergência). **Teste real local** (`node scripts/create-platform-admin.mjs --email teste-plataforma-win@example.com --name "Teste Script Win"`, sem `--remote`): exit 0, `usr_463966e4-a280-4b63-afb9-5d989dee6e2a` criado com `company_id=cmp_platform`, `role_id=role_platform_admin`, `is_platform_admin=1`, `must_change_password=1`, `password_iterations=100000`; conferido por query local e removido em seguida (`sessions` + `users`; total=0 depois). (2) `docs/DPA-MODELO.md` criado: minuta Controlador × Operador (**documento-modelo, NÃO é parecer jurídico**; aviso destacado, revisão de advogado obrigatória; base JURBR Lei 13.709/2018 snapshot 2026-10-21 sem vigência/redação certificadas), 12 cláusulas (instruções documentadas, limites de uso, confidencialidade, segurança alinhada ao produto real — isolamento `company_id`, PBKDF2-SHA256, sessão HttpOnly/Secure/SameSite, TLS, perfis/permissões, auditoria, backups —, incidentes, direitos/DPO, suboperadores com oposição em 15 dias, transferência internacional, ciclo `active → suspended → exportação → eliminação confirmada → rotação de backups` idêntico a `docs/RETENCAO-LGPD.md`, auditoria, responsabilidade, lei/foro) + Anexo I (tratamento por módulo: Chamados/OS; Compras/Estoque/Consumo/Inventário; Patrimônio; Usuários/Acesso/Auditoria; Conformidade LGPD; Suporte) e Anexo II (Cloudflare Workers/D1/R2; Google/Gmail SMTP opcional; ServiceNow/NetSuite opcional desativado). (3) `memory/PROBLEMAS.md` P-21 corrigido: status RESOLVIDO pela release 0.7.4 (commit `8658045`) com código conferido (`wrangler.jsonc` `triggers.crons = ["*/5 * * * *"]`; `scheduled` em `src/worker/index.ts` → `runOutboxConsumer`; `src/worker/outbox-consumer.ts`; `POST /api/integrations/outbox/process` em `src/worker/routes/integrations.ts`) e ressalva operacional de que o consumo externo real depende das secrets `SERVICENOW_INSTANCE_URL`/`TICKET_INTAKE_KEY` + homologação do integrador (configuração externa, não bug); registrada observação técnica de que o `scheduled` compara `event.cron === "outbox-consumer"` (divergente do gatilho `*/5 * * * *` — alinhar quando o destino externo for ativado; runtime fora do escopo da 0.29.1). Publicação: `npm run sign` 266 arquivos tree `e4b73444090f66f1eb6e1beb510e98bbfcd72e80304e16cb6a2f1714addc5c2e`, `npm run build`, deploy Worker `63d2c04c-cc9c-44e2-bbfa-08323a6fa393`; produção `/build-info.json` 0.29.1 tree `e4b73444…` (= assinado; rechecagem após propagação), `/api/health` 200 release 0.29.1, anônimo `/api/tickets` 401, D1 remoto inalterado (companies 2, users 3, migrations 38), APK público 200 `Content-Length` 31718168 (0.4.20 intacto). Commit `5fbd377`, tag `v0.29.1` enviada (`git ls-remote` confirma). D-90 em `DECISOES.md` (decisões do titular sobre o Painel Plataforma). **NÃO VALIDADO:** execução do script com `--remote` contra produção (proibido nesta tarefa; só modo local); DPA sem revisão de advogado; disparo automático do cron do outbox (guard divergente, anotado).
- **APK mobile 0.4.20 (versionCode 29) publicado — fundo de login vertical + lembrar e-mail + biometria (30/12/2026):** o dev mobile terminou e o primário auditou (repo `D:\f`, commit `0d307e3`, working tree limpo). Novo fundo vertical composto por script em `D:\f\assets\login-bg-vertical.jpg` (1080×1920, 49.455 bytes) a partir da arte oficial `D:\identidade-facil\facil-fundo-login.png` sem nenhuma letra (inspecionado via read pelo primário); `login-bg.jpg` horizontal antigo removido; overlay navy `rgba(11,25,44,0.55)` no lugar do verde; marca F oficial + "Facil" no topo; branding do tenant preservado. Novidades: "Lembrar meu e-mail" (SecureStore `facil.login.remembered`) e biometria via `expo-local-authentication` 58.0.3 (botão "Entrar com biometria", "Ativar biometria neste aparelho", "Desativar biometria"; credencial apagada em 401; logout preserva `facil.login.*`; senha só em SecureStore `facil.login.bio`, nada em SQLite/cache/console). Arquivos: novos `src/loginCredentials.ts` e `src/loginSecureStore.ts`, `LoginScreen.tsx` refatorada, `app.json` com plugin `expo-local-authentication`. `tsc --noEmit` exit 0 e ~45 asserts ok. APK 31.718.168 bytes, SHA-256 `62DC43BE886C6B739F59F88DD87AC3748705D57574F96DECFFE10BC0D822FF71`, publicado no R2 `downloads/facil-tecnico.apk` e conferido pelo primário; permissões `USE_BIOMETRIC`/`USE_FINGERPRINT` presentes; assinatura `8E:1A…85:BD`. **NÃO VALIDADO:** biometria/teclado/layout em aparelho real.
- **Release 0.29.0 — Eliminação definitiva de empresa cliente, fecha o ciclo LGPD `active -> suspended -> exportação -> eliminação` (30/12/2026):** item 2 da fila pós-F7; sem migration (migrations 38). `src/worker/company-delete.ts` novo: `computeDeletionCounts` (43 `COMPANY_TABLES` + 16 `CHILD_TABLES` + `sessions`, um batch de `COUNT(*)`), `collectCompanyR2Keys` (prefixo `t/{id}/` + `r2_key` de anexos R2 da empresa, sem duplicar, somente leitura), `previewCompanyDeletion`, `deleteCompanyRows` (um batch atômico D1: 16 filhas -> `sessions` -> 43 tabelas do tenant em ordem segura de FKs -> `companies`), `deleteR2Keys` (lotes de 1000, fallback por chave, nunca lança). `src/worker/company-export.ts` passa a exportar `COMPANY_TABLES`, `CHILD_TABLES` e `listAllR2Keys` (exportação e eliminação usam as MESMAS listas; guarda `assertDeletionPlan` valida em carga que as ordens de exclusão cobrem exatamente as listas e que cada filtro de filha tem 1 bind). `src/worker/routes/platform.ts`: `GET /api/platform/companies/:id/deletion-preview` (somente-leitura: `company`, `tableCounts`, `totalRows`, `attachmentCount`, `r2ObjectCount`, `generatedAt`; inexistente 404, `cmp_platform` 400) e `DELETE /api/platform/companies/:id` (`{ confirmSlug, expectedTotalRows, confirmPhrase: "ELIMINAR" }`; guardas em ordem: existe 404 -> não plataforma 400 -> `status = suspended` 409 -> slug/frase 400 -> total recalculado no servidor = `expectedTotalRows` 409 com `currentTotalRows`; nada apagado se qualquer guarda falhar; R2 coletado antes e apagado DEPOIS do D1; `r2Failed` não desfaz o commit; auditoria `company.delete` em `cmp_platform` com before slug/nome/totalRows/tableCounts e after deleted/r2Deleted/r2Failed; resposta `{ deleted, company, deletedRows, r2Deleted, r2Failed }`). Ordem de FKs validada em teste com dados reais (chamado, OS, comentário, anexo D1, anexo R2 legado, branding R2, produto, movimento/estoque, DPO) sob `foreign_keys` do D1. Exclusão somente por ação explícita do super-admin, nunca automática. Docs: `docs/RETENCAO-LGPD.md` §3/§5.2 (implementada) e §5.1 atualizado; `CHANGELOG.md`, `README.md`, `docs/VERSIONAMENTO.md` (52ª entrega). Nova suíte `tests/34-company-deletion.spec.ts` (6 cenários); `npm run check` **36 arquivos / 260 testes verdes** (check:api 77x198; typecheck/lint/build ok). `npm run sign` (265 arquivos, tree `ff157075c6078e1376e67a9aa71f6a524dcdbeaa103ee57d976037f3145bc6a3`), `npm run build`, `wrangler deploy` Worker `327544f4-b84a-4588-9216-920975a59113`. Produção verificada: `/build-info.json` 0.29.0 tree `ff157075.` (= assinado), `/api/health` 200 release 0.29.0 (`X-Facil-Release: 0.29.0`, `X-Facil-Tree-Sha256` igual); anônimo `GET .../cmp_corpservices/deletion-preview` 401 e `DELETE .../cmp_corpservices` 401 (nenhuma chamada autenticada em produção; nada apagado em produção); D1 remoto somente leitura: companies 2, users 3, platform_admins 1, migrations 38, tickets 0, sessions 1 (sessão não criada por esta tarefa); APK público 200 `Content-Length` 31571267 (inalterado). Commit `c38ffb6` em `main`, tag `v0.29.0` enviada (`git ls-remote` confirma). **NÃO VALIDADO:** eliminação real em produção (proibida por segurança — só testes em D1 isolado), restore de backup, revisão jurídica dos prazos. D-89 em `DECISOES.md`.

- **F5 restante — cache SQLite e fila offline do app isolados por usuário, APK 0.4.19 (30/12/2026):** `D:\f\src\db.ts` passa a escopar por `user.id` da sessão (1 usuário = 1 empresa, `users.email` UNIQUE global; servidor não expõe `companyId` em `SessionUser`, então sem mudança web): `setScopeUserId`/`activeUserId`, chave efetiva de cache `${userId}:${key}` (fail-closed: sem usuário `setCache` no-op e `getCache` null), coluna `queue_ops.user_id` (ALTER idempotente via `PRAGMA table_info`), `enqueueOp` exige usuário, todas as leituras/contagens (`listDueOps`, `countPendingOps`, `countPendingForWorkOrder`, `listPendingForWorkOrder`) filtram `user_id` (antes liam toda a fila), `deleteOp`/`recordOpFailure` por `id + user_id`, fila legada (`user_id = ''`) adotada uma única vez pelo primeiro usuário logado após a migração com `list*` aguardando a adoção. Novo `src/dbScope.ts` (`scopedCacheKey`, `shouldResetQueryCache`); `src/auth.tsx` chama `setScopeUserId` de forma síncrona no render do provider (antes dos filhos) e limpa `queryClient` ao trocar de usuário/logout. `src/sync.ts` e ~29 telas intocados (assinaturas preservadas). `tsc --noEmit` exit 0 + 9 asserts na lógica pura. Commits locais em `D:\f` (`master`, sem remote, working tree limpa, sem segredos/keystore/dist): `a1820fb` (backlog 0.4.2–0.4.18) e `add30f0` (F5 escopo + 0.4.19/vc28). EAS `30ef525b-2e60-41c3-87d3-5116a3239aae` FINISHED; aapt `com.corpservices.facil` 0.4.19/28 só arm64; apksigner v2 cert `8E:1A…85:BD`; R2 `downloads/facil-tecnico.apk` atualizado: 31.571.267 bytes, SHA-256 `9C27A6E20527114237E9F45CBB7824B18DF724511C62B4C91701D1B0E8D9EA61` (local = público, conferido pelo primário). Risco documentado: fila legada vai para a primeira conta que logar após o update. **NÃO VALIDADO:** troca de conta e fila offline em aparelho real.

- **F7 — Corte definitivo em produção, conta real de plataforma e desenho do Painel Plataforma (30/12/2026):** backup final em `D:\backups\facil-f7-20261230\` (`d1-remoto-pre-f7.sql`, 129.817.195 bytes, SHA-256 `7BE7F4C2…66B86F`; 19 objetos R2 baixados em `r2/` com SHA-256; `MANIFEST.txt` com inventário e contagens pré-wipe; senha temporária da conta de plataforma só no arquivo local confidencial, nunca registrada aqui). Conta real de plataforma criada em `cmp_platform`: `allanestq@gmail.com` ("Allan Lima (Plataforma)", `usr_b601121b-7be4-400e-b93f-e57960df6cf5`, perfil `role_platform_admin`, `is_platform_admin=1`, `must_change_password=1`). Wipe do D1 remoto executado após o backup (tabelas temporárias de trabalho removidas ao fim): mantidos `companies` (2), `permissions` (69), `roles` (15), `role_permissions` (312), `settings` (39; `brand.*` zeradas nas 2 empresas, `company.*`/`mail.*` da CorpServices mantidas), 3 usuários (2 admins CorpServices `jallanluiz@gmail.com` e `admsis@corpservices.com.br` + conta de plataforma; `unit_id`/`department_id` NULL) e `d1_migrations` (38); apagados todos os dados operacionais/LGPD (43+16 tabelas do schema), `sessions`, `audit_log`, `counters`, `notifications`, `email_outbox`, `integration_outbox` e as 5 tabelas avulsas de teste em produção (`consents_full`, `consents_test`, `data_subjects_test`, `legal_bases_test`, `test_table`); `user_intake` apagado (recriado sob demanda por `INSERT OR IGNORE` em `routes/intake.ts`). Estrutura mínima da CorpServices reseminada com os dados de referência preservados: 1 unidade `MATRIZ` (`54633973-…`), 1 local `ALM-01` "Almoxarifado Central" (tipo `almoxarifado`), `legal_bases` 10, `location_types` 11, `uoms` 12, `ticket_categories` 8, `product_categories` 9, `asset_categories` 9, `payment_methods` 6; `cmp_platform` sem dados operacionais. R2: 19 objetos apagados por chave (`r2-delete-log.json`), mantido só `downloads/facil-tecnico.apk` (31.567.051 bytes). Verificação pós-wipe: `/api/health` 200 release 0.28.0; `/build-info.json` 0.28.0; anônimo `/api/tickets` 401 e `/api/platform/companies` 401; GET público do APK 200 `Content-Length` 31567051 e SHA-256 `46BC2BBF…630436`; web sem alteração de código (`git status` só `ux-shots/` pré-existentes). Sem migration, sem deploy, zero mudança de código de produto. **NÃO VALIDADO:** login real dos usuários mantidos em produção, restore do backup desta data (só o de 26/12 foi testado), revisão jurídica dos prazos. D-87 e D-88 em `DECISOES.md`.
- **Release 0.28.0 — F6 LGPD tenant-aware: suspensão/reativação, exportação por empresa e retenção documentada (30/12/2026):** sem migration e sem apagar dados. Plataforma (`src/worker/routes/platform.ts`): `PATCH /api/platform/companies/:id/status` (`active`/`suspended`; suspender revoga as sessões da empresa e audita `company.suspend`, reativar audita `company.resume`; `cmp_platform` não pode ser suspensa — 400; inexistente 404; tenant 403 auditado; anônimo 401) e `GET /api/platform/companies/:id/export` (ZIP *stored* somente-leitura, `manifest.json` + `data/<tabela>.json` das 43 tabelas com `company_id` e 16 filhas + binários em `attachments/` + demais objetos `t/{company_id}/` em `r2/`; exclui `sessions`/tabelas globais/`attachments.content`/hashes de senha de `users` e redige (`value:"", redacted:true`) chaves `secret` de `settings`; auditoria `company.export`; única exceção documentada à D-84). Login (`src/worker/routes/auth.ts`): checa status após validar a senha, responde 403 `FORBIDDEN` ("empresa suspensa") e audita `auth/login_company_suspended` (senha errada segue 401; nenhuma sessão criada); `src/worker/auth.ts` (`resolveUser`) bloqueia sessão de empresa suspensa (exceto plataforma). Exportação em `src/worker/company-export.ts` (`exportCompanyArchive`) usando `src/worker/zip.ts` (`buildZip`/`crc32` extraídos de `document-library.ts`, que só importa o helper). Favicon sai da personalização por empresa (sempre o do produto Facil): `src/shared/branding.ts`, `src/worker/branding.ts`, `src/worker/routes/branding.ts`, `src/client/lib/{brand.tsx,session.tsx}`, `src/client/pages/{login.tsx,settings-branding.tsx}`; valor antigo `brand.favicon` em `settings` é ignorado (órfão inofensivo, sem migration) e ICO não é aceito em slot algum. Docs: `docs/RETENCAO-LGPD.md` (matriz de retenção com prazos **a validar com advogado/contador**, ciclo `active → suspended → exportação → eliminação → rotação de backups`, exclusões, exceção da plataforma; snapshot JURBR 2026-10-21 sem vigência certificada, sem parecer jurídico) e `docs/RIPD-MODELO.md` (estrutura-modelo sem dados). Testes: `tests/33-company-lifecycle.spec.ts` (2 cenários: suspensão/reativação e exportação/isolamento A↔B com contagens contra o banco, anexos D1/R2, segredo redigido, sem hashes de senha, auditoria) + ajustes em `30` (limpeza LGPD da empresa B) e `32` (favicon). `npm run check` **254/254** (35 arquivos), lint/typecheck/check:api 77×196/build verdes, sign 263 arquivos tree `f54a4035…`, Worker `b2d451c2-33b9-4c38-8198-5b9b5b80064e`, `/build-info.json` 0.28.0, `/api/health` ok, anônimo `/api/tickets` 401 e `/api/platform/companies` 401; D1 remoto somente-leitura: companies 2, users 13, tickets 9, settings 39, audit_log 987, migrations 38 (sem migration nova; nada apagado). Commit `27871e9`, tag `v0.28.0`. **APK 0.4.17** (EAS build `554ea339-19be-48f0-8ac9-832dfa6103a5`, artefato baixado para `D:\f\dist\facil-tecnico-v0.4.17.apk`, 31.565.227 bytes, SHA-256 `FFA5656E…D3061B`, `com.corpservices.facil` versionCode 26, só `arm64-v8a`, assinatura v2 com a keystore definitiva `8E:1A…85:BD`, `tsc --noEmit` limpo) publicado em `downloads/facil-tecnico.apk` (R2 `facil-attachments`, `--remote`, `Content-Type: application/vnd.android.package-archive`); download público confere tamanho e SHA-256 idênticos. **Ressalvas/NÃO VALIDADO:** aparelho real no 0.4.17, restore de backup, revisão jurídica independente dos prazos e login real em produção. F7 (wipe), F5 (mobile branding) e F8 (billing) fora desta release.
- **Release 0.26.0 — F4 Identidade visual por empresa (28/12/2026):** migration `0038_branding_settings.sql` aditiva (2 comandos: `INSERT OR IGNORE` 14 linhas vazias `brand.display_name`, `brand.primary_color`, `brand.logo_light`, `brand.logo_dark`, `brand.favicon`, `brand.login_background`, `brand.home_cover` para `cmp_corpservices` e `cmp_platform`); sem valor gravado = visual atual (`/branding/*` estático) intacto byte a byte. Chaves no `settings` existente (sem tabela nova). Código: `src/shared/branding.ts` (slots, defaults, `BrandingInfo`/`PublicBrandingInfo`, validação de hex), `src/worker/branding.ts` (config por slot, tamanho, sniffing binário PNG/JPG/WebP/ICO, chave `t/{company_id}/branding/{slot}-{hash}.{ext}`, `loadBranding`/`buildBranding`), `src/worker/routes/settings.ts` (catálogo `section: "identidade"`, PATCH valida nome ≤80 e hex `#rrggbb`, `POST/DELETE /api/settings/branding/:slot` com `settings.manage`, R2 + settings + auditoria `settings.branding.upload/delete` na mesma operação, limpeza do objeto antigo e rollback R2), `src/worker/routes/branding.ts` (`GET /api/branding/public?slug=` só apresentação via allowlist, limite 60/min por isolate, 404 uniforme `Empresa não encontrada.`), rota pública `/branding-asset/:companyId/:file` (padrão de nome obrigatório, cache imutável, `run_worker_first`), `/api/auth/me` e `/api/settings` devolvem `branding`. Web: `src/client/pages/settings-branding.tsx` (Configurações › Geral › Identidade Visual: nome, cor, 5 slots com pré-visualização/remoção), `brand.tsx`/`session.tsx` aplicam marca da sessão (CSS vars `--color-brand-600/700` + favicon), `login.tsx` aceita `?empresa=<slug>`, `dashboard.tsx` usa capa da empresa; fallback aos padrões. PDFs seguem em `company.*`; `ui.theme` inalterado. Testes: nova suíte `32-branding.spec.ts` (8 cenários: padrão, upload nos 5 slots com chave R2/settings/auditoria, HTML/SVG disfarçados e ICO em slot errado/slot inválido, excesso de tamanho, isolamento cross-tenant B ≠ A com 404 e allowlist pública, 404 uniforme de slug, validação de PATCH, remoção) + contagem de catálogo em `08` (24 chaves) e `29` (22→24). `npm run check` **251/251** (34 arquivos), lint/typecheck/check:api 77×194/build verdes, sign 255 arquivos tree `8e70ebfa…`, `verify` OK. Backup lógico pré-0038 em `D:\backups\facil-saas-20261228-pre-0038\` (remoto 57.668.312 bytes SHA-256 `B2D1D51E…F1351`; local sqlite 1.798.144 bytes; bundle git 40.436.860 bytes; restore não testado). Migration local e remota aplicadas com contagens pré=pós exceto as novas chaves: remoto pré (migrations 37, settings 25, brand_rows 0) → pós (migrations 38, settings 39, brand_rows 14, companies 2). Deploy Worker `f392a43f-7abe-4bf0-a4f4-876079dc7113`; `/build-info.json` 0.26.0; `/api/health` ok (release 0.26.0, headers `X-Facil-Release: 0.26.0`); anônimo `/api/tickets` 401 e `/api/settings` 401; `GET /api/branding/public?slug=corpservices` devolve só apresentação; slug inexistente 404 uniforme; `/branding-asset/...` com nome forjado/traversal 404. Commit `23fdc9a`, tag `v0.26.0`. Sem wipe de dados; mobile `D:\f` intocado; F8 billing fora. Próxima: **F5** (mobile: `AppMeta` com branding + cache/fila por empresa+usuário).
- **Release 0.25.0 — F3 Endurecimento multi-tenant, provisão e super-admin de plataforma (28/12/2026):** migration `0037_tenant_hardening.sql` (481 comandos no remoto; local idêntica): `company_id` NOT NULL nas 43 tabelas de tenant (42 da F1 + `settings`), UNIQUEs compostos por empresa (globais justificados: `companies.slug`, `permissions.code`, `users.email`, `support_requests.token_hash`), `_bk_*` removidas, índices e triggers de estoque recriados. Super-admin de plataforma (D-84): `users.is_platform_admin`, empresa `cmp_platform` (slug `platform` reservado) e perfil `role_platform_admin`; conta criada fora de banda por `scripts/create-platform-admin.mjs`; `requireAuth` bloqueia a conta em rotas de tenant (403 auditado `tenant_access_denied`) e `requirePlatformAdmin` cobre `/api/platform/*` (audita `platform_access_denied`). Provisão transacional e idempotente (`POST /api/platform/companies`): empresa por slug, settings sem segredos do titular, perfis/permissões com IDs novos, dados de referência, unidade MATRIZ + almoxarifado `ALM-01` e primeiro admin com senha temporária + troca obrigatória; auditoria `company.provision` no `company_id` novo. Auditoria de joins auxiliares correlacionados ao `company_id` do pai em ativos, documentos, chamados, OS, LGPD, relatórios, compras, consumo, inventário, estoque e biblioteca de documentos; joins sem risco justificados. Nova suíte `31-platform-provisioning.spec.ts` (5 cenários) + ajustes em `02`, `18`, `29`, `30` (sem `setCounter`; mesmo código de chamado/OS/SKU em duas empresas sem colisão). `npm run check` **243/243** (33 arquivos), lint/typecheck/check:api/build verdes, sign 249 arquivos tree `ff9e7e3e…`; backup pré-0037 em `D:\backups\facil-saas-20261228-pre-0037\` (remoto 57.659.977 bytes SHA-256 `D8F790DB…468D`; restore não testado) e migration remota pré=pós (companies 1→2, roles 14→15, settings 22→25, users 13, tickets 6, OS 7, products 10, audit_log 711, `_bk_*` 0); deploy Worker `51e35749-b649-4528-81a9-a91d3289bed2`, `/build-info.json` 0.25.0, `/api/health` ok, anônimo `/api/tickets` 401 e `/api/platform/companies` 401; commit `67454a0`, tag `v0.25.0`. Sem wipe de dados; F5 mobile (`D:\f`) e F8 billing intocados. Próxima: **F4** (branding por empresa + login por slug) e depois F5–F7 (wipe só após F7/gates).
- **Release 0.24.0 — F2 Isolamento multi-tenant (27/12/2026):** migration `0036_tenant_scoping.sql` aditiva (12 comandos, idêntica local/remota): `counters` com PK composta `(company_id, name)` preservando os contadores (local 7 / remoto 10), índice único `idx_attachments_request_key` em `(company_id, entity_type, entity_id, request_key) WHERE request_key IS NOT NULL` e triggers `trg_stock_no_negative_insert/update` lendo `stock.allow_negative` de `settings.company_id = NEW.company_id`. Isolamento: `src/worker/tenant.ts` (`tenantId`/`companyOfContext`/`tenantInsertStatement`) + `AuthUser.companyId` derivado de `users.company_id`; todas as rotas/helpers escopados por `company_id` da sessão (detalhe/update/delete cross → 404; filhas via JOIN/EXISTS); fluxos públicos resolvem a empresa pela linha/token ou caem em `cmp_corpservices` (login pela conta, status setup, suporte por token, intake por chave, setup); anexos R2 novos em `t/{company_id}/...` (leitura/remoção checa `attachment.company_id`; chaves antigas seguem por `r2_key`); settings/`/api/auth/me`/dashboard/relatórios/contadores por empresa; auditoria/outboxes/notificações com `company_id` (`outbox-consumer` global, exceção documentada). Nova suíte `tests/30-tenant-isolation.spec.ts` com 8 cenários cross-tenant + ajustes em `14-support-attachments` e `29-saas-foundation`. `npm run check` **237/237** (32 arquivos), lint/typecheck/check:api/build verdes, sign 244 arquivos tree `bc2200d5…`, `verify` OK; migration local pré=pós (contagens idênticas), backup remoto pré-0036 em `D:\backups\facil-saas-20261227\facil-remote-pre-0036.sql` (57.659.631 bytes, SHA-256 `DEB91835…A711`) e migration remota com 62 tabelas pré=pós (0 diffs; `d1_migrations` id 36); deploy Worker `9a1b8b16-bfd5-4cff-a171-933d362281ec`, `/build-info.json` 0.24.0, `/api/health` ok, smoke anônimo `/api/tickets` 401. Limites aceitos: UNIQUEs globais existentes (ex.: `tickets.code`, `units.code`, `products.sku`, `users.email`) permanecem — colisão de código/SKU entre empresas pode retornar 500 até a F3; `company_id` ainda nullable. Sem wipe de dados. Tag `v0.24.0`. Próxima: **F3** (auth/provisão por tenant).
- **Release 0.23.0 — F1 Fundação SaaS multi-tenant (26/12/2026):** migration `0035` aditiva (137 comandos, idêntica local/remota): `companies` com empresa padrão `cmp_corpservices` (slug `corpservices`; razão/fantasia/CNPJ herdados das settings `company.*`), `company_id` nullable + backfill em 42 tabelas de dados por empresa, 42 índices `idx_<tabela>_company_id`, `settings` reconstruída com PK `(company_id, key)` preservando as 22 linhas (DEFAULT da empresa padrão mantém INSERTs legados sem `company_id`), triggers `trg_stock_no_negative_*` recriados apontando para `settings`. Classificação: `permissions` = catálogo global (sem coluna); 18 tabelas derivadas via FK sem coluna (escopo pelo pai); tabelas legadas remotas `consents_full`/`consents_test` (0 linhas, fora das migrations) intocadas. Único ajuste fora da migration: `ON CONFLICT(company_id, key)` no upsert do setup (`src/worker/routes/auth.ts`); tipo `Company`/`CompanyStatus` em `src/shared/types.ts`. Sem isolamento de rotas (F2), sem NOT NULL/UNIQUE composto novo, sem limpeza de dados. Verificação: `npm run check` **229/229** (4 cenários novos em `tests/29-saas-foundation.spec.ts`; permissões do admin seguem 71), build, migration remota com contagens pré=pós e linhas fora da empresa padrão = 0 nas 43 tabelas alteradas, deploy (Worker `a517f777-f515-491e-87f1-f2eb8c0a9176`), `/build-info.json` 0.23.0 (tree `206dca3f…`), `/api/health` OK, `/api/auth/me` anônimo 401. Login real em produção não executado (sem credencial neste contexto; suíte cobre login/sessão). Tag `v0.23.0`. Próxima: **F2** (escopo por tenant em todas as rotas + suíte cross-tenant).
- **Transformação SaaS iniciada (26/12/2026) — PLANEJADO, backup VALIDADO, código não alterado (histórico; F1 executada acima):** backup geral em `D:\backups\facil-saas-20261226\` (D1 remoto 57,6 MB SHA-256 `D78BCDC0…F5683`, D1 local, bundles git web `a3818f8`/mobile `cab2506`, árvores de trabalho, APKs 0.3.0/0.4.11–0.4.14, manifesto com hashes; pasta confidencial — contém keystore definitiva). Diagnóstico: sistema single-tenant (sem `tenant/company_id`), settings `company.*` globais, branding estático em `branding/`. Plano completo em `memory/PLANO-SAAS.md`, decisão D-81, backlog em `TODO.md`. **Nenhum wipe executado** — limpeza do banco aguarda teste de restore + confirmação de escopo pelo titular. Mobile segue na 0.4.14 publicada (correções 401/header/performance).
- **F2 Chamados implementada e publicada como 0.4.2** (commit do app `cab2506`, **0.4.2/versionCode 11**, APK 27.5 MB já no link público testado): lista com filtros/busca, abertura, detalhe completo com execução da OS (barra de progresso, datas, badge OS filha, link "Abrir ordem"), materiais, anexos (foto/documento + remoção), comentários com "Nota interna", resolução, conversão completa (responsável, data, material), duplicação, cancelamento. Re-revisão do revisor: APROVADA (sem bloqueantes). Testes: typecheck limpo, build local OK, APK assinado com keystore definitiva, link público HTTP 200. **Próximo passo (seu teste no aparelho)**: instale 0.4.2 por cima da 0.4.0 (mesma assinatura) e valide painel, chamado, OS, anexos, comentário interno.
- **Release 0.22.0 — Anexos idempotentes p/ offline do app (21/12/2026):** migration `0034` (coluna nullable `attachments.request_key` + índice único parcial, após backup lógico remoto pré-0034 de 52 MB) e replay no `POST /api/attachments` — reenvio com a mesma chave devolve o anexo existente (`idempotentReplay`, HTTP 200) em vez de duplicar evidência; sem chave, comportamento atual intacto (web inalterada). Typecheck, lint, check:api 75×190, build, **225/225** (1 cenário novo em `28-attachment-idempotency.spec.ts`), sign (239 arquivos, tree `a7f06fcf…`), `verify` OK, deploy 0.22.0 confirmado em /build-info.json. Worker `7dc3e0e7`. Tag `v0.22.0`. **App:** **Plano de paridade com o PWA aprovado pelo titular em 21/12/2026** (`D:\ft\PLANO-PARIDADE-PWA.txt` → hoje `D:\f\` — projeto renomeado para caminho curto do build Windows; arquitetura permission-driven espelhando o `navForRole` do web, fases F0–F7 com gate de testes por fase). **F0 executada no código e empacotada:** upload de foto trocado para o transporte nativo do `expo-file-system` (o FormData do RN falhava no aparelho), retry manual força envio e mostra o motivo, local de retirada só `almoxarifado/unidade`, teclado não cobre o campo. Keystore definitiva criada (D2) em `.secrets/` fora do git (SHA-256 `8E:1A…85:BD`; backup encriptado pendente com o titular). APK **0.2.1/versionCode 4** (arm64, 27,4 MB, assinado com a definitiva) já substitui o anterior no link público (HTTP 200 conferido); instalar exige desinstalar o 0.2.0 (assinatura debug anterior) — a fila local/foto pendente se perde na desinstalação. **F0 validada no aparelho em 21/12 22:15:** foto anexada online (screenshot do titular + tail `POST /api/attachments Ok` + linha no D1 com `request_key`) — causa raiz era o FormData do RN, resolvido com upload nativo; titular confirmou depois envio de imagem "perfeito". **Teclado:** a busca de produto ainda ficava atrás do teclado; corrigido na **0.2.2** (commit do app `5039695`) e reforçado na **0.2.3** (`a8d2a2e` scroll atrasado + medição JS da altura do teclado p/ edge-to-edge: conteúdo senta acima dele e volta ao fechar; APK já no link, aguardando reteste do campo de quantidade). **F0 FECHADA (21/12):** foto validada no aparelho (online + envio confirmado pelo titular), teclado validado ("funcionou perfeitamente" na 0.2.3 instalada) e local de retirada só em estoques; as correções seguintes de teclado (0.2.4, commits do app `a8d2a2e`/`13e2909`) ficam no código para o próximo pacote, sem publicar agora. **F1 iniciada:** snapshot de grants do `maintenance_tech` na base remota = 17 permissões (`assets.view, catalog.view, consumption.create/view, dashboard.view, purchases.create, reports.view, structure.view, tickets.create/resolve/view/view_all, workorders.close/create/execute/material/view`) — diverge do seed só por `purchases.create` (concedido via UI; sem `purchases.view` a rota Compras continua fechada, como no web). Próximo: casca permission-driven + Painel + Perfil + Notificações — **F1 implementada e compilada em 21/12** (commit do app `e51fb57`, **0.3.0/versionCode 8**, APK conferido versão+assinatura definitiva 27.498.106 bytes): referência visual via Playwright como técnico local (`ux-shots/f1-tech-*.png`: painel, notificações, perfil, configurações), casca por permissões da sessão com refresh via `/me` no foreground, Meu painel (TechHome), Notificações (sino com contador), Perfil completo (identificação/aparência/senha/permissões agrupadas/pendências) e trocar senha com gate de primeiro acesso; mapa vivo em `PARIDADE.md`. **Revisão (`reviewer-qa`) = FIX_FIRST** com 3 bloqueantes (sem `/me` no login/cold-start; rotas Orders/OrderDetail/RegisterMaterial sem gate de permissão; `App.tsx` monolito + props `any`) — **todos corrigidos** no commit do app `5e40e3f` (gates por permissão no navigator, header extraído p/ `components/HeaderActions`, telas tipadas via `navigation.ts`, dispatch do painel por papel + alerts, sino global), typecheck limpo e **APK rebuildado e conferido (0.3.0/vc8, 27.501.850 bytes, assinatura definitiva)**, guardado em `D:\f\dist\`. **F1 APROVADA na re-revisão e publicada (0.3.0 no link)**; teste do titular no aparelho conferiu o painel (números reais, sino, avatar) em 22/12. **F2 Chamados implementada e publicada como 0.4.0** (commit do app `9b977b0`; APK conferido versão+assinatura, 27.549.966 bytes, no link): lista com filtros/busca, abertura, detalhe com execução da OS (payload 0.16.0), materiais na tela generalizada por entidade, anexos/foto com requestKey, comentários com fila, resolver/converter/duplicar/editar (cancelar só com `tickets.cancel`, que o técnico não tem hoje). Re-revisão do subagente sobre a F2 em andamento em segundo plano; teste do titular no aparelho é o gate final da fase antes da F3 (Ordens completude).
- **Release 0.21.0 — Suporte ao app Android / Facil Técnico (21/12/2026):** login mobile aditivo (`mobile:true` devolve `{token,user,app}` — mesma sessão do cookie; `Authorization: Bearer` aceito no `requireAuth`, precedência sobre o cookie; web inalterada) + rota pública `GET /downloads/facil-tecnico.apk` servindo o objeto do bucket de anexos para instalação por link (teste interno, sem Play Store nesta fase). O app vive em projeto irmão `D:\DEV\Opencode\FacilTecnico` (Expo) e não entra neste repo. Typecheck, lint, check:api 74×185, build, **224/224** (3 cenários em `27-mobile-auth.spec.ts`), sign (237 arquivos, tree `b30b1862…`), `verify` OK, deploy 0.21.0 confirmado em /build-info.json. Worker `841b4dc9`. Tag `v0.21.0`. Sem migration.
- **Release 0.20.3 — Botão Voltar reposicionado (20/12/2026):** `PageHeader` renderiza o Voltar em linha própria e discreta acima do título (alinhado à borda do título), em todas as telas de detalhe de uma vez; título/descrição com largura total; destinos inalterados. Typecheck, lint, check:api, build, **221/221**, sign (236 arquivos, tree `92b32537…`), `verify` OK, deploy 0.20.3 confirmado em /build-info.json. Worker `9c6e1cc2`. Tag `v0.20.3`. Sem API/banco novos.
- **Release 0.20.2 — Central só em Configurações (20/12/2026):** item "Central de Documentos" removido do menu lateral (e da gaveta); acesso pelo cartão na visão geral de Configurações e pela URL `/documentos` (permissão inalterada). Typecheck, lint, check:api, build, **221/221**, sign (236 arquivos, tree `1b6276da…`), `verify` OK, deploy 0.20.2 confirmado em /build-info.json. Worker `6a7ca8a3`. Tag `v0.20.2`. Sem API/banco novos.
- **Release 0.20.1 — Estoque como módulo único na navegação (20/12/2026):** menu lateral com item único "Estoque" (any-of stock/consumption/inventory.view, destacado nas três rotas, com tooltip no colapsado); barra de 4 abas internas (`StockSubNav`) no topo de Estoque/Consumo/Inventário(+detalhe), filtrada por permissão; quem não tem `stock.view` pousa na primeira área permitida (gate any-of em `/estoque` + redirect na página). Rotas antigas intactas; backend/banco intocados. Typecheck, lint, check:api 74×185, build, **221/221**, sign (236 arquivos, tree `3f7f38c7…`), `verify` OK, deploy 0.20.1 confirmado em /build-info.json. Worker `a5d22276`. QA Playwright local **10/10** (admin 4 abas fixas + recepção só-consumo). Tag `v0.20.1`.
- **Release 0.20.0 — Central de Documentos: administração (Etapa D, 19/12/2026):** renomear (nome de exibição), arquivar/desarquivar, excluir lógico com confirmação (409 sem `force`) + restaurar (lixeira), ZIP em lote auditado (teto 64 MB); permissão `documents.manage` (migration `0033` após backup lógico remoto de 52 MB); excluído some de tudo (404 nos downloads, fora das listas), arquivado continua visível/baixável na origem; stats com arquivados/excluídos e espaço D1/R2. Typecheck, lint, check:api 74×189, build, **221/221** (5 cenários em `26-document-library-admin.spec.ts`), sign (235 arquivos, tree `cadad785…`), `verify` OK, deploy 0.20.0 confirmado em /build-info.json. Worker `631f0681`. QA Playwright local **11/11**. Tag `v0.20.0`. Sem exclusão física nesta etapa.
- **Release 0.19.0 — Central de Documentos: consulta (Etapa C, 19/12/2026):** catálogo somente-leitura sobre `attachments` (`GET /api/document-library` + `/stats`), sem cópias físicas; permissões novas `documents.view`/`documents.download` (migration `0032` após backup lógico remoto de 52 MB; só administração/gerência por padrão), validadas no backend com visibilidade por registro de origem (módulo + vínculo + escopo de local) e download auditado; página `/documentos` com totais, busca, filtros (módulo/tipo/responsável/período), prévia e download. Typecheck, lint, check:api 74×185, build, **216/216** (2 cenários em `25-document-library.spec.ts`; contagem de permissões do admin 68→70 em `01-auth`), sign (233 arquivos, tree `749fed66…`), `verify` OK, deploy 0.19.0 confirmado em /build-info.json. Worker `1cd12d70`. QA Playwright local **7/7**. Tag `v0.19.0`. Próxima: Etapa D (administração — renomear/arquivar/excluir/restaurar/ZIP) após validação do titular.
- **Release 0.18.0 — Duplicação inteligente (Etapa B, 19/12/2026):** `POST /api/tickets/:id/duplicate` e `/api/workorders/:id/duplicate` criam registro novo independente (código novo, estado inicial) reaproveitando dados compatíveis; checklist renasce desmarcado sem evidências; sem histórico/comentários/consumo/vínculos; origem só na auditoria do novo registro. Janela rápida × personalizada no menu ⋮ das duas telas. Typecheck, lint, check:api 72×182, build, **214/214** (5 cenários em `24-duplication.spec.ts`), sign (229 arquivos, tree `f3d0bd27…`), `verify` OK, deploy 0.18.0 confirmado em /build-info.json. Worker `b7c2a183`. QA Playwright local **9/9** (duplicação rápida real pela UI). Tag `v0.18.0`. Sem migration. Próximas: C/D Central de Documentos (D-79).
- **Release 0.17.1 — Refinamento dos PDFs operacionais (19/12/2026):** conteúdo reorganizado sem tocar no visual aprovado — fora histórico/eventos e seções vazias; OS com solicitante/unidade, relações discretas, Descrição e escopo, Planejamento × Execução efetiva, checklist pela situação atual, materiais em tabela só quando existem, seção Responsáveis e aceite (assinatura manual, nada inventado); chamado com unidade, Descrição da solicitação e Atendimento só com conteúdo; PDF gerado não se lista como anexo de si mesmo. Typecheck, lint, check:api 72×180, build, **209/209**, sign (228 arquivos, tree `28eaa116…`), `verify` OK, deploy 0.17.1 confirmado em /build-info.json. Worker `f07e706f`. Amostras conferidas (`ux-shots/0.17.1-amostra-os.pdf`, `0.17.1-amostra-chamado.pdf`). Tag `v0.17.1`. Sem API/banco novos.
- **Release 0.17.0 — Impressão profissional em PDF / Etapa A (19/12/2026):** `POST /api/documents/tickets/:id` e `/api/documents/workorders/:id` geram PDF estruturado (pdf-lib, layout próprio, rodapé paginado), salvam como anexo do registro e auditam `document.generate`; "Imprimir / PDF" no menu ⋮ das duas telas com prévia/baixar/imprimir (`DocumentPrintDialog`); identidade institucional em Configurações › Geral (`company.legal_name/trade_name/cnpj/address/phone/email`, migration `0031` após backup lógico remoto de 52 MB); comentário interno só no PDF para `tickets.view_all`. Typecheck, lint, check:api 72×180, build, **209/209** (3 cenários novos em `23-documents.spec.ts`), sign (228 arquivos, tree `26ea15aa…`), `verify` OK, deploy 0.17.0 confirmado em /build-info.json. Worker `3d7a6ab7`. QA Playwright local **9/9** + amostra de PDF conferida. Tag `v0.17.0`. Próximas: B duplicação, C/D Central de Documentos (D-79).
- **Release 0.16.1 — Cabeçalhos limpos nas telas de detalhe (19/12/2026):** reorg conforme wireframes do titular — chamado: Gerar OS (principal) + Resolver no cabeçalho, Cancelar no ⋮, responsável na ficha, "+ Adicionar" no Material; OS: ação contextual por situação (Iniciar OS → Concluir OS/Pausar → Retomar execução), Editar/Mudar situação/Cancelar no ⋮, responsável na ficha, "+ Adicionar" no Material, "Chamado de origem" clicável na ficha e na lista. Componente `OverflowMenu` novo em `lib/ui.tsx`; nenhum handler/permissão/regra alterado; Editar chamado/duplicar/imprimir não existem na UI e não foram inventados. Typecheck, lint, check:api 69×178, build, **206/206**, sign (224 arquivos, tree `39222b60…`), `verify` OK, deploy 0.16.1 confirmado em /build-info.json. Worker `0087aed8`. QA Playwright local **11/11** (screenshots `ux-shots/0.16.1-*.png`). Tag `v0.16.1`. Sem mudança de API/banco.
- **Release 0.16.0 — Chamado acompanha a OS + encerramento automático (19/12/2026):** cartão de execução no detalhe do chamado (OS principal e filhas com situação/responsável/checklist/linha do tempo mesclada, preso à visibilidade do ticket — solicitante sem `workorders.view` acompanha sem abrir a API de ordens; quem tem permissão ganha atalho); OS principal + filhas terminais ⇒ ticket `resolved`/`cancelled` automático (`ticket.auto_resolve`/`auto_cancel`, aviso ao solicitante); filtro "somente abertos" e painel incluem `converted`. Typecheck, lint, check:api 69×178, build, **206/206** (2 cenários novos em `05-tickets.spec.ts`), sign (224 arquivos, tree `a386cd98…`), QA Playwright local **8/8** (fluxo completo, desktop+mobile, screenshots `ux-shots/0.16.0-*.png`), `verify` OK, deploy 0.16.0 confirmado em /build-info.json (login wrangler refeito via device-flow em 19/12). Worker `6573e3c0`. Tag `v0.16.0`. Sem migration.
- **Release 0.15.6 — Câmera da execução liberada (03/12/2026):** causa raiz: `Permissions-Policy: camera=()` no Worker e nos `_headers` bloqueava a câmera para a própria origem — o navegador nem pedia permissão. Agora `camera=(self)` (microfone e localização seguem bloqueados) + teste em `16-security.spec.ts`. O diálogo “Tirar foto” pede a câmera ao abrir (`getUserMedia`), captura em JPEG e anexa à etapa; mensagens claras para permissão negada, câmera em uso e contexto inseguro (HTTP). Validação local: fluxo completo (captura → upload → anexo na etapa) e estados concedido/negado em 390×844. Typecheck, lint, check:api 69×178, build, **204/204**, sign (224 arquivos, tree `e62da63a…`), `verify` OK, deploy 0.15.6 confirmado em /build-info.json + headers de produção. Worker `71a20990`. Commit `b9f5339`, tag `v0.15.6`. Confirmado em aparelho real pelo titular (03/12/2026). Sem mudança de API/banco.
- **Release 0.15.5 — Marca em toda a largura do cabeçalho (01/12/2026):** `facil-sidebar-head` vira flex; a marca completa mede 196×67 (12 + 196 + 8 + 28 + 12 = 256px) e o símbolo recolhido 32×32; cabeçalho fixo em 88px (não pula ao recolher); gaveta mobile com a mesma marca (196×67, `py-2.5`); slot anima largura+altura junto com a barra. Validação visual local (Playwright) em 1280×800 e 390×844, temas claro e Noturno, sem overflow no cabeçalho. Typecheck, lint, check:api 69×178, build, **204/204**, sign (224 arquivos, tree `fd54bb5c…`), `verify` OK, deploy 0.15.5 confirmado em /build-info.json. Worker `bd2171c9`. Commit `71d9a9d`, tag `v0.15.5`. Sem mudança de API/banco.
- **Release 0.15.4 — Logo do menu com motion (01/12/2026):** `logo-mark.webp` e `logo-mark-dark.webp` (240×240, recorte do círculo "Corp" com transparência) + `LogoMark` no `brand.tsx`; `Brand` recebe `collapsed` e troca marca completa ↔ símbolo com a coreografia da barra (labels somem 150 ms → barra 350 ms → símbolo a 500 ms). Slot anima 32↔104 px; drawer mobile sempre completo; `prefers-reduced-motion` zera delays. Validação visual local (Playwright): aberto/fechado, drawer 390px e tema Noturno. Typecheck, lint, check:api 69×178, build, **204/204**, sign (224 arquivos, tree `9994c826…`), `verify` OK, deploy 0.15.4 confirmado em /build-info.json. Worker `2369d17e`. Commit `6aa9d80`, tag `v0.15.4`. Sem mudança de API/banco.
- **Release 0.15.3 — Skeleton em tudo (01/12/2026):** `LoadingBlock` vira skeleton (barras shimmer + rótulo): vale nos ~60 pontos de uma vez; spinner fica só nos botões. Typecheck, lint, check:api 69×178, build, **204/204**, sign (222 arquivos, tree `6ac7b8c8…`), `verify` OK, deploy 0.15.3 confirmado em /build-info.json. Worker `5b60c9b9`. Commit `a3d651e`, tag `v0.15.3`. Sem mudança de API/banco.
- **Release 0.15.2 — Progresso no upload (01/12/2026):** `apiUploadProgress` via XHR (0–100) + `ProgressBar` acessível; barra nos cards de anexos (chamado/OS), na foto do checklist (`Enviando N%` no botão + barra no item) e no composer do chat. Typecheck, lint, check:api 69×178, build, **204/204**, sign (222 arquivos, tree `04b3bdd6…`), `verify` OK, deploy 0.15.2 confirmado em /build-info.json. Worker `a52082fb`. Commit `6fd7867`, tag `v0.15.2`. Sem mudança de API/banco.
- **Release 0.15.1 — Offline de verdade (30/11/2026):** `sw.js` com precache total injetado no build (shell + 36 chunks; `inject-sw-precache.mjs` no `npm run build`) + `RouteErrorBoundary` nas 5 rotas-mãe ("Sem conexão" com "Tentar de novo", nunca tela branca em inglês). Typecheck, lint, check:api 69×178, build, **204/204**, sign (222 arquivos, tree `6878033f…`), `verify` OK, deploy 0.15.1 confirmado em /build-info.json (`sw.js` servido com precache + bypass `/api`). Worker `804502c9`. Commit `322538d`, tag `v0.15.1`. Sem mudança de API/banco.
- **Release 0.15.0 — PWA Fase 2: instalável + offline (30/11/2026):** ícones 192 e 512 (+ maskable com zona de segurança, gerados do símbolo via ffmpeg) + `sw.js` com escopo mínimo (navegação rede-primeiro com fallback; assets em cache; `/api/*`, build-info e o próprio SW nunca interceptados) + manifest completo (180/256/192/512/maskable) + registro no `main.tsx` com falha silenciosa. Typecheck, lint, check:api 69×178, build, **204/204**, sign (221 arquivos, tree `4c7a985e…`), `verify` OK, deploy 0.15.0 confirmado em /build-info.json (manifest + `sw.js` servidos). Worker `2bb1f278`. Commit `7c2f983`, tag `v0.15.0`. Sem mudança de API/banco.
- **Release 0.14.1 — Auditoria total dos ícones (30/11/2026):** 12 paths oficiais do Lucide pesquisados (galpão, pacote com baixa, templo, bilhete, chave, escudo-check, rede, pacote, paleta, clipe, etiquetas, sair, refresh, gráfico) + `PackageIcon`/`StructureIcon`/`TagsIcon` novos + gauge removido; erro de troca cruzada (clipe/avião) detectado e corrigido antes do release. Typecheck, lint, check:api 69×178, build, **204/204**, sign (217 arquivos, tree `7458325a…`), `verify` OK, deploy 0.14.1 confirmado em /build-info.json (headers `no-store` nos 5). Worker `c5f6286f`. Commit `3c1728f`, tag `v0.14.1`. Reversão: tag `pre-uikit` + `cherry-pick c534e76`. Sem mudança de API/banco.
- **Release 0.14.0 — Menu lateral no kit corporate (30/11/2026):** Painel vira home; Estoque pasta; Consumo arquivo; Inventário lista; Patrimônio cadeado; Chamados envelope; Ordens e Configurações na engrenagem do kit; Suporte na ajuda-padrão. Customs restantes fora do menu: gauge (card Estrutura), gráfico, escudo, paleta, clipe, refresh, sair, chevron. Typecheck, lint, check:api 69×178, build, **204/204**, sign (217 arquivos, tree `8c028c36…`), `verify` OK, deploy 0.14.0 confirmado em /build-info.json (headers `no-store` nos 5). Worker `77589fee`. Commit `6019235`, tag `v0.14.0`. Reversão: tag `pre-uikit` + `cherry-pick c534e76`. Sem mudança de API/banco.
- **Release 0.13.2 — Config sem duplicação + `/` no-store (30/11/2026):** barra de abas removida (duplicava os cards; navegação só pelos cards) + "Voltar ao painel" removido do cabeçalho (volta pelo menu lateral) + regra `/` com `no-store` (complemento P-29). Commit isolado `c534e76` só no `settings.tsx` (reaplicável sobre a 0.12.2 se o kit for revertido). Typecheck, lint, check:api 69×178, build, **204/204**, sign (217 arquivos, tree `6559e93d…`), `verify` OK, deploy 0.13.2 confirmado em /build-info.json (headers `no-store` nos 5). Worker `d65b1a9f`. Release commit `1f4f3cd`, tag `v0.13.2`. Sem mudança de API/banco.
- **Release 0.13.1 — Shell fora do cache (30/11/2026):** `index.html`, manifest e `theme-boot.js` com `no-store` (P-29: PWA instalado abria pacote velho — rodapé novo, ícones antigos). Typecheck, lint, check:api 69×178, build, **204/204**, sign (217 arquivos, tree `0424bf25…`), `verify` OK, deploy 0.13.1 confirmado em /build-info.json. Worker `f83931c8`. Commit `8018737`, tag `v0.13.1`. Sem mudança de API/banco.
- **Release 0.13.0 — Kit corporate aplicado (30/11/2026):** 13 ícones do ui-kit no lugar (close, search, setas, cart, users, bell, menu, plus, download, check, message, send) + 16 customs do Facil preservados (gauge, ticket, wrench, chart, shield, palette, paperclip, boia, sliders...) + `className` em todos os 29; tema Corporativo com tokens corporate-finance (brand teal no lugar do azul, slate padrão, cantos mínimos, traço 2); Skeleton nos 6 painéis + guarda (fim do spinner genérico nesses pontos). Typecheck, lint, check:api 69×178, build, **204/204**, sign (217 arquivos, tree `9c3dfc86…`), `verify` OK, deploy 0.13.0 confirmado em /build-info.json. Worker `4f17c8c2`. Commit `db00739`, tag `v0.13.0`. Reversão: tag `pre-uikit` (3350256). Sem mudança de API/banco.
- **Release 0.12.2 — Remove aba Administração duplicada (30/11/2026):** a aba exibia exatamente o mesmo conteúdo da Visão geral (`AdministrationSection` só renderizava `OverviewSection`). Aba removida; `/configuracoes/administracao` redireciona para `/configuracoes`. Typecheck, lint, check:api 69×178, build, **204/204**, sign (217 arquivos, tree `01df903c…`), `verify` OK, deploy 0.12.2 confirmado em /build-info.json. Worker `b1f08557`. Commit `b16e920`, tag `v0.12.2`. Sem mudança de API/banco.
- **Release 0.12.1 — PWA instalável Fase 1, manifest (30/11/2026):** `manifest.webmanifest` (standalone, pt-BR, theme `#0f766e`, ícones 180 + 256 existentes) + `index.html` com manifest + `mobile-web-app-capable` + status bar iOS. Sem service worker nesta fase: prompt automático no Android exige ícone 512 (pendente Fase 2); iOS "Adicionar à Tela de Início" funciona. Typecheck, lint, check:api 69×178, build, **204/204**, sign (217 arquivos, tree `5ec2ba2c…`), `verify` OK, deploy 0.12.1 confirmado em /build-info.json. Worker `8e49ec2c`. Commit `aeb9947`, tag `v0.12.1`. Sem mudança de API/banco.
- **Release 0.12.0 — Ícones novos + tooltip (28/11/2026):** jogo refeito (gauge, recibo, prancheta-check, templo, ticket/chave/carrinho/pacote, boia, sliders); tooltip no hover do recolhido (fixa, `x=96`, some ao tirar o mouse/trocar de rota/expandir) + `aria-label`. Typecheck, lint, check:api 69×178, build, **204/204**, sign (216 arquivos, tree `c81e61eb…`), `verify` OK, deploy 0.12.0 confirmado em /build-info.json. Worker `b64e896c`. QA Playwright local **5/5** (aria-labels, tooltip hover/saída, overflow, respostas). Tag `v0.12.0`.
- **Release 0.11.5 — Símbolo puro no colapsado (28/11/2026):** container da brand colapsada `32px` → `28px` + `padding 0` (logo+toggle cabem sem encolher) + `justify flex-start` (recorte mostra o círculo "Corp", não o meio/texto). Typecheck, lint, check:api 69×178, build, **204/204** (suite na 0.11.5-base; deltas só CSS validados no navegador), sign (216 arquivos, tree `ac630e67…`), `verify` OK, deploy 0.11.5 confirmado em /build-info.json. Worker `1bffd5cf`. QA Playwright local **12/12** (logo, cascata, Configurações por último, overflow, console) + screenshot do símbolo puro. Tag `v0.11.5`.
- **Release 0.11.4 — Nova coreografia da sidebar (28/11/2026):** fechar esconde tudo junto (150ms) → barra recolhe (350ms, delay 150ms) → ícones reaparecem em cascata na barra fechada (200ms cada, 60ms/posição), links armados junto com o ícone; abrir inalterado (barra + palavras em cascata); Configurações com `--nav-order` contínuo = última nos dois sentidos. Typecheck, lint, check:api 69×178, build, **204/204**, sign (216 arquivos, tree `feb0ffaf…`), `verify` OK, deploy 0.11.4 confirmado em /build-info.json. Worker `70c1f0cc`. Tag `v0.11.4`. NÃO VALIDADO: QA visual Playwright.
- **Release 0.11.3 — Logo sem distorção (28/11/2026):** `.brand-logo img` forçava `36×36` numa logo `1200×580` — expandido agora altura `32px`/largura auto/`max-width 180px` (`object-contain` à esquerda); colapsado container `32px` com `overflow hidden` mostra só o símbolo "Corp" (`28px`). Typecheck, lint, check:api 69×178, build, **204/204**, sign (216 arquivos, tree `f80a9137…`), `verify` OK, deploy 0.11.3 confirmado em /build-info.json. Worker `ffc5b6ef`. Tag `v0.11.3`. NÃO VALIDADO: QA visual Playwright.
- **Release 0.11.2 — Toggle sempre visível + header só-logo (28/11/2026):** toggle fora do nav-header, sempre clicável; ícones fixos na mesma posição x (sem migrar ao centro), só labels em cascata reversa; Brand SEMPRE só logo (36px aberto / 24px colapsado, sem Facil/Gestão), footer enxuto. Typecheck, lint, check:api 69×178, build, **204/204**, deploy 0.11.2 confirmado em /build-info.json (tree `a20a124e…`, 12:35:37 −03:00). Tag `v0.11.2`. NÃO VALIDADO: QA visual Playwright.
- **Release 0.11.1 — Fechar espelhado + logo preservada (28/11/2026):** fechar em 2 fases (labels fade+slide 250ms gap 60ms reverso, ícones fixos opacity 1; barra 256→88px 350ms com delay 1400ms). Brand com classes brand-logo/text, logo h-9 w-9 object-contain centralizada, textos com fade; footer colapsado esconde company, mantém versão. Abertura inalterada. Typecheck, lint, check:api 69×178, build, **204/204**, deploy 0.11.1 confirmado em /build-info.json (tree `9daffc8f…`, 12:03:16 −03:00). Commit `abcd03c`, tag `v0.11.1`. NÃO VALIDADO: QA visual Playwright.
- **Release 0.11.0 — Voltar global + sidebar retrátil (28/11/2026):** PageHeader com `backTo` + BackButton reutilizável; Voltar em 27 rotas (detalhes :id, /configuracoes/*, /controle, /catalogo, /estrutura, /usuarios, /relatorios, /auditoria, LGPD, /perfil, /ajuda/:id). Sidebar desktop retrátil 256px→88px com seta, barra 800ms + cascata lenta visível (200ms/item expandir, 150ms/item recolher reverso, ~4s total), ícones centrados no colapsado, persistida em localStorage, reduced-motion zerado. Redeploy 11:34 motion lento (BackButton discreto mantido). Typecheck, lint, check:api 69×178, build, **204/204**, deploy 0.11.0 confirmado em /build-info.json (tree `89cde325…`, 11:34:46 −03:00). Commit `11afd83`, tag `v0.11.0`. NÃO VALIDADO: QA visual Playwright (pacote não instalado, sem ux-shots/voltar-audit-*).
- **Release 0.10.5 — dialogs cortados (28/11/2026):** `fill-mode: both` retinha
  `transform` no contêiner da rota e quebrava `position: fixed` (ficha de
  chamado com topo fora da tela). Troca para `backwards` em todas as animações.
  Typecheck, lint, check:api 69×178, build, **204/204**, `verify` OK, produção
  em 0.10.5 (tree `b6e52ab8…`, 08:44:02 −03:00). Commit `d501f48`, tag `v0.10.5`,
  Worker `f3629266`. Detalhe em P-28.

- **Release 0.10.4 — notificações responsivas (28/11/2026):** dropdown da
  campainha ocupa a largura da tela no mobile (`fixed inset-x-3`) e segue
  ancorado no desktop. Typecheck, lint, check:api 69×178, build, **204/204**,
  `verify` OK, produção em 0.10.4 (tree `88edd2ca…`, 08:30:39 −03:00).
  Commit `0c76861`, tag `v0.10.4`, Worker `79f173ed`. Detalhe em P-27.

- **Release 0.10.3 — cascata de entrada (28/11/2026):** conteúdo das rotas entra
  em cascata (8 px, 45 ms/item, teto no 8º) — `facil-reveal-group` no invólucro
  da rota + regras em `styles.css`, sem tocar nas páginas. Typecheck, lint,
  check:api 69×178, build, **204/204**, `verify` OK, produção em 0.10.3
  (`/build-info.json`: tree `5981f490…`, 08:21:49 −03:00). Commit `a29ada9`,
  tag `v0.10.3`, Worker `df210f83`. Detalhe em D-67.

- **Release 0.10.2 — correção mobile (28/11/2026):** 25 pontos em 9 arquivos
  (LGPD 6 telas + purchases 4 tabelas + support header + structure footers +
  Pagination). Typecheck, lint, check:api 69×178, build, **204/204 em 24
  arquivos**, `verify` OK, produção em 0.10.2 (`/build-info.json`: tree
  `793f5777…`, 08:13:09 −03:00). Commit `a321f57`, tag `v0.10.2`, Worker
  `48c82c5c`. Detalhes em P-26/D-66.

- **Release 0.10.1 — versão visível (28/11/2026):** rodapé do login e do sistema
  mostram `· vX.Y.Z` via hook `useAppVersion` (lê o `/build-info.json` do build
  em execução; falha silenciosa). `npm run check` **204/204 em 24 arquivos**,
  typecheck, lint, contrato (69×178), build; release assinada (Ed25519,
  **216 arquivos**, tree `37d20469…`, 27/11/2026 23:46:15 −03:00), `npm run verify`
  OK, Worker `f7d0649b-bfb9-4ec8-836c-6c418642f9a9`. Produção em 0.10.1
  **nos dois endpoints**. Playwright local: rodapé com `· v0.10.0` (build local)
  em `ux-shots/0.10.1-login-versao.png`.

- **Release 0.10.0 — motion de verdade (28/11/2026):** entrada animada do login
  (cartão 420 ms + stagger 70 ms + logo com pop), transição entre rotas (200 ms),
  `Field` com `style?` opcional, `prefers-reduced-motion` sem atrasos. Só CSS,
  sem biblioteca nova, sem migration. `npm run check` **204/204 em 24 arquivos**,
  typecheck, lint, contrato (69×178), build; release assinada (Ed25519,
  **215 arquivos**, tree `6da63985…`, 27/11/2026 23:26:25 −03:00), `npm run verify`
  OK, Worker `cd9abfc8-989a-4916-9b3a-abf6457391f5`. Produção em 0.10.0
  **nos dois endpoints** (`/build-info.json` e `/api/health`). Playwright local:
  login desktop/mobile/reduced-motion/erro, dashboard pós-login, sem overflow.
  Conta local `motion.qa@facil.local` (admin, senha de desenvolvimento) criada
  para a verificação — remover quando não for mais útil.

- **Revisão de saúde (28/11/2026):** suite verde **204/204 em 24 arquivos** (~204 s),
  `typecheck` limpo, `lint` limpo, `check:api` **69×178** OK. Produção no Worker 0.9.0
  confirmado pelo `/api/health` (tree `6f125c…`). Achados novos sem impacto no produto:
  P-22 (`/build-info.json` estático desatualizado), P-23 (`verify` local falha por drift
  do `.gitignore` pós-assinatura — esperado), P-24 (D-58 ausente no DECISOES),
  P-25 (resíduos: ~30 `.sql` ignorados na raiz, `migrations/temp_hold/` vazio,
  commit docs `297ce6d` à frente de `origin/main`). Detalhes em `PROBLEMAS.md`.
  P-22 RESOLVIDO em 28/11/2026 (rebuild + redeploy; `/build-info.json` e
  `/api/health` conferem: 22:23:29, tree `6f125c…`, 243 arquivos).
  `npm run check` verde em 28/11/2026 23:10 (typecheck + lint + 69×178 + 204/204).
- **Criado em:** 16/10/2026 22:36:22 pelo bootstrap global (`D:\DEV\criar-projeto.bat`).
- **Diretório oficial:** `D:\DEV\Opencode\Facil`
- **Conhecimento global:** `D:\DEV\memory\Facil\`
- **Módulos LGPD completos (release 0.9.0, 24/10/2026):** 6 módulos de conformidade LGPD
  (Lei 13.709/2018) — **Bases legais** (Art. 7º), **Operações de tratamento** (Art. 37),
  **Consentimento** (Art. 8º), **Encarregado/DPO** (Art. 41), **Direitos do titular** (Arts. 18/19),
  **Medidas de segurança** (Arts. 46/49) e **Incidentes de segurança** (Art. 48).
  APIs: `/api/legal`, `/api/consent`, `/api/dpo`, `/api/dsr`, `/api/sec`, `/api/incident`;
  Telas: `/legal`, `/consent`, `/dpo`, `/dsr`, `/seguranca`, `/incidentes`.
  Migrations `0024`–`0030` aplicadas no D1 remoto. Perfil `role_dpo` criado.
  `npm run check` **204/204 em 24 arquivos**, typecheck, lint, contrato (69×178), build;
  release assinada (Ed25519, **243 arquivos**, tree
  `6f125c8e55f64f6df9773d44a830a454bcc2a98404c33367ef8c1ec54574220f`, 24/10/2026
  22:23:29 -03:00), `npm run verify` OK, commit `14b9bc5`, tag `v0.9.0`, Worker
  `4b1f0dac-158a-4457-9be4-ffcc151d6113`. Produção em 0.9.0
  (`/build-info.json` e `/api/health`), todas as rotas LGPD respondem 401 sem sessão
  e chunks dos módulos são servidos.
- **Módulo Patrimônio completo (release 0.8.0, 24/10/2026):** API `/api/assets`
  (lista/detalhe/criação/edição, resumo, opções, categorias e movimentações de
  transferência, atribuição, situação, condição, manutenção e inventário), telas
  `/patrimonio` e `/patrimonio/:id`, entidade `asset` nos anexos e aba
  **Categorias de patrimônio** no `/controle` (`asset_category`). Ativos não são
  excluídos: `baixado`/`descartado` são terminais, exigem `assets.manage` e
  preservam o histórico; cada operação grava `asset_movements` + auditoria no
  mesmo lote. Categorias são criadas/editadas em `/patrimonio`; a exclusão com
  prévia de impacto fica no `/controle`. Datas sem hora são normalizadas para
  meio-dia UTC (corrige o dia anterior em UTC-3). `npm run check` **204/204 em
  24 arquivos**, typecheck, lint, contrato (59 caminhos × 154 rotas), build;
  release assinada (Ed25519, **190 arquivos**, tree
  `4f0b0b727cabb39f18360b4c6134541d6b05e33b8904f54952702930c7c467c2`, 24/10/2026
  01:09:22 -03:00), `npm run verify` OK, commit `0414554`, tag `v0.8.0`, Worker
  `716df136-b8fa-4594-bc28-9566c6fa947f`. Produção em 0.8.0
  (`/build-info.json`), `/api/assets` responde 401 sem sessão (rota protegida) e
  o chunk do módulo é servido. Verificação Playwright local desktop/mobile:
  cadastro completo, lista/resumo, detalhe, histórico, anexos, todas as
  movimentações, categorias, `/controle` e diálogos, sem overflow horizontal.
- **R2 em produção e fundação do Patrimônio (23/10/2026):** versão **0.7.1**
  publicada. Bucket R2 `facil-attachments` criado via wrangler, binding
  `ATTACHMENTS` descomentado no `wrangler.jsonc` e `worker-configuration.d.ts`
  regenerado — os anexos do chat de suporte deixaram de responder 503
  `R2_UNAVAILABLE`. Verificado ponta a ponta em produção: pedido
  `SUP-2026-000003` criado pela API pública, anexo `teste-r2.txt` enviado,
  listado e baixado com round-trip idêntico. Junto, entrou a **fundação do
  módulo Patrimônio** que estava órfã na árvore de trabalho (migration
  `0023_assets.sql` + `src/shared/assets.ts` + grupo Patrimônio em
  `permissions.ts` — WIP de sessão anterior sem registro em memória): tabelas
  `asset_categories` (9 categorias padrão), `assets` e `asset_movements` e
  permissões `assets.view/manage/move` (admin + gerente), aplicadas no D1
  remoto; **rotas e interface do módulo continuam pendentes** e nada referencia
  as tabelas ainda. Teste de contagem de permissões do admin corrigido de 53
  para 56. `npm run check` **187/187 em 21 arquivos**, typecheck, lint, contrato
  de API (55×140), build; release assinada (Ed25519, **180 arquivos**, tree
  `355cf2663be6a87595a90dc577fd3c4c87590c10276682b209152fe8d65b16bc`, 23/10/2026
  01:03:28 −03:00), `npm run verify` OK, commit `6d6b410`, tag `v0.7.1`, Worker
  `aa9c4ca9-202b-4632-8e6d-45df137fd839`. Resíduo em produção: o pedido de teste
  `SUP-2026-000003` ("Teste Automatico R2") ficou na fila como descartável —
  resolver/cancelar pelo `/ajuda` quando quiser.
- **CI no GitHub Actions + release 0.7.2 (23/10/2026):** versão **0.7.2**
  publicada — workflow de CI (`.github/workflows/ci.yml`: `npm ci`, `npm run check`,
  `npm run build`, Node 24, cache npm, `permissions: contents: read`) no manifesto
  assinado (181 arquivos, tree `033d321a…`, commit `8b62533`, tag `v0.7.2`). O
  workflow foi aceito e está ativo, mas as EXECUÇÕES falham na conta GitHub com
  `startup_failure` instantâneo (sem jobs). **Causa confirmada em 24/10/2026:**
  lock de billing da conta, não cota/YAML/registro — a anotação oficial do GitHub
  no run público `Allanlugui/SecureFind` (03/10/2026) é "The job was not started
  because your account is locked due to a billing issue." Reproduzido em repo
  privado novo (`Sislip`, branch descartável) e com workflow mínimo de 1 step no
  `facil`; o billing mostra `usageItems: []` (ago/set/out) e plano Free com
  2.000 min/mês. Ação humana: adicionar/atualizar cartão em Billing & Licensing →
  Payment information (força nova autorização) e, se persistir, abrir suporte
  GitHub (billing). **Fallback adotado em 24/10/2026:** hook local
  `.githooks/pre-push` roda `typecheck + lint + check:api` antes de todo push
  (rápido, sem a suite; bypass `git push --no-verify`), sem depender do Actions.
  A suite completa (194 testes) fica no `npm run check` manual. Sem mudança de
  comportamento do produto.
- **Anexos em ordens de serviço (release 0.7.3, 23/10/2026):** card de anexos na
  tela da OS reutilizando o módulo genérico `/api/attachments` (upload/download/
  remoção, controle de entidade, `attachments.documents` para documentos, auditoria
  de upload/remoção). Sem mudança de banco; `npm run check` **192/192 em 22
  arquivos**, release assinada (183 arquivos), tag `v0.7.3`.
- **Consumidor do outbox com cron (release 0.7.4, 23/10/2026):** trigger
  `*/5 * * * *` processa `integration_outbox` (envio para ServiceNow/NetSuite
  autenticado por `TICKET_INTAKE_KEY`); endpoint `POST
  /api/integrations/outbox/process` para disparo manual. Idempotência,
  marcação `processing`, retry com backoff e `failed` após o limite. Pulando
  silenciosamente sem as chaves (não trava o Worker); `npm run check` **194/194
  em 23 arquivos**, release assinada, tag `v0.7.4`.
- **Captcha como camada final (release 0.7.5, 23/10/2026):** Turnstile no login
  e na abertura de chamados públicos, desligado por padrão. Ativado pelo titular
  em Configurações (`captcha.enabled`, `captcha.site_key`, `captcha.secret_key`);
  sem as chaves nada muda no fluxo; `npm run check` **194/194 em 23 arquivos**,
  release assinada, tag `v0.7.5`.
- **Controle do sistema e devolução de compras (22/10/2026):** versão **0.7.0**
  publicada. Entrega: **Controle do sistema** em `/controle` (card em Configurações)
  com abas para 12 cadastros mestres, busca, “mostrar excluídos” e prévia de impacto
  recalculada no servidor. Exclusão sem histórico é física; com histórico vira
  **arquivamento** (`deleted_at`/`deleted_by`), sai das listas/seletores e o nome
  original continua no histórico com `(excluído)`. Bloqueios: saldo de estoque e
  registros filhos ativos; cada ação grava auditoria, motivo opcional e notifica os
  demais admins ativos. Múltiplos administradores com proteção do último admin e
  bloqueio de autoexclusão. **Devolução para ajuste:** gestor de Compras usa
  `return_to_requester` (motivo ≥5) e grava `returned_at/by/reason` sem mudar o CHECK
  de `status`; a API deriva `returned`/`displayStatus`; o solicitante ajusta
  cabeçalho e itens (`PUT /:id/items`, só rascunho ou devolvida) e reenvia, voltando
  direto à fila do gestor (triagem já concluída). Fila `stage=returned` e chips
  “Devolvidas para ajuste” no painel/compras. Itens sem `uom_id` herdam a unidade do
  produto (`COALESCE`), corrigindo o ajuste. Migration `0022_control_and_return.sql`
  aplicada no D1 local e remoto. `npm run check` **187/187 em 21 arquivos**,
  typecheck, lint, contrato de API (140 rotas), build e deploy assinado. Verificação
  Playwright desktop/mobile: abas do controle, diálogo de impacto (excluir x
  arquivar), arquivamento do Auditório, marcador `(excluído)` em chamado, banner de
  devolução, diálogo de ajuste, alteração de quantidade e reenvio de volta ao gestor.
  Evidências em `ux-shots/0.7.0-*.png`.
- **Publicado em 22/10/2026 (0.7.0):** Worker `facil` em
  https://facil.cf-pilot-disposable.workers.dev, versão **0.7.0** confirmada em
  `/build-info.json` e `/api/health`, migration `0022` aplicada no D1 remoto,
  release assinada (Ed25519, **178 arquivos**, tree
  `2dd0d06d6af3501c3496f148d55d0885b9b1e23588b6d2f807513f81cf8ef335`, 22/10/2026
  21:40:17 −03:00), version id `fdf4ec85-8e4c-4f07-a9a4-0410820b7dba`.
- **Artefatos de validação no D1 local (22/10/2026):** o banco local (não produção)
  ficou com o local `Auditório` arquivado, chamado `TCK-2026-000001` apontando para
  ele, solicitações `SC-2026-000001` (devolvida, sem setor) e `SC-2026-000002`
  (devolvida → ajustada para 5 kg → reenviada), e o usuário
  `solicitante.e2e@facil.local` (senha de desenvolvimento). Limpar com
  `npm run db:reset`/seed quando não forem mais úteis.
- **Fluxo de compras v3 completo (21/10/2026):** versão **0.6.0**. Ordem nova:
  **solicitação → triagem do comprador → aprovação/refinamento do gestor de Compras →
  comprador → recebimento**. Triagem (`approval_stage = purchasing` com
  `triage_completed_at IS NULL`, derivada como `triage` na API) permite editar itens,
  vincular/cadastrar produto e recusar ou encaminhar; o solicitante não tria a própria
  solicitação. O gestor de Compras edita itens/quantidades, define modo, pagamento, centro
  de custo e GL, e pode **solicitar alinhamento** (`request_alignment`, observação ≥5
  caracteres, permanece na etapa, notifica solicitante/triagem). O destino dos itens
  acompanha o modo escolhido e preserva ajustes por item. No recebimento, item fora do
  catálogo pode ser vinculado a produto existente ou cadastrado na hora com unidade; o
  vínculo é permanente e gera movimentação de estoque. Migration `0021_purchase_triage.sql`
  aplicada no D1 local; v1/v2 preservados. `npm run check` **180/180 em 20 arquivos**,
  typecheck, lint, contrato de API; `npm run build`; verificação Playwright ponta a ponta
  (lote, triagem, alinhamento, compra direta, pedido com preços e recebimento com
  normalização). Corrigido o aninhamento inválido de `<div>` em `<p>` no `PageHeader`.
- **Publicado em 22/10/2026:** Worker `facil` em
  https://facil.cf-pilot-disposable.workers.dev, versão **0.6.0** confirmada no
  `build-info.json`, migration `0021` aplicada no D1 remoto, release assinada
  (Ed25519) e version id `6e313fa2-f7ba-47a3-8369-8bc795b4df12`.
- **D1 local limpo (22/10/2026):** removidos os dados de demonstração/verificação do banco
  **local** — 4 solicitações de compra (com 2 cotações, 3 pedidos e 2 recebimentos), 1 pedido de
  suporte com 12 mensagens, 4 movimentos e 4 saldos, 41 notificações, 26 linhas de `email_outbox`,
  15 de `integration_outbox`, 77 linhas de `audit_log`, sessões e a conta `usr_qa_v3`
  (a única admin que existia no local — a memória antiga citava `qa.admin@demo.local`, que não
  existia mais). Sequenciais zerados. **Preservados:** 18 produtos, 8 locais, 4 fornecedores,
  3 artigos de ajuda, 16 settings, 11 perfis e os 7 usuários demo do seed. **Admin local recriado**
  (`usr_local_admin`, `admin@facil.local`, senha `FacilDev#2026`, `must_change_password = 0`).
  Backup lógico prévio em `C:\Users\jalla\AppData\Local\Temp\opencode\facil-d1-local-backup-2026-10-22.sql`
  (233 KB). Verificado com `wrangler dev`: `setup-status` 200 (`needsSetup: false`), login 200,
  `/api/auth/me` 200, `/api/dashboard/summary` 200 com todos os contadores em zero, e 200 em
  `users/users`, `purchases/`, `purchases/overview`, `catalog/products`, `support/queue`,
  `support/my` e `audit`. Produção intocada (0.6.0).
- **Melhorias de usabilidade em Compras (21/10/2026):** versão **0.5.0** entregue. Formulário
  do solicitante v3 simplificado (Local, Data desejada, Prioridade, Justificativa obrigatória,
  Observações e itens; setor automático pelo login). Entrada de itens em lote com processamento de
  texto, tabela editável de quantidade/unidade, vínculo automático ao catálogo e selo "Fora do
  catálogo" sem bloquear o envio. Criação v3 ignora campos administrativos; `purchaseMode` e
  `paymentMethodId` são gravados na autorização do responsável de Compras. Detalhe da solicitação
  com identificador, solicitante e data antes dos badges de status/setor/etapa/prioridade; grade
  lateral só a partir de `2xl`, colunas `min-w-0` e tabela densa, sem rolagem horizontal de
  1280 a 1536. Datas puras passaram a ser formatadas em UTC (não recuam um dia).
  `npm run check` **175/175 em 20 arquivos**, typecheck, lint e contrato de API; verificação visual
  em 1440×900 e 390×844 do formulário, do lote e do detalhe, além de criação/envio ponta a ponta.
- **Etapa 4 concluída (21/10/2026):** release **0.4.0** assinada (Ed25519, **172 arquivos**, tree
  `709ac6a2d36cf8eddcb84010caf993eacebe7f24b7a36ab99f01c962bfdbc9e6`, 21/10/2026 06:48:25 −03:00,
  Worker `f0d3af42-bdfd-45f8-b7fe-39b739c8ef42`). Entrega: **compras v3 por setor** — gestor do
  setor cria/envia; responsável de Compras autoriza (cotação/orçamento/compra direta); comprador
  cota e devolve para aprovação; responsável de Compras aprova e adjudica; comprador emite pedido;
  responsável pelo estoque confere e lança nota fiscal. Setores (`departments`,
  `department_managers`, `users.department_id`), formas de pagamento (`payment_methods` com
  `requires_authorization`/`requires_quote`), compra direta respeitando a forma, recebimento com NF
  e notificações internas/e-mail em `email_outbox` na mesma transação. **Chat de suporte em tempo
  real**: Durable Object `SupportRoom` (WebSocket, digitação, presença) com fallback de polling de
  60s em `/ajuda/:id` e `/suporte/acompanhar/:token`; mensagens persistidas no D1. Migration
  `0020_organization_purchases.sql` aplicada no D1 local e remoto. `npm run check` **175/175 em 20
  arquivos**; `npm run build`; verificação visual ponta a ponta do fluxo (gestor → Compras → 2
  propostas → aprovação → pedido → recebimento com NF) e do chat. Docs `README.md`,
  `CHANGELOG.md`, `docs/COMPRAS.md` atualizados. Limitações conhecidas inalteradas (R2, domínio,
  `TICKET_INTAKE_KEY`, outbox sem consumidor, sem CI).
- **Etapa 3 concluída (20/10/2026):** release **0.3.0** assinada (Ed25519, **168 arquivos**, tree
  `8757a04ed013ff3425f69837af402007b1a9c1f27a0c07154dde64dfc85a9c10`, 20/10/2026 23:04:14 −03:00,
  Worker `cf468e3f-7a2f-4b06-96c2-948e6b38243e`). Entrega: solicitação de **item fora do catálogo**
  por descrição livre, com aviso de cadastro durante o processo ou no recebimento, atalho na busca
  sem resultado, badge no detalhe e cadastro rápido já existente no recebimento. `npm run check`
  **169/169 em 18 arquivos**, typecheck, lint, contrato de API, build e verificação de assinatura.
- **Etapa 2 concluída (20/10/2026):** release **0.2.0** assinada (Ed25519, **168 arquivos**, tree
  `c19025940127c05cbb4bf172a706868a306e983694df7a5d183034a6a4e121f7`, 20/10/2026 21:47:54 −03:00,
  Worker `ab266118-20a8-4fc5-a0bd-c245a79c9462`). Entrega: fluxo corporativo de compras v2
  (gestor → direção → compras → cotação → adjudicação item a item → pedido por fornecedor →
  recebimento), caminho direto a compras com devolução à direção ou compra direta, centros de custo,
  orçamento e conta contábil, perfis `operations_director`/`purchasing_manager`, permissões de 48
  para 52, outbox transacional idempotente e intake ServiceNow autenticado. Migration `0019`
  aplicada no D1 local e remoto (backup lógico e bookmark registrados). `npm run check`
  **168/168 em 18 arquivos**. UI com fila por perfil, progresso e identidade CorpServices Group.
  Docs `docs/COMPRAS.md`, `docs/INTEGRACOES.md` e README de handoff. Limitações conhecidas: R2
  desativado, sem domínio/Access, `TICKET_INTAKE_KEY` ausente em produção, outbox sem consumidor
  NetSuite/ServiceNow e sem CI dedicada.
- **Etapa 1 encerrada (20/10/2026):** release **0.1.2** assinado (Ed25519, **160 arquivos**, tree
  `7e4433f6448566ae5bf6f0df97d03ec0d0fe14fbbc839e9f332745609d1ae13c`, 01:31:40 −03:00, Worker
  `14b4a87b-ec15-4b70-8175-f55ef6943a6f`). Auditoria completa de bugs, falhas e vulnerabilidades:
  **12 achados corrigidos**, nenhum crítico/alto aberto; `npm run check` **162/162 em 17 arquivos**;
  `npm audit` 0; produção com CSP/HSTS/Origin guard e login exibindo **CorpServices Group**.
  Relatório em `docs/SEGURANCA-AUDITORIA-2026-10-20.md`; política em `docs/VERSIONAMENTO.md`;
  histórico em `CHANGELOG.md`. **Toda alteração futura sobe a versão.**
- **Histórico (18/10/2026):** **FASES 1–4 concluídas** — especificação transformada em plano,
  plataforma implementada por completo, **validada localmente ponta a ponta** e com os defeitos do
  primeiro uso real corrigidos e reverificados (P-07 rota do inventário; P-08 interface de anexos).
  Auditoria de aderência ao PROMPT MESTRE concluída — relatório em `memory/AUDITORIA-2026-10-17.md`.
  2 itens P1 encontrados e **resolvidos** (P-10 relatório inventory-variances 500; P-11 sem UI de
  gestão de estrutura). **Pós-entrega (17/10/2026, uso real):** P-12 corrigido — painel vazava
  dados globais para usuários operacionais (LGPD); **P-13 feito** — cadastro rápido de produto no
  recebimento com alerta de cadastro incompleto; **P-15/P-16 resolvidos** — menu lateral fixo e
  polimentos do vídeo do usuário (2ª rodada); **P-17 resolvido** — `partial()` do zod v4 reaplicava
  defaults em PATCH (categorias de chamado, prioridade de chamado/OS), com 3 regressões cobertas.
  **F-17 FEITO (17/10/2026):** Central de Suporte — canal público `/suporte` (redefinição de senha +
  ajuda, sem sessão, com link na tela de login), acompanhamento por token (conversa + posição
  discreta na fila), `/ajuda` interno (central de ajuda, meus pedidos, fila, conteúdo, e-mails),
  artigos/informativos, notificações internas e fila de e-mails (provedor pendente — F-13; resolvido
  depois em D-20/D-21);
  migration `0008`. **F-18 FEITO (18/10/2026):** Configurações reorganizadas (o grupo "Gestão" saiu
  da barra lateral; Catálogo, Estrutura, Relatórios, Auditoria e Usuários agora dentro de
  Configurações, com URLs preservadas e menu por seção) + **5 temas** (Clássico, Corporativo,
  Noturno, Violeta, Âmbar) com padrão do sistema (`settings['ui.theme']`, seção "Aparência") e
  escolha pessoal (`users.theme`, "Meu perfil"; "Tema do sistema" = sem override); migration `0009`.
  Complementos restantes em `memory/PLANO-COMPLEMENTOS.md` (F-01..F-19). Pipeline completo verde
  (typecheck real, lint, check:api 50×113, **134/134 testes**, build) à época do F-13.
  **F-13 ATIVADO (18/10/2026):** envio de e-mail real pelo provedor `gmail` (SMTP
   direto com senha de app; D-21) — 4 e-mails entregues de verdade na conta do usuário.
   **F-19 FEITO (18/10/2026):** anexos no chat de suporte (print/PDF/documento) via **Cloudflare R2**
   (binding `ATTACHMENTS`) com metadados no D1 — padrão 20 MB por arquivo configurável, token anônimo
   com regras restritas (5 MB/3 arquivos), download por sessão ou token, remoção com auditoria e
   BLOBs antigos do D1 intactos; migration `0012`; `14-support-attachments.spec.ts` (6 testes);
   verificação visual real; capturas `ux-shots/f19-*.png`; pipeline verde **134/134** (14 arquivos).
   **F-09 FEITO (18/10/2026):** checklist de execução na OS — técnico e gestor criam as etapas,
   marcam/desmarcam, anexam **foto por etapa** e removem o que não usam mais; rastro na linha do
   tempo (`work_order_events.type = 'checklist'`) e na auditoria; migration `0013`;
   `06-workorders.spec.ts` +7 testes; pipeline verde **141/141**; verificação visual real (técnico
   Diego Rocha e gestora Ana Souza); capturas `ux-shots/checklist-*.png`; decisão em D-22.
   **Regra de obrigatoriedade (decisão do usuário, 18/10/2026):** checklist criado pelo gerente de
   facilities bloqueia a conclusão da OS até ser totalmente preenchido (etapas do próprio técnico
   ou de admin continuam opcionais) — validado no servidor (409) e antecipado na UI; teste de
   aceite no navegador re-executado em 18/10 (`ux-shots/aceite-*.png`).
   **F-20 fase 1 FEITO (18/10/2026):** interfaces por perfil — painel inicial e menu próprios para o
   técnico ("Meu dia": suas ordens com pendências obrigatórias em destaque, meus chamados, ações
   rápidas), o solicitante ("Meus serviços": meus chamados + "Abrir chamado" direto), o gestor
   (visão geral + fila de aprovação de compras + ordens travadas pelo checklist do gestor) e o
   admin (visão geral + atalhos do sistema); tudo na mesma API do painel com escopo por
   permissão/identidade (herança do P-12); fase 2 (comprador/estoquista/limpeza/recepção) pendente;
   decisão em D-23; pipeline verde 141/141; capturas `ux-shots/perfil-*.png`.
   **F-11 FEITO (18/10/2026):** busca aproximada de produto em **todos** os pontos de seleção
   (consumo, movimentações de estoque, material de OS/chamado, itens de compra e filtros dos
   relatórios) — filtra enquanto digita, entende trecho do nome/SKU, **sem acento** e com termos em
   qualquer ordem (`ProductPicker` + `src/worker/search.ts`, sem coluna nova); junto, o **módulo de
   estoque ficou restrito a admin/gerente/estoquista** (migration `0014` remove
   `stock.view`/`stock.replenish` de comprador/técnico/limpeza/recepção; menu e rota somem por
   permissão; técnico lança material pela OS); decisão em D-24; pipeline verde **143/143**;
   verificação visual (admin, comprador, técnico e mobile); capturas `ux-shots/produto-busca-*.png`.
   **F-20 fase 2 + F-16 FEITOS (18/10/2026):** painéis e menus por perfil para **comprador**
   (fila de aprovação/andamento/a receber + cartões "Pedidos para registrar" e "Pedidos a
   receber" + alerta de cadastro incompleto), **estoquista** (saldos, mínimo, consumo e
   inventários + movimentações e itens críticos), **limpeza/liderança** (consumo, chamados;
   inventário só para o líder) e **recepção** (meus chamados); menus próprios em `layout.tsx` e
   `purchases.awaitingOrder`/`toReceive` no resumo, com gate por permissão. Junto: **F-16** —
   seletores exibem `Local — Unidade` via helper `locationLabel` (`src/shared/locations.ts`, sem
   coluna nova). Pipeline verde **146/146** (15 arquivos, incluindo `15-locations.spec.ts` e o
   teste de perfil fase 2); `check:api` 50×115; verificação visual dos 5 perfis + mobile;
   capturas `ux-shots/f20-2-*.png` e `ux-shots/f16-local-unidade.png`; decisões em D-25..D-29.
   **Ajustes dos perfis operacionais (19/10/2026):** liderança/equipe de limpeza e recepção
   **abrem chamados de manutenção** (já tinham `tickets.create` — requisito coberto por teste de
   regressão e verificação real: `TCK-2026-000004` pela liderança e `TCK-2026-000005` pela
   recepção) e a **recepção passou a lançar o consumo do posto** (migration `0015`:
   `consumption.view`/`consumption.create` para `role_reception`, estoque segue restrito; item
   "Consumo" no menu, ação "Registrar consumo" e indicador "Consumo (30 dias)" no painel;
   lançamento real `CON-2026-000002` com baixa de estoque); decisão em D-30.
   **F-01/F-02 FEITOS (19/10/2026 — D-31):** compras com **divisão item a item** (compra direta ×
   cotação, definida na análise do gestor — coluna `purchase_mode`, migration `0016`) e **ciclo de
   cotação por propostas de fornecedor com valor por item** (tabelas `purchase_quotes`/
   `purchase_quote_items`; status novos "Em cotação" → "Cotação retornada" → "Cotação aprovada");
   o comprador registra/atualiza propostas e devolve, o gestor aprova a vencedora (demais viram
   "Não escolhida") ou recusa, e o **pedido nasce com o fornecedor da proposta aprovada e o preço
   cotado herdado**; ordenar durante a cotação é bloqueado. Pipeline verde **148/148** (15 arquivos),
   `check:api` 50×119; verificação visual real (`SC-2026-000004` com `COT-2026-000001`/`0002` e
   pedido a R$ 11,80 herdado); capturas `ux-shots/f02-*.png`.
   **F-03..F-06 FEITOS (19/10/2026 — D-32):** compras fechadas — **linha do tempo** da solicitação
   derivada do `audit_log` (sem tabela nova; eventos de solicitação, propostas e recebimentos com
   código/fornecedor/nota), **uso direto no recebimento** (checkbox por item + justificativa única
   ≥5 caracteres; entrada **e** saída no mesmo lote no livro-razão, idempotente, sem criar registro
   de consumo formal), **relatório de compras ampliado** (cotações por situação, pedidos por
   fornecedor e "Ciclo das solicitações" com filtro de situação; exportação com modo, cotação
   aprovada, referência, valor total e último recebimento). Junto: **P-19** corrigido — filtros de
   período com data do calendário escondiam o próprio dia (normalização no servidor por
   `normalizeRangeBound` + conversão no cliente por `dayRangeParams`). Pipeline verde **151/151**
   (15 arquivos; +3 cenários), `check:api` 50×119; verificação real no navegador (linha do tempo da
   `SC-2026-000004`, recebimento `REC-2026-000004` com café em uso direto e validação visível,
   relatório mostrando o dia de hoje com filtro 2/0/2); capturas `ux-shots/f05-1-timeline.png`,
   `f06-1-recebimento-uso-direto.png` e `f03-f04-relatorios-compras.png`.
    **F-07/F-08 FEITOS (19/10/2026 — D-33):** **foto por câmera na execução** — o checklist da OS
    ganhou o diálogo de câmera (`getUserMedia` + quadro para JPEG no canvas,
    `src/client/lib/camera.tsx`) e perdeu o seletor de arquivo; horário da captura no nome do arquivo
    e no registro do anexo; permissão negada/sem câmera mostram orientação clara. **Documento em
    chamado/OS restrito à gestão** — nova permissão `attachments.documents` (migration `0017`; admin
    e gerente): o servidor recusa (403) anexo não-imagem em `ticket`/`work_order`/
    `work_order_checklist_item` para os demais, imagem continua livre (evidência de campo); o card de
    anexos do chamado mostra "Anexar foto" (técnico) ou "Anexar arquivo" (gestão); catálogo com
    **48 permissões**. Pipeline verde **152/152** (15 arquivos; +1 cenário), `check:api` 50×119;
    verificação real (câmera simulada com `canvas.captureStream`: JPEG 640×480 gravado e conferido;
    as duas faces do card de anexos); capturas `ux-shots/f07-*.png` e `f08-*.png`.
   **F-10 FEITO (19/10/2026 — D-34):** **OS filha** — vínculo `parent_work_order_id` (migration
   `0018`) definido na criação (pai inexistente → 404, pai cancelada → 409); árvore pai/filha na
   tela da OS (link para a pai, lista de filhas com situação/responsável e "Abrir OS filha" com
   local herdado) **só para a visão de gestão** (`facilities_manager`/`admin`, mesmo critério do
   painel — o servidor devolve os campos neutros para os demais); linha do tempo registra a origem
   e a auditoria guarda o vínculo. Pipeline verde **153/153** (15 arquivos; +1 cenário),
   `check:api` 50×119; verificação real (OS-2026-000008 criada a partir da OS-2026-000007; técnico
   sem o card); capturas `ux-shots/f10-*.png`.
   **F-14 FEITO (19/10/2026 — D-35):** **usabilidade da estrutura** — a aba **Locais** ganhou
   **árvore visual como visão padrão** (seletor Árvore|Tabela; expandir/recolher; ações no nó com
   "+ Sublocal" e pai pré-selecionado) e o diálogo de local ficou enxuto (Código/Observações sob
   "Mais opções"); o filtro "Todos os pais" (auto-referente) foi removido — as funções seguem
   (filtro por unidade, tabela completa, edição, desativação, criação). Sem mudança de API/banco
   (nenhum teste novo; pipeline segue **153/153**, `check:api` 50×119); verificação real (Palco e
   Camarim criados pela tela em dois níveis; collapse/expand; "Mais opções"); capturas
   `ux-shots/f14-*.png`. Pendente: aceite do usuário da nova UX.
    **Plano de complementos fechado** (F-01 a F-20 resolvidos).
    **FASE DE IDENTIDADE VISUAL APLICADA (19/10/2026 — D-36/D-37/D-38):** a marca do cliente foi processada e
    aplicada — **logo** no menu lateral e no cartão do login (variante clara no tema Noturno, por um
    hook único de tema efetivo), **papel de parede** do login (foto da operação + véu escuro),
    **favicon/Apple touch**, **tela de abertura** (HTML: logo + spinner, com `prefers-reduced-motion`)
    e **capa no topo de todas as homes por perfil** (desktop + variante mobile via `<picture>`).
    **D-37 (correção do logo):** o logo foi **reconstruído do original de alta resolução**
    (`branding/logo.png`, 2752×1536) por extração **geométrica** em canvas (fundo transparente real);
    o anterior **sumia no tema Noturno** (círculo preto sobre superfície escura). **D-38 (correção do
    usuário):** a **bolinha laranja foi removida** — ela não existe no mestre vetorial
    (`branding/logo.svg`, verificado pixel a pixel) e só aparecia nos exports/mockups e na arte da
    capa; o logo, o favicon e a capa foram refeitos sem o acento. Assets finais: `logo.webp` (claro) e
    `logo-dark.webp` (invertido: círculo branco, "Corp" preto), 32 KB cada, mais favicon,
    Apple touch, `login-bg.webp`, `cover.webp` e `cover-mobile.webp` (7 arquivos, ~300 KB); o
    `logo.svg` saiu do build (o original segue em `branding/`). Pipeline verde **153/153** (15
    arquivos), `check:api` 50×119, typecheck/lint/build; verificação real no navegador (login, home
    desktop, home em 390 px, tema Noturno com o logo legível); capturas `ux-shots/vi-*.png`.
    **Falta:** ~~refinar ícones internos, motion~~ **FEITO (20/10/2026 — D-40):** ícones literais
    (`←`, `✕`, `▸/▾`) substituídos pelo conjunto interno; movimento curto em diálogo, gaveta,
    menus e toasts, com `prefers-reduced-motion`; validado no navegador real. Aceite visual considerado no fechamento da etapa 1 (20/10/2026).
   **Chat (20/10/2026 — D-41):** mensagem otimista nos dois fluxos (bolha aparece antes do POST,
   com "enviando", e é reconciliada por id), painel `ChatThread` com bolhas/avatar/horário,
   separadores de dia, rolagem própria e composer com Enter/anexos; releitura a cada 20 s nos dois
   lados. Validado no Playwright com POST desacelerado em 1,5 s (sem duplicata) e em 390×844.
   Aceite visual do chat considerado no fechamento da etapa 1.
   **PUBLICADO (20/10/2026 — D-39):** repositório **privado** `Allanlugui/facil` no GitHub
   (branch `main`, commit `4c878a8`, 3 commits, push sincronizado), Worker `facil` no Cloudflare e
   D1 remoto `facil-db` (`10365b4d-7ed0-4e8e-8aba-65ebf354cb25`, ENAM) com as **18 migrations** e
   instalação inicial concluída. URL: **https://facil.cf-pilot-disposable.workers.dev** (`workers.dev`; sem
   domínio próprio ainda). Release **0.1.2** assinado (Ed25519, **160 arquivos**, tree
   `7e4433f6448566ae5bf6f0df97d03ec0d0fe14fbbc839e9f332745609d1ae13c`, 20/10/2026 01:31:40 −03:00 —
   fechamento da etapa 1 com auditoria de autorização, anexos e endurecimento; Worker version
   `14b4a87b-ec15-4b70-8175-f55ef6943a6f`); `/api/health` devolve o bloco `release`,
   `/build-info.json` é público e os cabeçalhos `X-Facil-Author/Release/Signed-At/Tree-Sha256`
   carregam a assinatura. **R2 não habilitado** na conta: o binding ficou comentado em
   `wrangler.jsonc`, os anexos do suporte respondem **503 `R2_UNAVAILABLE`** (chamados/OS usam D1)
   e os testes usam bucket simulado no Miniflare. **Instalação inicial concluída**
   (`needsSetup: false`): o admin **Allan Lima** foi criado pelo titular; o sistema não expõe CPF
   nem e-mail do autor.
   Deploy: **EXECUTADO** (D-10 concluída); o guia da TI está em `docs/IMPLANTACAO.md`.

## Stack em execução (VALIDADO)

| Camada | Escolha | Evidência |
|---|---|---|
| Runtime | Cloudflare Workers (`compatibility_date 2026-10-01`, `nodejs_compat`) | `wrangler dev` + `wrangler deploy --dry-run` |
| API | Hono 4 + Zod 4 | `npx tsc --noEmit` limpo; 162 testes |
| Banco | D1 (SQLite) + migrations `0001`–`0018` | `wrangler d1 execute` local |
| Cliente | React 19 + Vite 7 + Tailwind v4 + React Router 7 | `vite build` (chunks por página) |
| Auth | PBKDF2-SHA256 (WebCrypto, 100k) + token opaco em D1 + cookie HttpOnly | testes 01-auth + smoke |
| Testes | vitest 5.0.5 + `@cloudflare/vitest-plugin` (D1 isolado por spec) | 17 arquivos, 162/162 |

## O que existe hoje (verificado em 17/10/2026)

| Item | Estado real |
|---|---|
| Código-fonte | `src/worker` (17 módulos de rota), `src/shared`, `src/client` (24 rotas) |
| Banco | migrations `0001_schema` → `0018_work_order_parent` aplicadas no D1 local (+ bucket R2 `facil-attachments` simulado) |
| Testes | **162/162** em 17 spec files (última execução 20/10/2026; ~145 s) |
| Lint / typecheck | `eslint .` limpo; `tsc` **nos dois projetos** (script corrigido em 18/10 — antes era no-op; D-19) |
| Guard de rotas | `npm run check:api` — 50 caminhos do cliente × 119 rotas do worker (P-07) |
| Build | `vite build` conclui; asset principal 367 kB (116 kB gzip) + chunks por página |
| Smoke HTTP | `scripts/smoke.ps1` **11/11** em dois cenários: instalação existente e reset de fábrica |
| UI | Playwright desktop 1440×900 e mobile 390×844: **14 rotas sem overflow** e **sem mensagem de erro visível** (varredura de conteúdo após P-07) |
| Fluxo E2E real | movimentação pela interface → saldo/painel/auditoria; inventário criado e encerrado; anexo enviado → baixado (200) → removido |
| Seeds | `seeds/demo.sql` (catálogo + 6 usuários demo) e `seeds/reset.sql` (reset de fábrica) — ambos testados |
| Repositório Git | **PRIVADO no GitHub** (`Allanlugui/facil`, branch `main`, 3 commits, push sincronizado em 20/10/2026) — `node_modules/`, `dist/`, `.wrangler/` fora |
| Deploy | **PUBLICADO em 20/10/2026** - `https://facil.cf-pilot-disposable.workers.dev` (Worker `facil`, D1 remoto `facil-db`, release 0.1.2 assinado; instalação concluída, `needsSetup: false`) |
| Serena | projeto `Facil` ativo; onboarding completo (`core`, `tech_stack`, `suggested_commands`, `conventions`, `task_completion`) |

## Módulos implementados (todos com rota de API + tela + testes)

1. **Base:** setup inicial, login/logout, sessão com cookie, troca de senha obrigatória, perfil,
   usuários/perfis/permissões (com escopo por local), estrutura (unidades e locais hierárquicos),
   configurações (catálogo tipado com efeito real) e auditoria (somente leitura).
2. **Estoque:** catálogo (produtos, categorias, UMs, fornecedores), posição de saldo, lançamento e
   reversão de movimentações (motor único; saldo é derivado), inventário cíclico.
3. **Operação:** consumo (com reposição de água que não duplica dedução), chamados com anexos,
   ordens de serviço com materiais (motor compartilhado) e **checklist de execução do técnico
   (itens + foto por etapa — F-09)**, compras (requisição → aprovação com **divisão compra
   direta/cotação por item — F-01** → **propostas de fornecedor com valor por item e aprovação da
   vencedora — F-02** → pedido vinculado à proposta → recebimento com entrada de estoque),
   notificações e painel.
4. **Leitura:** relatórios (7 visões + exportação CSV) e exportação com BOM/`;` para Excel pt-BR.
5. **Suporte:** central de ajuda com artigos/informativos (também públicos), canal de redefinição
   de senha/ajuda com fila FIFO e conversa por token (público), **anexos nas conversas (print, PDF,
   documento) até 20 MB por arquivo via R2 — token anônimo com teto menor (F-19)**, atendimento
   interno com gestão de conteúdo, fila de e-mails (`support.manage` — perfil admin) e envio com
   provedor configurável — Resend, Brevo, **relay no Gmail via Apps Script** ou **Gmail por SMTP com
   senha de app** (custo zero, qualquer destinatário; D-20/D-21; guias em `docs/email-relay-gmail.md`
   e `docs/email-gmail-senha-app.md`; anexos em `docs/anexos-suporte.md`).

## Garantias estruturais validadas por teste

- Movimentos são a fonte de verdade; saldo só muda por movimentação; histórico imutável (reversão).
- Estoque negativo bloqueado por trigger de banco; permissões checadas no servidor (menor privilégio;
  ninguém concede privilégio que não possui).
- Idempotência: `request_key` único + replay explícito (`idempotentReplay`) contra envio duplicado.
- Consumo/recebimento/OS gravam tudo em `db.batch` (atômico); auditoria registra antes/depois.
- Fuso: timestamps gerados no backend; exibição em `America/Sao_Paulo` no cliente.

## Honestidade de estado

- **Deploy remoto: EXECUTADO (atualizado 23/10/2026).** Worker `facil` publicado em
  `https://facil.cf-pilot-disposable.workers.dev`, D1 remoto com 23 migrations
  (0023 Patrimônio aplicada em 23/10) e admin **Allan Lima** (`needsSetup:
  false`), release **0.7.5** assinada. Limitações reais: URL `workers.dev`
  (sem domínio próprio nem Cloudflare Access), **R2 LIGADO** (bucket
  `facil-attachments` ativo desde 23/10/2026; anexos de suporte funcionam;
  chamados/OS continuam no D1), **CI publicado mas não executável** (workflow
  ativo, execuções `startup_failure` por lock de billing da conta GitHub — ver
  pendência de billing), **consumidor do outbox publicado mas sem chaves** (`TICKET_INTAKE_KEY`
  / `SERVICENOW_INSTANCE_URL` não configuradas — pula silenciosamente),
  **captcha publicado mas desligado** (precisa de `captcha.enabled` e das chaves
  em Configurações).
- **Dados históricos (20/10/2026):** consulta somente leitura ao D1 de produção encontrou
  **0 linhas `settings.update`**, **0 anexos** e chaves `mail.*` vazias — não havia segredo
  histórico exposto em auditoria nem SVG armazenado. A rotação de credenciais de e-mail segue
  recomendada ao titular antes de configurar o envio real.
- _"Assinatura eletrônica"_ no produto significa autoria autenticada + trilha de auditoria; **não** é
  assinatura digital ICP-Brasil e nenhuma tela a apresenta como tal.
- ~~Aviso do wrangler "types out of date"~~ **Resolvido (18/10/2026):** `@types/node` instalado
  (dev) e `npm run types` regenerou `worker-configuration.d.ts` — agora com o binding
  `ATTACHMENTS: R2Bucket` — sem avisos; P-06 fechado.
- `package.json` não tem CI configurado; o deploy oficial é `npm run deploy` (sign + check + build +
  `wrangler deploy`); Workers Builds é opcional e está documentado em `docs/IMPLANTACAO.md`.

## Pendências

- ✅ **Auditoria de segurança (20/10/2026):** 12 achados corrigidos (escopo por local, autoridade
  de usuários, anexos por entidade, ações de chamado/OS, segredos, uploads e cabeçalhos), sem
  achado crítico/alto aberto. Relatório em `docs/SEGURANCA-AUDITORIA-2026-10-20.md`; regressões em
  `tests/16-security.spec.ts` e `tests/17-authorization.spec.ts`; pipeline **162/162**.
- ✅ **Etapa 1 encerrada (20/10/2026):** release **0.1.2**, commit `062ea85`, tags `v0.1.0`
  (histórica) e `v0.1.2`; política de versionamento em `docs/VERSIONAMENTO.md` e histórico em
  `CHANGELOG.md`. Toda alteração futura sobe a versão.
- ✅ **R2 habilitado (23/10/2026, release 0.7.1):** bucket `facil-attachments`
  criado, binding `ATTACHMENTS` ativo e verificado ponta a ponta em produção
  (upload + download íntegro no chat de suporte). Ver pendência equivalente em
  `TODO.md` (Fase 1 do plano de melhorias concluída).
- ⬜ **Opcionais do titular (dependem de credenciais/configuração):**
  - **Billing do GitHub:** CI do Actions bloqueado por lock de billing
    ("account is locked due to a billing issue"), mesmo com 0 minutos usados no
    plano Free. **Fallback ativo:** hook local `.githooks/pre-push` roda
    `typecheck + lint + check:api` antes de todo push (rápido; ver
    `memory/DEPLOY.md`). Destravar o Actions exigiria cartão/suporte; decisão do
    titular: seguir sem Actions.
  - **Integração outbox:** configurar secrets do Worker `TICKET_INTAKE_KEY` e
    `SERVICENOW_INSTANCE_URL` para o consumidor cron enviar eventos ao destino.
  - **Captcha:** configurar `captcha.enabled`, `captcha.site_key` e
    `captcha.secret_key` no painel de Configurações do sistema (Turnstile).
  - Domínio próprio/Cloudflare Access e aceite visual de melhorias futuras.
- ✅ **P-03, P-07, P-08, P-10, P-11 e P-12 resolvidos** (detalhes em `PROBLEMAS.md`): predecessor
  arquivado; rota do inventário corrigida + guard `npm run check:api`; anexos com interface
  completa; relatório de divergências; UI de estrutura; painel sem vazamento (LGPD).
- ✅ **P-13 feito:** cadastro rápido de produto no recebimento (nome apenas; alerta/notificação até
  completar o cadastro) — migration `0007`.
- ✅ **P-18 resolvido (18/10/2026):** pílulas de status padronizadas em todo o produto — o componente
  único `Badge` (`src/client/lib/ui.tsx`) recebeu `whitespace-nowrap`, largura por conteúdo,
  `py-1 px-2.5` e centralização interna; valia para as ~60 pílulas de 17 páginas (tabelas de
  movimentações, chamados, OS, compras, inventário, relatórios, configurações, catálogo, usuários,
  estrutura, auditoria, suporte). Verificação no navegador em desktop e mobile: 0 pílulas quebradas;
  capturas `ux-shots/pill-*.png`; pipeline verde **134/134**.
- ✅ **Revisão UX/UI completa (17/10/2026):** acentuação pt-BR em todo o produto (código, seeds,
  migrations e dados do banco demo), pluralização automática (~47 pontos), corretivas da revisão
  (P-14 links de notificação; "Olá"; "Desejada para" formatada; nome da empresa no settings) e
  limpeza do rastro de smoke no D1. Relatório: `memory/REVISAO-UX-2026-10-17.md`; capturas:
  `ux-shots/v2-*.png`. Pipeline verde após tudo (109/109).
- ✅ **Pós-revisão (vídeo do usuário, 2ª rodada, 17/10/2026):** **P-15** menu lateral fixo (shell com
  rolagem interna; rodapé "empresa · fuso" sempre visível) e **P-16** setas de rolagem fantasma nas
  abas + rótulos "De/Até" na Auditoria. Capturas `ux-shots/v3-*.png`; pipeline verde (109/109).
- ✅ **F-09 (FEITO 18/10/2026 — D-22):** checklist de execução na OS — o técnico (e o gestor) cria
  as etapas, marca/desmarca e anexa foto por etapa; fotos pelo módulo de anexos
  (`work_order_checklist_item`), rastro na linha do tempo + auditoria, aviso ao responsável quando
  outra pessoa adiciona item; migration `0013`; `06-workorders.spec.ts` +7 testes; pipeline
  **141/141**; capturas `ux-shots/checklist-*.png`. **Regra do usuário (18/10):** checklist criado
  pelo gerente de facilities é obrigatório — a conclusão da OS fica bloqueada (409) até marcar todas
  as etapas dele; etapas do próprio técnico ou de admin continuam opcionais.
- ✅ **Plano de complementos fechado (19/10/2026)** — F-01..F-20 resolvidos em `memory/PLANO-COMPLEMENTOS.md`
  (compras completas, foto por câmera, anexos por gestores, OS filha, árvore de estrutura, trilha
  mantida como assinatura). Último item funcional: **F-14 (D-35)**. As 3 decisões antigas do plano
  estão resolvidas: cotação (D-26), assinatura (D-27, manter trilha) e captcha (D-15, camada final).
  **Concluído depois:** fase visual (D-40), chat (D-41), deploy (D-39) e auditoria/fechamento da
  etapa 1 na release **0.1.2** (20/10/2026).
- ✅ **F-13 (FEITO E ATIVADO 18/10/2026 — D-20 relay / D-21 gmail):** envio para qualquer e-mail sem
  custo e sem domínio. Duas vias: Web App do Apps Script (`docs/email-relay-gmail.md`;
  `tests/12-mail-relay`) e **SMTP direto com senha de app** (`docs/email-gmail-senha-app.md`;
  `tests/13-smtp`). **Via ativa na conta do usuário: `gmail`** — 4 e-mails reais entregues em
  18/10 (teste + SUP-2026-000002); status "Enviado" confirmado no banco. Observações: `sent` =
  servidor aceitou (devolução chega depois na caixa do remetente); avisos internos para endereços
  falsos (`admin@facil.local`) precisam virar e-mails reais no deploy; senha de app rotacionável em
  `myaccount.google.com` (atualizar `mail.gmail_app_password`).
- ✅ **F-19 (FEITO 18/10/2026 — D-18):** anexos no chat de suporte (print/PDF/documento) até **20 MB
  por arquivo configurável** (`attachments.max_bytes`, catálogo agora até 50 MB), **binário no R2**
  (`facil-attachments`, binding `ATTACHMENTS`; simulado no dev/testes) e metadados no D1; upload por
  token anônimo com teto próprio (5 MB / 3 arquivos / tipos reduzidos); download por sessão ou token;
  remoção só pelo staff com auditoria; BLOBs antigos do D1 intactos; migration `0012`;
  `14-support-attachments.spec.ts` (6 testes); capturas `ux-shots/f19-*.png`; guia
  `docs/anexos-suporte.md`. Pipeline verde **134/134** (14 arquivos).
- 🧪 **Nota local (18/10/2026):** conta de verificação `qa.admin@demo.local` (admin, senha
  `Demo@Facil2026`) criada só no D1 local para a verificação visual da F-18 — removível a qualquer
  momento. A senha de `admin@facil.local` foi alterada em uso real (não corresponde mais a
  `FacilDev#2026`). A linha "Relay respondeu 404…" na caixa de saída do demo é rastro explicado da
  verificação da F-13 (URL de teste inexistente). Linhas pendentes para `qa.admin@demo.local` /
  `admin@facil.local` depois da ativação do Gmail: **não reenviar** (endereços sem caixa postal;
  o Gmail aceita e devolve). **Verificação da F-19:** pedido de teste `SUP-2026-000003`
  ("Solicitante F-19") criado no D1 local com 1 anexo real no R2; os 8 e-mails dele ficaram
  **pendentes** (o envio foi desligado durante o teste e religado depois) — reenviar só se quiser
  receber os e-mails de teste.
- Git init + Worker Builds + `wrangler d1 create` + migrations remotas — aguarda credenciais/autorização.
- ~~P-06: instalar `@types/node`~~ **RESOLVIDO (18/10/2026)** — `@types/node` instalado (dev),
  `worker-configuration.d.ts` regenerado com `ATTACHMENTS: R2Bucket`.
- (Opcionais) anexos em ordens de serviço; remover registro antigo no Serena; CI no GitHub Actions.
