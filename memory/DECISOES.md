# DecisÃµes Arquiteturais: Facil

## D-01 â€” Caminhos canÃ´nicos em `D:\DEV`; `F:\DEV\memory` nÃ£o existe (16/10/2026) â€” VALIDADO

- **Contexto:** o protocolo de inicializaÃ§Ã£o afirma que a memÃ³ria global fica em `F:\DEV\memory` e
  alerta que `D:\dev\memory` "nÃ£o deve ser considerado correto automaticamente".
- **VerificaÃ§Ã£o:** `Test-Path 'F:\DEV\memory'` â†’ `False`. A mÃ¡quina possui apenas as unidades `C:`,
  `D:` e `E:`. `Test-Path 'D:\DEV\memory'` â†’ `True`. `D:\dev\memory` e `D:\DEV\memory` resolvem para
  o **mesmo** diretÃ³rio (o Windows Ã© case-insensitive). O `D:\DEV\criar-projeto.bat` define
  `set "GLOBAL_ROOT=D:\dev\memory"`, confirmando o caminho realmente configurado.
- **DecisÃ£o:** a raiz canÃ´nica do ecossistema Ã© `D:\DEV`. A memÃ³ria global reside em `D:\DEV\memory`
  e o conhecimento global deste projeto em `D:\DEV\memory\Facil\`. A referÃªncia a `F:\DEV\memory` no
  prompt de inicializaÃ§Ã£o Ã© **stale** e foi descartada.
- **Auditoria complementar:** a referÃªncia `F:` **nÃ£o existe em nenhum artefato do ambiente** â€”
  `criar-projeto.bat`, os dois `.txt` de protocolo (`Primeiro prompt...`, `PROMPT DE RETOMADA
  UNIVERSAL`), `~/.config/opencode/*` e `~/.agents/` usam `D:\dev\memory` ou nÃ£o citam caminho algum.
  Ou seja: a infraestrutura estÃ¡ consistente; o `F:` veio apenas no texto do prompt desta sessÃ£o.
- **Impacto:** nenhum arquivo global foi criado, movido ou alterado para "compensar" o caminho
  incorreto; nenhum artefato de protocolo foi editado; nenhum cÃ©rebro paralelo foi criado.
- **Causa raiz da referÃªncia:** em 14/10/2026 a unidade `F:\` foi migrada para `D:\` (ROBOCOPY;
  logs em `%TEMP%\opencode\migracao-f-d-*.log`). O `F:` do prompt Ã© texto **prÃ©-migraÃ§Ã£o**, nÃ£o uma
  configuraÃ§Ã£o atual. ApÃ³s a migraÃ§Ã£o, o caminho vÃ¡lido Ã© `D:\DEV\memory`.

## D-02 â€” `Facil` Ã© o projeto canÃ´nico desta iniciativa (16/10/2026) â€” VALIDADO

- **Contexto:** existem dois diretÃ³rios descrevendo o mesmo produto (Plataforma Unificada de GestÃ£o
  de Facilities):
  - `D:\DEV\Opencode\facilities-management` â€” bootstrap de **22:01:51**, abortado em `[2/5]` pelo bug
    do `.bat` (parÃªnteses nÃ£o escapados), concluÃ­do manualmente depois;
  - `D:\DEV\Opencode\Facil` â€” bootstrap de **22:36:22**, executado de `[1/5]` a `[5/5]` com sucesso,
    **depois** de o usuÃ¡rio corrigir o `.bat` (arquivo reescrito Ã s 22:17:53, com `^(` e `^)` nas
    linhas 284 e 287).
- **DecisÃ£o:** `Facil` Ã© o projeto canÃ´nico â€” Ã© o diretÃ³rio declarado oficialmente pelo usuÃ¡rio, o
  Ãºnico com bootstrap Ã­ntegro e o Ãºnico no `working directory` da sessÃ£o ativa.
  `facilities-management` Ã© um **predecessor superado**, mantido intacto (nada apagado ou movido).
- **MigraÃ§Ã£o de conhecimento:** o conhecimento de valor do predecessor foi absorvido neste projeto
  (D-01 acima, P-01 em `PROBLEMAS.md`, P-03, A-03 em `APRENDIZADOS.md`). Nenhum arquivo do
  predecessor foi copiado em massa.
- **PendÃªncia:** o destino do predecessor (arquivar ou remover) depende de decisÃ£o do usuÃ¡rio (P-03).

## D-03 â€” EstratÃ©gia de deploy decidida somente apÃ³s o PROMPT MESTRE (16/10/2026) â€” PLANEJADO

- **Contexto:** projeto novo; regra global = Cloudflare Workers + Workers Builds; nada existe (sem
  Git, sem `wrangler.toml`, sem integraÃ§Ã£o Cloudflare, sem URL).
- **DecisÃ£o:** nÃ£o criar infraestrutura de deploy antes de conhecer os requisitos. A stack (runtime,
  framework, banco, autenticaÃ§Ã£o, tarefas em segundo plano) serÃ¡ decidida na FASE 1 e, apenas se for
  compatÃ­vel, o deploy seguirÃ¡ Cloudflare Workers + Workers Builds. Cloudflare Pages nÃ£o substitui
  Workers sem justificativa tÃ©cnica documentada. Nada serÃ¡ publicado sem validaÃ§Ã£o e autorizaÃ§Ã£o
  explÃ­cita.
- **Impacto:** detalhamento em `DEPLOY.md`.

## D-04 â€” Stack: Workers + Hono + D1 + React (SPA Vite) (17/10/2026) â€” VALIDADO

- **Contexto:** PROMPT MESTRE exige aplicaÃ§Ã£o web pt-BR, banco relacional, autorizaÃ§Ã£o no backend,
  operaÃ§Ã£o em campo (mobile) e custo zero de serviÃ§os pagos.
- **DecisÃ£o:** Cloudflare Workers + Hono 4 (API) + D1/SQLite (banco) + React 19 + Vite 7 +
  Tailwind v4 + React Router 7 + Zod 4 (cliente), com testes em vitest 5 + `@cloudflare/vitest-plugin`
  (D1 isolado por spec).
- **EvidÃªncia:** 107/107 testes; typecheck limpo (worker e cliente); build; `wrangler deploy --dry-run`;
  smoke 11/11; verificaÃ§Ã£o visual desktop/mobile.
- **Motivo:** um Ãºnico runtime para API e assets (Workers), SQL relacional com integridade por trigger,
  deploy no padrÃ£o global do ecossistema sem serviÃ§o pago novo.

## D-05 â€” RejeiÃ§Ãµes documentadas: Next.js/OpenNext e Supabase (17/10/2026) â€” VALIDADO

- **Next.js via OpenNext:** adiciona camada de adaptaÃ§Ã£o e peso ao passo de build sem requisito do
  produto; a SPA com Vite cobre o caso (o produto Ã© um painel operacional autenticado, sem SEO).
- **Supabase (ou outro BaaS pago):** o PROMPT MESTRE proÃ­be novo serviÃ§o pago sem autorizaÃ§Ã£o e o
  projeto exige regras de negÃ³cio transacionais (motor de estoque) â€” mantidas no Worker + D1.
- **DivergÃªncias do `padroes-codigo.md`** (Next.js, ORM, multi-tenant) ficam registradas aqui em vez de
  silenciadas; as regras globais continuam sendo a referÃªncia geral.

## D-06 â€” Modelo de dados operacional (17/10/2026) â€” VALIDADO

- **Quantidades** em milÃ©simos inteiros (`*_milli`); a API traduz para decimal no limite HTTP.
- **Dinheiro** em centavos inteiros (`*_cents`); nunca ponto flutuante.
- **Datas** TEXT ISO-8601 **UTC geradas pelo backend**; conversÃ£o para `America/Sao_Paulo` sÃ³ na
  apresentaÃ§Ã£o (helper `format.ts` lÃª `company.timezone`).
- **`db.batch()` Ã© a primitiva de atomicidade** (D1 nÃ£o tem transaÃ§Ã£o interativa): gravaÃ§Ã£o de
  movimento + saldo + auditoria acontece em um Ãºnico batch.
- **Saldo Ã© derivado:** `stock` Ã© materializaÃ§Ã£o; `movements` Ã© a fonte de verdade; correÃ§Ã£o sÃ³ por
  reversÃ£o (histÃ³rico nunca Ã© editado/apagado).
- **Integridade no banco:** triggers impedem saldo negativo quando `stock.allow_negative=false`; o app
  faz prÃ©-checagem apenas para mensagem amigÃ¡vel e delega a decisÃ£o ao banco.

## D-07 â€” AutenticaÃ§Ã£o e autorizaÃ§Ã£o (17/10/2026) â€” VALIDADO

- **Senhas:** PBKDF2-SHA256 via WebCrypto, 100 000 iteraÃ§Ãµes, salt 16 bytes, 256 bits, base64 em
  colunas separadas (`password_hash`, `password_salt`, `password_iterations`).
- **SessÃ£o:** token opaco aleatÃ³rio (nÃ£o JWT) persistido em D1, entregue em cookie `HttpOnly` +
  `SameSite=Lax`; logout e troca de senha revogam sessÃµes; throttle de login (10 falhas/15 min).
- **AutorizaÃ§Ã£o:** matriz `role_permissions` aplicada por rota no servidor (`requirePermission`);
  `default deny`; ninguÃ©m concede privilÃ©gio que nÃ£o possui; telas escondem aÃ§Ãµes por UX, mas o
  servidor decide de novo (403 real testado).
- **"Assinatura eletrÃ´nica"** = autoria autenticada + trilha de auditoria (nunca apresentada como
  ICP-Brasil).

## D-08 â€” IdempotÃªncia contra envio duplicado (17/10/2026) â€” VALIDADO

- Toda submissÃ£o crÃ­tica aceita `request_key` Ãºnico (UNIQUE no banco). Duplicata â†’ falha de UNIQUE â†’
  rollback; se **todas** as chaves jÃ¡ existem, o servidor responde com `idempotentReplay: true` e o
  resultado anterior, em vez de duplicar o efeito.
- O cliente gera chaves `ui-<fluxo>-<uuid>` por tentativa de diÃ¡logo (cons, ticket-mat, wo-mat,
  receipt, movimento).

## D-09 â€” Arquitetura do cliente (17/10/2026) â€” VALIDADO

- SPA React Router com `createBrowserRouter`; **code-splitting por rota** (`React.lazy` + Suspense):
  login/setup nÃ£o baixam o sistema inteiro (bundle principal 362 kB / 114 kB gzip).
- Guardas (`RequireSession`, `RequireAnonymous`, `PermissionGate`, `AppShell`) sÃ£o **UX**: escondem
  telas impossÃ­veis e melhoram a navegaÃ§Ã£o; a autoridade continua no servidor.
- Um Ãºnico design system (`lib/ui.tsx`): Button, Field/Input/Select/Textarea, Card, Stat, Table,
  Tabs, Dialog, Badge, Dot, Alert, Toast, EmptyState, LoadingBlock, ErrorBlock, PageHeader.

## D-10 â€” Deploy permanece PLANEJADO (17/10/2026) â€” NÃƒO VALIDADO

- `wrangler.jsonc` estÃ¡ pronto (name `facil`, assets `dist/client` com `run_worker_first: ["/api/*"]`,
  binding D1 `DB`, `migrations_dir`), validado por `wrangler deploy --dry-run`.
- **Nada foi publicado:** nÃ£o hÃ¡ repositÃ³rio Git, conta Cloudflare, `database_id` real nem
  autorizaÃ§Ã£o explÃ­cita. Publicar exige: git init + commit, `wrangler d1 create facil-db`,
  substituir o placeholder, aplicar migrations remotas e conectar Workers Builds.

## D-11 â€” Seeds: demo e reset de fÃ¡brica (17/10/2026) â€” VALIDADO

- `seeds/demo.sql` insere apenas dados-mestres (estrutura, catÃ¡logo, fornecedores, 6 usuÃ¡rios demo com
  senha pÃºblica `Demo@Facil2026`), Ã© idempotente (`INSERT OR IGNORE`) e **nÃ£o** lanÃ§a saldo/movimento â€”
  entradas devem passar pelo motor real (compras/recebimento/ajuste) para manter movimento, saldo e
  auditoria coerentes.
- `seeds/reset.sql` apaga dados operacionais em ordem de FK e preserva referÃªncia das migrations
  (Ums, tipos, categorias, permissÃµes, perfis de sistema, settings) e zera `counters`.
- Ambos testados no D1 local: reset â†’ smoke (setup real) â†’ seed â†’ contagens conferidas.

## D-12 â€” Predecessor arquivado por decisÃ£o do usuÃ¡rio (17/10/2026) â€” VALIDADO

- **Contexto:** P-03 (dois diretÃ³rios do mesmo produto). O usuÃ¡rio decidiu **arquivar**.
- **AÃ§Ã£o executada:** `D:\DEV\Opencode\facilities-management` â†’ `D:\DEV\Opencode\_arquivo-facilities-management`
  (rename; conteÃºdo e timestamp de criaÃ§Ã£o preservados â€” 16/10/2026 22:01:51). Nada foi apagado.
- **PendÃªncia cosmÃ©tica:** o registro `facilities-management` no Serena ainda aponta para o caminho
  antigo (ferramenta `remove_project` nÃ£o exposta nesta sessÃ£o); remover pelo dashboard quando
  conveniente.

## D-13 â€” Guard de rotas clienteâ†”worker no pipeline (17/10/2026) â€” VALIDADO

- **Contexto:** P-07 (cliente chamava `/api/inventory`; o worker monta `/api/inventories`) escapou de
  107 testes verdes e da varredura visual porque os testes de API chamam os caminhos corretos por
  construÃ§Ã£o e a varredura media sÃ³ layout (overflow).
- **DecisÃ£o:** `scripts/check-api-paths.mjs` (`npm run check:api`, encadeado dentro de
  `npm run check`) cruza todo literal `/api/...` do cliente com os mounts + `router.*` do worker;
  qualquer divergÃªncia falha com exit 1. Teste negativo comprovou a detecÃ§Ã£o.
- **ConvenÃ§Ãµes associadas:** pÃ¡gina nova exige fluxo real pela UI (abrir â†’ agir â†’ conferir efeito),
  e a varredura visual passou a checar mensagem de erro visÃ­vel alÃ©m de overflow (A-09/A-10).

## D-14 â€” Central de Suporte: canais pÃºblico/interno, token e fila (17/10/2026) â€” VALIDADO

- **Contexto:** pedido do usuÃ¡rio (17/10/2026): redefiniÃ§Ã£o de senha acessÃ­vel da tela de login
  (nome, setor, matrÃ­cula + justificativa), resposta do administrador com fila; pÃ¡gina de suporte
  estilo blog (dicas de seguranÃ§a, informativos, FAQ) para logados; nÃ£o logados usam a pÃ¡gina
  pÃºblica + formulÃ¡rio de ajuda; cada mensagem tambÃ©m vira e-mail.
- **DecisÃ£o:** dois canais sobre o mesmo modelo (`support_requests` + `support_messages`): pÃºblico
  sem sessÃ£o (`/suporte`, `/suporte/acompanhar/:token`) e interno (`/ajuda`). O **token Ã© a
  credencial** do solicitante anÃ´nimo â€” sÃ³ o hash fica no banco; o token em claro Ã© devolvido uma
  Ãºnica vez na criaÃ§Ã£o. Fila FIFO com posiÃ§Ã£o **discreta** (badge sÃ³ enquanto `queued`). PermissÃ£o
  nova `support.manage` concedida **apenas ao perfil admin** (suporte = administrador/TI).
- **Anti-abuso prÃ©-captcha:** no mÃ¡ximo 3 pedidos abertos por e-mail e 80 mensagens por pedido;
  pedidos resolvidos bloqueiam novas mensagens (abrir novo pedido).
- **E-mails:** pedido, mensagem e mudanÃ§a de status entram em `email_outbox` (fila com entrega
  idempotente e adaptadores Resend/Brevo); sem provedor configurado ficam `pending`, visÃ­veis e
  reenviÃ¡veis na aba E-mails. Staffâ†’solicitante nÃ£o inclui o link de acompanhamento (sÃ³ hÃ¡ hash).
- **NotificaÃ§Ãµes internas:** para quem tem `support.manage` em pedido/mensagem nova e para o
  solicitante logado quando o staff responde (links para rotas vÃ¡lidas â€” liÃ§Ã£o P-14).
- **EvidÃªncia:** migration `0008_support.sql`; `tests/10-support.spec.ts` (7 testes); fluxo real no
  Playwright (anÃ´nimo â†’ pedido â†’ acompanhamento â†’ resposta do staff â†’ mudanÃ§a de status â†’ e-mails
  pendentes); pipeline verde (118/118); capturas `ux-shots/v4-*.png`. **Nada publicado.**

## D-15 â€” Captcha fica para a camada final, apÃ³s validar o processo (17/10/2026) â€” VALIDADO

- **Contexto:** decisÃ£o explÃ­cita do usuÃ¡rio nesta sessÃ£o: o captcha sÃ³ entra **depois** de o
  processo de suporte/redefiniÃ§Ã£o de senha estar 100% validado â€” Ã© a Ãºltima camada de seguranÃ§a e
  valerÃ¡ tambÃ©m para os logins.
- **DecisÃ£o:** nÃ£o implementar captcha agora. Enquanto isso, a proteÃ§Ã£o Ã© contenÃ§Ã£o no servidor
  (limite de pedidos abertos por e-mail, limite de mensagens por pedido, nada exposto sem token).
- **Impacto:** reavaliar quando o usuÃ¡rio validar o fluxo em uso real; a implementaÃ§Ã£o futura entra
  como camada isolada (sem tocar no modelo de dados).

## D-16 â€” Envio de e-mail por outbox + adaptador; provedor segue pendente (F-13) (17/10/2026) â€” VALIDADO (outbox) / SUPERADO em D-20 e D-21

- **DecisÃ£o:** e-mails nunca sÃ£o enviados "soltos" pelas rotas â€” tudo passa por `email_outbox`
  (pending/sent/failed) com entrega idempotente (`deliverOutbox`) e adaptadores jÃ¡ implementados
  para Resend e Brevo; configuraÃ§Ã£o em ConfiguraÃ§Ãµes (`mail.enabled`, `mail.provider`,
  `mail.api_key`, `mail.from`). Sem provedor configurado nada quebra: os e-mails ficam registrados
  e reenviÃ¡veis.
- **PendÃªncia do usuÃ¡rio (F-13):** ~~escolher provedor/domÃ­nio~~ **RESOLVIDO em 18/10/2026:** o
  provedor escolhido foi o Gmail da prÃ³pria conta (`relay` em D-20 e, na ativaÃ§Ã£o real, `gmail`
  por senha de app em D-21). O desenho da outbox deste registro permanece o vigente.

## D-17 â€” Temas (5 presets) e reorganizaÃ§Ã£o de ConfiguraÃ§Ãµes (F-18) (18/10/2026) â€” VALIDADO

- **Contexto:** pedido do usuÃ¡rio (18/10/2026): o grupo "GestÃ£o" da barra lateral confundia â€”
  CatÃ¡logo, Estrutura, RelatÃ³rios, Auditoria e UsuÃ¡rios passam a viver dentro de ConfiguraÃ§Ãµes,
  agrupados por Ã¡rea; e o sistema ganha **5 temas** com padrÃ£o definido pelo admin e escolha
  individual no perfil.
- **NavegaÃ§Ã£o:** a barra lateral fica com "OperaÃ§Ã£o" + "ConfiguraÃ§Ãµes"; **nenhuma URL muda**
  (`/catalogo`, `/estrutura`, `/relatorios`, `/auditoria`, `/usuarios` continuam vÃ¡lidas â€” sÃ³ saem
  do menu lateral). ConfiguraÃ§Ãµes ganha menu por seÃ§Ã£o (`/configuracoes/<secao>`: inicio, aparencia,
  geral, estoque, consumo, compras, suporte, anexos, categorias, administracao); o acesso continua
  por permissÃ£o (`anyOf` das permissÃµes de destino).
- **Modelo de tema:** `settings['ui.theme']` = padrÃ£o do sistema (admin, seÃ§Ã£o "AparÃªncia");
  `users.theme` = escolha pessoal (**NULL = seguir o sistema** â€” opÃ§Ã£o "Tema do sistema" no perfil).
  Lista fixa em `src/shared/themes.ts`: `classico, corporativo, escuro, violeta, ambar`.
- **ImplementaÃ§Ã£o:** cada tema Ã© um bloco `[data-theme=...]` de variÃ¡veis CSS em `styles.css`
  (paleta, fonte, cantos/raio, superfÃ­cies â€” `--color-surface`/`--color-overlay` substituem
  `bg-white`/overlays fixos); fontes via CDN do Google Fonts com fallback de sistema; o traÃ§o dos
  Ã­cones muda por regra escopada em `svg.theme-icon` (classe aplicada pelo helper `icon()`), para
  nÃ£o achatar Ã­cones com traÃ§o deliberado (ex.: Spinner). PrÃ©-pintura via `localStorage
  ['facil.theme']` evita "piscar" o tema errado no carregamento; o efeito da sessÃ£o sempre reaplica
  o valor efetivo vindo do servidor. Vale para o sistema inteiro, incluindo login e pÃ¡ginas pÃºblicas.
- **EvidÃªncia:** migration `0009_themes.sql` (`users.theme` + seed `ui.theme = 'classico'`);
  `PATCH /api/auth/preferences` (auditoria mÃ³dulo `profile`, aÃ§Ã£o `theme_update`, antes/depois;
  `theme: null` limpa o override); `tests/11-preferences.spec.ts` (3 testes); verificaÃ§Ã£o visual
  desktop 1440Ã—900 e mobile 390Ã—844 (login, sistema, prÃ©vias dos 5 temas, escuro e corporativo
  aplicados ao vivo, seÃ§Ãµes, somente-leitura); pipeline verde **121/121**.

## D-18 â€” Anexos grandes do suporte em Cloudflare R2 (F-19) (18/10/2026) â€” VALIDADO

- **DecisÃ£o do usuÃ¡rio:** armazenar os anexos das conversas de suporte (screenshot/PDF/documento,
  inclusive grandes) em **Cloudflare R2** (free tier aceito), com **metadados em D1**
  (`attachments`); anexos antigos gravados como BLOB no D1 continuam legÃ­veis e baixÃ¡veis.
- **Requisitos:** solicitante e administrador enviam arquivos pelo chat; padrÃ£o de **20 MB por
  arquivo, configurÃ¡vel** (`attachments.max_bytes` no catÃ¡logo de ConfiguraÃ§Ãµes â€” o limite antigo de
  400 KB existia por causa do D1); uploads **anÃ´nimos por token** seguem regras mais restritas
  (tamanho/tipo). Sem serviÃ§o pago novo; binding R2 funciona simulado no `wrangler dev`; nada Ã©
  publicado sem autorizaÃ§Ã£o (D-10).
- **ImplementaÃ§Ã£o (migration `0012_support_attachments.sql`):** a tabela `attachments` foi
  reconstruÃ­da (SQLite nÃ£o afrouxa `NOT NULL` por `ALTER`) para: `content BLOB` opcional,
  `uploaded_by` opcional (solicitante anÃ´nimo nÃ£o tem conta; `author_name` preserva quem enviou),
  colunas novas `storage` (`d1`/`r2`) e `r2_key`, com `CHECK (content IS NOT NULL OR r2_key IS NOT
  NULL)`. Linhas antigas continuam `storage='d1'` com o BLOB no banco.
- **Regras do upload:** sessÃ£o (staff ou solicitante logado) â€” atÃ© 10 arquivos por mensagem, teto de
  `attachments.max_bytes` por arquivo e por mensagem (padrÃ£o 20 MB; catÃ¡logo permite 10 KB a 50 MB);
  token (sem sessÃ£o) â€” atÃ© 3 arquivos e teto de **5 MB** por arquivo/mensagem, tipos reduzidos a
  imagem/PDF/texto. Teto de 40 anexos por pedido (anti-abuso). O binÃ¡rio sobe para o R2 **antes** do
  batch do D1; se o batch falhar, os objetos recÃ©m-gravados sÃ£o removidos (sem Ã³rfÃ£os).
- **Leitura:** `GET /api/support/attachments/:id` (sessÃ£o, exige acesso ao pedido) e
  `GET /api/support/track/:token/attachments/:id` (token) fazem streaming do R2 (ou do BLOB legado);
  a remoÃ§Ã£o (`DELETE /api/support/attachments/:id`, sÃ³ staff) apaga o objeto e a linha com auditoria
  `support.attachment.delete`. As rotas genÃ©ricas de anexo **recusam** `support_message` (passam a
  negar tambÃ©m qualquer tipo fora do mapa â€” antes o tipo desconhecido pulava a checagem de
  permissÃ£o na leitura).
- **EvidÃªncia:** `tests/14-support-attachments.spec.ts` (6 testes: fluxo dos dois lados, regras do
  anÃ´nimo, acesso/remoÃ§Ã£o, teto configurÃ¡vel, legado D1); verificaÃ§Ã£o real no navegador (pedido
  SUP-2026-000003: solicitante anexou print por token, staff respondeu com PDF, remoÃ§Ã£o auditada,
  bucket local com 1 blob restante); capturas `ux-shots/f19-*.png`; pipeline verde **134/134**
  (14 arquivos), `check:api` 50Ã—113, `wrangler deploy --dry-run` OK.

## D-19 â€” `typecheck` deixa de ser no-op; guard real dos dois projetos (18/10/2026) â€” VALIDADO

- **Contexto:** o `tsconfig.json` raiz Ã© solution-style (`files: []` + references); `tsc --noEmit`
  nÃ£o checava arquivo algum. Rodando os projetos diretamente apareceram 3 erros latentes do mÃ³dulo
  de suporte (tabela de artigos usando `PublicArticle` sem `published`; token possivelmente
  `undefined` em `support-public.tsx`).
- **DecisÃ£o:** `npm run typecheck` passa a rodar `tsc -p tsconfig.worker.json --noEmit` e
  `tsc -p tsconfig.client.json --noEmit`; os erros latentes foram corrigidos (`published: boolean`
  na interface `PublicArticle`, que a API sempre devolve; `match?.[1] ?? value` no link de
  acompanhamento).
- **PendÃªncia opcional:** `tests/**` fica fora de ambos os projetos (hoje coberto pelo eslint);
  um `tsconfig.tests.json` pode entrar depois.

## D-20 â€” Envio para qualquer e-mail via relay no Gmail, custo zero (F-13) (18/10/2026) â€” VALIDADO

- **DecisÃ£o do usuÃ¡rio:** sem provedor pago e sem domÃ­nio prÃ³prio. O Resend grÃ¡tis sem domÃ­nio sÃ³
  entrega no e-mail do dono da conta, entÃ£o a saÃ­da zero-custo escolhida foi usar a **prÃ³pria conta
  Gmail como remetente real** atravÃ©s de um **Web App do Google Apps Script** (relay HTTPS que chama
  `MailApp`). Guia passo a passo + cÃ³digo do script: `docs/email-relay-gmail.md`.
- **ImplementaÃ§Ã£o:** novo provedor `relay` na fila `email_outbox` (que jÃ¡ era o caminho Ãºnico de
  envio). ConfiguraÃ§Ãµes novas na seÃ§Ã£o "Suporte e e-mail": `mail.relay_url` (sÃ³ HTTPS â€” validado na
  gravaÃ§Ã£o) e `mail.relay_secret`; ambos aceitam vazio (canal desligado), como `mail.api_key`.
  O adaptador faz POST JSON `{ secret, to, subject, text, name }` e **sÃ³ marca `sent` com HTTP 2xx
  + `{"ok": true}`** â€” qualquer outra resposta vira `failed` com o motivo (nunca registra envio nÃ£o
  confirmado; ex.: pÃ¡gina de login HTML do Google = falha, nÃ£o sucesso silencioso).
- **Limites declarados:** Gmail comum ~100 destinatÃ¡rios/dia (Workspace ~1.500/dia); o remetente
  exibido Ã© `company.name` + a conta Google. Resend/Brevo continuam disponÃ­veis (trocar
  `mail.provider`) para quando houver domÃ­nio prÃ³prio, sem mudanÃ§a de cÃ³digo.
- **EvidÃªncia:** migration `0010_mail_relay.sql` (2 chaves novas); `src/worker/mailer.ts`;
  catÃ¡logo/validaÃ§Ã£o em `routes/settings.ts` (`assertHttpsUrl`); rÃ³tulos e avisos no cliente
  (`settings.tsx`, `support.tsx`); `tests/12-mail-relay.spec.ts` (3 testes: payload/entrega,
  envio imediato com relay configurado, falhas + recuperaÃ§Ã£o no reenvio). VerificaÃ§Ã£o real no
  navegador: configuraÃ§Ã£o pela UI, aviso "Enviando via relay", reenvio disparando chamada de saÃ­da
  real ao Google â†’ `Relay respondeu 404` registrado na coluna Erro; configuraÃ§Ãµes restauradas ao
  padrÃ£o. Pipeline verde **124/124** (12 arquivos).

## D-21 â€” Segunda via de envio zero-custo: `gmail` por SMTP com senha de app (F-13) (18/10/2026) â€” VALIDADO

- **Contexto/decisÃ£o:** o usuÃ¡rio ativou uma **senha de app** da prÃ³pria conta Gmail e pediu para
  usar essa via em vez do Apps Script. O Worker passa a falar **SMTP direto** com
  `smtp.gmail.com:465` (TLS implÃ­cito via `cloudflare:sockets`), autenticado com `mail.from` +
  `mail.gmail_app_password` â€” sem script do lado do Google. O provedor `relay` (D-20) permanece
  como alternativa; trocar `mail.provider` muda a via sem tocar no restante do sistema.
- **ImplementaÃ§Ã£o:** `src/worker/smtp.ts` (cliente SMTP mÃ­nimo: EHLO, AUTH PLAIN com fallback 334,
  MAIL FROM/RCPT TO/DATA/QUIT; mensagem RFC 5322 com cabeÃ§alhos acentuados em `=?UTF-8?B?â€¦?=` e
  corpo base64; timeout de 20 s; erro com o motivo do servidor â€” ex.: `535 Username and Password
  not accepted`); adaptador `gmail` em `mailer.ts`; chave nova `mail.gmail_app_password`
  (migration `0011_gmail_smtp`; aceita vazio = canal desligado; espaÃ§os colados sÃ£o ignorados).
  Guia: `docs/email-gmail-senha-app.md` (criar senha de app; ~500 destinatÃ¡rios/dia no Gmail comum).
- **SemÃ¢ntica de `sent`:** igual Ã  do relay â€” `sent` = servidor SMTP aceitou a mensagem (250 no fim
  do DATA). **DevoluÃ§Ãµes (bounce) acontecem depois e chegam na caixa do remetente**: o Gmail aceita
  atÃ© domÃ­nios inexistentes (observado com `admin@facil.local`) e devolve o aviso ao remetente. Em
  uso real, usuÃ¡rios internos precisam de **e-mail de verdade** para nÃ£o gerar devoluÃ§Ãµes.
- **EvidÃªncia:** sonda local (Node, temporÃ¡ria) autenticou 235 antes da implementaÃ§Ã£o;
  `tests/13-smtp.spec.ts` (4 testes de diÃ¡logo com socket simulado: sucesso completo, AUTH 535,
  queda do servidor, fallback 334); `08-settings.spec.ts` atualizado (nova chave; gmail
  aceito/limpo). Pipeline verde **128/128** (13 arquivos). VerificaÃ§Ã£o real: configuraÃ§Ã£o pela UI â†’
  4 e-mails **entregues de verdade** para `lima.atecnica@gmail.com` (1 de teste + os 3 do pedido
  real SUP-2026-000002); status "Enviado" confirmado no banco (`sent_at` preenchido, sem erro).
  Capturas `ux-shots/f13b-gmail-config.png` e `ux-shots/f13b-gmail-outbox.png`.
- **SeguranÃ§a:** a senha de app fica na tabela `settings` em texto (mesma superfÃ­cie de
  `mail.api_key`) e foi informada pelo usuÃ¡rio via chat â€” rotacionÃ¡vel a qualquer momento em
  `myaccount.google.com` â†’ Senhas de app (basta atualizar `mail.gmail_app_password`).

## D-22 â€” Checklist de execuÃ§Ã£o na OS: permissÃ£o, fotos e rastro (F-09) (18/10/2026) â€” VALIDADO

- **Contexto:** pedido original do usuÃ¡rio â€” o tÃ©cnico cria o prÃ³prio checklist na OS designada a
  ele, marca as atividades conforme executa e anexa fotos das etapas; o gestor de facilities tambÃ©m
  cria itens. Era o item F-09 do `PLANO-COMPLEMENTOS.md`.
- **Quem edita:** `workorders.execute` (tÃ©cnico, gestor e admin). **Nenhuma permissÃ£o nova** foi
  criada: o checklist Ã© parte da execuÃ§Ã£o da OS. Quem sÃ³ tem `workorders.view` vÃª, nÃ£o edita â€” o
  servidor responde 403 (ocultar botÃ£o nÃ£o Ã© controle de acesso). OS **cancelada** recusa item novo;
  a OS **concluÃ­da nÃ£o congela** o checklist, para permitir marcar etapas feitas antes de fechar.
- **Fotos:** reaproveitam o mÃ³dulo de anexos existente com
  `entity_type = 'work_order_checklist_item'` (D1, teto `attachments.max_bytes`) em vez de
  armazenamento prÃ³prio ou R2 â€” o volume Ã© pequeno e a leitura segue a regra da OS. Remover a etapa
  apaga as fotos dela no mesmo lote (sem Ã³rfÃ£o); remover apenas a foto continua exigindo ser quem
  enviou (ou admin), como no resto do sistema.
- **Rastro:** cada item criado/concluÃ­do/reaberto/removido grava evento na linha do tempo da OS
  (`work_order_events.type = 'checklist'`) e auditoria `work_order.checklist_*` com antes/depois; o
  detalhe da OS jÃ¡ devolve as fotos por item (uma requisiÃ§Ã£o sÃ³, sem N+1).
- **Aviso:** adicionar item na OS de outra pessoa notifica o responsÃ¡vel; o prÃ³prio tÃ©cnico nÃ£o Ã©
  notificado das prÃ³prias aÃ§Ãµes.
- **Alternativas descartadas:** tabela de anexos prÃ³pria (duplicaria download/permissÃ£o/remoÃ§Ã£o);
  R2 para as fotos (complexidade sem ganho â€” fotos de celular comprimidas cabem no teto do D1).
- **EvidÃªncia:** migration `0013_work_order_checklist.sql` (tabela + tipo de evento `checklist`);
  `POST/PATCH/DELETE /api/workorders/:id/checklist` em `workorders.ts`; card no detalhe da OS;
  `06-workorders.spec.ts` +7 testes; pipeline verde **141/141**; uso real no navegador (tÃ©cnico
  Diego Rocha e gestora Ana Souza); capturas `ux-shots/checklist-*.png`.
- **ObrigatÃ³rio (decisÃ£o do usuÃ¡rio, 18/10/2026):** se o checklist for criado pelo **gerente de
  facilities** (somente esse papel), o preenchimento Ã© obrigatÃ³rio â€” a `POST /:id/close` **bloqueia a
  conclusÃ£o** enquanto houver item do gerente pendente (409 com a lista de rÃ³tulos no `details`).
  Etapas do prÃ³prio tÃ©cnico ou de admin continuam **opcionais** e nÃ£o bloqueiam. O cliente mostra
  badge "ObrigatÃ³rio", aviso no card e o diÃ¡logo de conclusÃ£o desabilita o botÃ£o com a lista de
  pendÃªncias (UX adiantada; o servidor Ã© a barreira). O detalhe da OS retorna `createdByManager`
  por item (papel do criador via JOIN com `roles`).

## D-23 â€” Interfaces por perfil: painel inicial e menu prÃ³prios (F-20, fase 1) (18/10/2026) â€” VALIDADO

- **DecisÃ£o do usuÃ¡rio (18/10/2026):** cada perfil de acesso deve ter sua prÃ³pria interface.
  Escolhas registradas: (1) **painel inicial + menu por perfil** â€” sem identidade visual por perfil
  nesta fase (cores/selos ficam como opÃ§Ã£o futura); (2) **fase 1** = tÃ©cnico de manutenÃ§Ã£o,
  gerente de facilities, solicitante e administrador; comprador, estoquista, limpeza e recepÃ§Ã£o
  entram na fase 2 reaproveitando os mesmos componentes.
- **Arquitetura:** nada de aplicativos separados nem endpoints por perfil. O painel inicial Ã© um
  recorte do **mesmo** `GET /api/dashboard/summary`, com blocos adicionais estritamente escopados
  por permissÃ£o/identidade (heranÃ§a direta do P-12): `tickets.mine` Ã© sempre "em que eu participo"
  (nunca a fila global, mesmo com `view_all`), o recorte pessoal da OS exige `workorders.view` e
  filtra por `assignee_id`, a fila de aprovaÃ§Ã£o exige `purchases.approve` e as ordens travadas por
  checklist sÃ³ aparecem para gestÃ£o/admin (`roleCode` jÃ¡ existente na sessÃ£o â€” sem
  denormalizaÃ§Ã£o).
- **Cliente:** `dashboard.tsx` dividiu-se em `TechHome`, `RequesterHome` e `OverviewHome` (visÃ£o
  geral + extras de gestÃ£o + atalhos do admin); `layout.tsx` ganhou `navForRole` com seÃ§Ãµes
  renomeadas ("Meu dia", "Meus serviÃ§os") e ordem prÃ³pria por perfil; `/chamados?novo=1` abre o
  formulÃ¡rio direto (atalho do solicitante) e limpa o parÃ¢metro da URL.
- **Alternativas descartadas:** telas totalmente separadas por perfil (custo alto de construÃ§Ã£o e
  manutenÃ§Ã£o â€” avaliado com o usuÃ¡rio na decisÃ£o); denormalizar o papel do criador de item de
  checklist (jÃ¡ resolvido por JOIN em D-22 â€” o painel segue a mesma regra); um endpoint novo por
  perfil (duplicaria contagens e o escopo de seguranÃ§a).
- **EvidÃªncia:** `dashboard.ts` (blocos novos + guardas), `dashboard.tsx` (3 visÃµes), `layout.tsx`
  (`navForRole`), `tickets.tsx` (`?novo=1`); `09-reports.spec.ts` estendido (141/141 em 14
  arquivos); verificaÃ§Ã£o visual real com os 4 perfis (capturas `ux-shots/perfil-*.png`); dados de
  teste removidos do D1 ao final.

## D-24 â€” Busca aproximada na seleÃ§Ã£o de produto e estoque sÃ³ para os perfis responsÃ¡veis (F-11) (18/10/2026) â€” VALIDADO

- **DecisÃ£o do usuÃ¡rio (18/10/2026):** (1) todos os campos de seleÃ§Ã£o de produto passam a usar
  **busca com filtro enquanto digita** (aproximada â€” trecho do nome/SKU, sem acento, em qualquer
  ordem), porque o estoque terÃ¡ centenas de itens e menu suspenso nÃ£o escala; (2) o **controle de
  estoque** (menu, rota e API) fica visÃ­vel sÃ³ para **administraÃ§Ã£o, gerente de facilities e
  estoquista**; os demais perfis tÃªm apenas o que Ã© necessÃ¡rio (consumo, ordens/chamados) â€” sem
  exibir informaÃ§Ã£o alÃ©m do necessÃ¡rio por perfil.
- **Busca em SQLite sem extensÃ£o:** nada de coluna denormalizada nem migraÃ§Ã£o. A normalizaÃ§Ã£o (sem
  acentos, minÃºsculas) acontece dos dois lados do `LIKE`: em TS para o termo digitado e em SQL para
  a coluna, via cadeia de `replace()` gerada pelo **mesmo mapa de acentos** (`src/worker/search.ts`).
  Detalhe que importa: `lower()` do SQLite sÃ³ dobra A-Z â€” o mapa cobre acentos maiÃºsculos e
  minÃºsculos explicitamente; e cada termo vira um `AND` independente (ordem das palavras nÃ£o
  importa), com ordenaÃ§Ã£o por `instr()` do primeiro termo. A alternativa (coluna `search_text`
  mantida por cÃ³digo) foi descartada: exigiria migraÃ§Ã£o + backfill sem `unaccent` e qualquer
  caminho de escrita esquecido deixaria o produto "invisÃ­vel" na busca â€” falha silenciosa pior que
  a expressÃ£o mais pesada (irrelevante para centenas de linhas).
- **SeleÃ§Ã£o Ãºnica no cliente:** um componente (`ProductPicker`) substitui os 7 menus suspensos de
  produto (consumo, movimentaÃ§Ãµes, material de OS e de chamado, itens de compra, filtros dos
  relatÃ³rios de movimentaÃ§Ãµes e consumo), com `activeOnly` (movimentaÃ§Ãµes/relatÃ³rios aceitam itens
  desativados; consumo/compra sÃ³ ativos) e prÃ©-preenchimento da unidade na compra. O `Esc` fecha a
  lista **antes** do diÃ¡logo (stopPropagation), Enter escolhe o destacado e a busca Ã© debounced
  (250ms) com descarte de resposta obsoleta.
- **Escopo por permissÃ£o, nunca por botÃ£o escondido:** migration `0014_stock_profile_scope.sql`
  remove `stock.view`/`stock.replenish` de comprador, tÃ©cnico, lÃ­der de limpeza, colaborador da
  limpeza e recepÃ§Ã£o; o menu e a rota `/estoque` somem sozinhos (guarda de permissÃ£o) e a API
  responde 403 para chamadas diretas. O tÃ©cnico registra material pela OS
  (`workorders.material`, jÃ¡ existente) â€” o atalho do painel virou "LanÃ§ar material na ordem" â€”, o
  lÃ­der de limpeza mantÃ©m inventÃ¡rio e consumo, e a recepÃ§Ã£o mantÃ©m os chamados.
- **Alternativas descartadas:** esconder o item do menu sem mexer nas permissÃµes (aparÃªncia, nÃ£o
  seguranÃ§a); manter `stock.view` para o comprador (nÃ£o Ã© responsÃ¡vel pelo mÃ³dulo na definiÃ§Ã£o do
  usuÃ¡rio; a fila de compras e o catÃ¡logo bastam); autocomplete sÃ³ no cliente sobre a lista
  completa (nÃ£o escala e perde o acesso desativado/ordenaÃ§Ã£o).
- **EvidÃªncia:** `src/worker/search.ts`, `catalog.ts` (busca por termos + ordenaÃ§Ã£o),
  `product-picker.tsx`, `0014_stock_profile_scope.sql`; +2 testes em `02-stock.spec.ts` e
  `01-auth.spec.ts` reforÃ§ado (143/143); verificaÃ§Ã£o visual real (admin, comprador, tÃ©cnico,
  mobile 390px) com capturas `ux-shots/produto-busca-*.png` e
  `ux-shots/perfil-tecnico-sem-estoque.png`.

## D-25 â€” Escopo aprovado: fechar toda a funcionalidade antes da identidade visual (18/10/2026) â€” VALIDADO

- **DecisÃ£o do usuÃ¡rio (18/10/2026):** "fechar tudo" â€” concluir o backlog funcional planejado
  (compras F-01..F-06; OS F-07/F-08/F-10; estrutura F-14; rÃ¡pidas F-16 + F-20 fase 2) antes de
  iniciar a fase de identidade visual. Estimativa combinada: 5â€“7 sessÃµes de trabalho.
- **Por quÃª:** a identidade visual mexe em todas as telas; fazÃª-la antes de fechar as telas
  pendentes obrigaria a refazer peÃ§as visuais. Fechar o funcional primeiro deixa a identidade
  como Ãºltima camada, aplicada uma vez.
- **Regras mantidas:** imagens do usuÃ¡rio em `branding/` (o agente copia/renomeia/otimiza);
  pt-BR em toda a interface; nenhum serviÃ§o pago novo; **nada publicado** sem autorizaÃ§Ã£o (D-10).

## D-26 â€” CotaÃ§Ã£o com propostas de fornecedor, item a item (F-02) (18/10/2026) â€” DECIDIDO

- **DecisÃ£o do usuÃ¡rio (18/10/2026):** a cotaÃ§Ã£o registra **propostas de fornecedores com valor
  por item** (mÃ­nimo 1 proposta), o gestor **compara e aprova**, e o pedido nasce da proposta
  aprovada. NÃ£o basta sinalizar itens para cotar e devolver com observaÃ§Ãµes.
- **ConsequÃªncias tÃ©cnicas:** tabelas prÃ³prias de cotaÃ§Ã£o/proposta e itens (fornecedor + preÃ§o
  unitÃ¡rio por item, moeda em centavos), telas de registro/comparaÃ§Ã£o no detalhe da compra,
  transiÃ§Ã£o para "cotaÃ§Ã£o retornada / aguardando aprovaÃ§Ã£o" e depois pedido (`/order` jÃ¡ existe).
- **Impacto nos complementos:** F-03 (fornecedor na trilha) e F-04 (relatÃ³rio ampliado) passam a
  incluir a cotaÃ§Ã£o; F-05 (linha do tempo) ganha eventos de proposta/aprovaÃ§Ã£o.
- **Alternativa descartada:** apenas marcar itens para cotar e devolver com observaÃ§Ãµes â€” nÃ£o dÃ¡
  base de comparaÃ§Ã£o nem histÃ³rico de preÃ§o, que Ã© o motivo do pedido.

## D-27 â€” "Assinatura digital": manter a trilha de auditoria atual (F-15) (18/10/2026) â€” DECIDIDO

- **DecisÃ£o do usuÃ¡rio (18/10/2026):** manter a trilha atual â€” ator, data/hora, antes/depois por
  registro, linha do tempo por entidade e exportaÃ§Ã£o CSV. **Sem** hash encadeado por registro.
- **Por quÃª:** cobre a necessidade real (quem fez o quÃª, quando e com qual estado) sem o custo de
  integridade criptogrÃ¡fica encadeada. Reavaliar apenas se alguma auditoria externa exigir.

## D-28 â€” Identidade visual: capas no topo dos painÃ©is iniciais e no login (18/10/2026) â€” DECIDIDO

- **DecisÃ£o do usuÃ¡rio (18/10/2026):** usar imagens de capa **no topo dos painÃ©is iniciais** (home
  de cada perfil) e **na tela de login** (papel de parede). Telas internas ficam limpas, sem capa.
- **Escopo da fase (D-25 + `PLANO-IDENTIDADE-VISUAL.md`):** logotipo, fundo, imagens de
  inicializaÃ§Ã£o (splash), papel de parede do login, Ã­cones, transiÃ§Ãµes e animaÃ§Ãµes â€” sempre
  preservando os 5 temas (F-18) e respeitando `prefers-reduced-motion`.
- **PendÃªncia:** o usuÃ¡rio deposita as imagens em `branding/`; o plano mapeia cada slot (1â€“6).

## D-29 â€” F-20 fase 2 + F-16: painÃ©is por perfil restantes e rÃ³tulo de local (18/10/2026) â€” VALIDADO

- **PainÃ©is (F-20 fase 2):** dispatch por `roleCode` em `dashboard.tsx` â€” comprador (fila de
  aprovaÃ§Ã£o/andamento/a receber + dois cartÃµes de rotina: pedidos para registrar e pedidos a
  receber + alerta de produto com cadastro incompleto), estoquista (saldos, abaixo do mÃ­nimo,
  consumo e inventÃ¡rios + movimentaÃ§Ãµes e itens crÃ­ticos + aÃ§Ãµes), limpeza/lideranÃ§a (consumo da
  equipe, chamados, inventÃ¡rios sÃ³ para o lÃ­der + aÃ§Ãµes) e recepÃ§Ã£o (meus chamados, mesma base do
  solicitante). Blocos extraÃ­dos e reaproveitados (`RecentMovementsCard`, `LowStockCard`,
  `MineTicketsList`, `PurchaseListCard`) para nÃ£o duplicar markup entre perfis.
- **Servidor:** `/api/dashboard/summary` ganhou `purchases.awaitingOrder` (gate
  `PURCHASES_ORDER`; aprovadas/em cotaÃ§Ã£o/em compra) e `purchases.toReceive` (gate
  `PURCHASES_RECEIVE`; pedido realizado/parcialmente recebido), listas curtas (6) â€” o resumo nÃ£o
  muda de rota nem de permissÃ£o de bloco.
- **Menu (F-20):** `BUYER_NAV`, `STOCK_NAV`, `CLEANING_NAV` e `RECEPTION_NAV` em `layout.tsx`,
  com tÃ­tulos "Compras", "Estoque e suprimentos", "Limpeza" e "RecepÃ§Ã£o"; itens filtrados por
  permissÃ£o como sempre (limpeza sÃ³ vÃª InventÃ¡rio no perfil de lideranÃ§a).
- **F-16:** helper Ãºnico `locationLabel({ path, unitName })` em `src/shared/locations.ts` â†’
  `"${path} â€” ${unitName}"` (caminho do local nÃ£o inclui a unidade; `unitName` vem do
  `mapLocation`). Aplicado em 17 seletores/filtros de 8 pÃ¡ginas + filtro compartilhado dos
  relatÃ³rios; `unitName` vazio/nulo mantÃ©m sÃ³ o caminho.
- **Atalho de rotina:** `/compras?novo=1` abre o diÃ¡logo de solicitaÃ§Ã£o e limpa o parÃ¢metro,
  igual ao `/chamados?novo=1` â€” o botÃ£o de aÃ§Ã£o do painel leva direto ao formulÃ¡rio.
- **EvidÃªncia:** pipeline **146/146** em 15 arquivos (novo `15-locations.spec.ts` e teste de
  perfil fase 2 em `09-reports.spec.ts`), `check:api` 50Ã—115; verificaÃ§Ã£o visual dos 5 perfis
  (comprador, estoquista, limpeza, lideranÃ§a e recepÃ§Ã£o, alÃ©m da visÃ£o geral da gestÃ£o) com
  capturas `ux-shots/f20-2-*.png`, `ux-shots/f16-local-unidade.png` e mobile 390px.

## D-30 â€” RecepÃ§Ã£o tambÃ©m lanÃ§a o consumo do posto; limpeza e recepÃ§Ã£o abrem chamados de manutenÃ§Ã£o (19/10/2026) â€” VALIDADO

- **Pedido do usuÃ¡rio (19/10/2026):** (a) "Ã© muito importante que a lÃ­der de limpeza e a recepÃ§Ã£o
  consigam abrir chamados de manutenÃ§Ã£o"; (b) "a recepÃ§Ã£o consome itens do estoque tambÃ©m e a
  recepÃ§Ã£o precisa lanÃ§ar os itens utilizados".
- **Chamados (a):** `role_clean_lead`, `role_clean` e `role_reception` **jÃ¡ possuÃ­am**
  `tickets.create` â€” nenhuma mudanÃ§a de cÃ³digo; o requisito virou teste de regressÃ£o (lÃ­der e
  equipe criam chamado pela API no cenÃ¡rio de painel por perfil) e verificaÃ§Ã£o real
  (TCK-2026-000004 pela lideranÃ§a; TCK-2026-000005 pela recepÃ§Ã£o).
- **Consumo (b):** migration `0015_reception_consumption.sql` â€” `role_reception` recebe
  `consumption.view` + `consumption.create` (mesmas condiÃ§Ãµes da limpeza); o **controle de estoque
  segue restrito** a administraÃ§Ã£o/gestÃ£o/estoquista (D-24/`0014`). A baixa de estoque no
  lanÃ§amento Ã© opcional e nÃ£o exige `stock.view` â€” a recepÃ§Ã£o lanÃ§a o consumo com ou sem baixa.
- **Cliente:** `RECEPTION_NAV` ganhou o item "Consumo" (gate `CONSUMPTION_VIEW`);
  `MyTicketsHome` ganhou o parÃ¢metro `showConsumption` â€” a recepÃ§Ã£o vÃª "Registrar consumo" e o
  indicador "Consumo (30 dias)" no painel; o solicitante permanece igual.
- **EvidÃªncia:** `09-reports.spec.ts` (perfil fase 2) cobre consumo da recepÃ§Ã£o (201 + resumo com
  `recordCount`/`qtyMilli`) e chamados de limpeza; verificaÃ§Ã£o visual real com lanÃ§amento
  `CON-2026-000002` (CafÃ© 500g, 2 un â€” RecepÃ§Ã£o TÃ©rreo, "copa e balcÃ£o da recepÃ§Ã£o"; baixa do
  Almoxarifado Central: saldo 26 â†’ 24 un, movimento `consumption` de 2 un) e capturas
  `ux-shots/d30-recepcao-*.png` (desktop + mobile 390px).

## D-31 â€” Compras com divisÃ£o direta/cotaÃ§Ã£o, propostas por item e pedido vinculado (F-01/F-02) (19/10/2026) â€” VALIDADO

- **Contexto:** F-01/F-02 do `PLANO-COMPLEMENTOS.md`, com a decisÃ£o D-26 (cotaÃ§Ã£o = propostas de
  fornecedor com valor por item), implementados sobre o fluxo existente
  (`draft â†’ pending_approval â†’ approved â†’ ordered â†’ â€¦`).
- **DivisÃ£o item a item (F-01):** a anÃ¡lise do gestor marca cada item como `direct` (compra direta)
  ou `quote` (cotaÃ§Ã£o) â€” coluna `purchase_request_items.purchase_mode` (migration
  `0016_purchase_quotes.sql`); aprovada com qualquer item em cotaÃ§Ã£o, a solicitaÃ§Ã£o segue para
  **`quoting`** ("Em cotaÃ§Ã£o") em vez de `approved`; o detalhe mostra o selo "Compra direta" /
  "CotaÃ§Ã£o" por item; a decisÃ£o "Em cotaÃ§Ã£o" sem payload tambÃ©m marca os itens como cotaÃ§Ã£o.
- **Ciclo da cotaÃ§Ã£o (F-02):** novas tabelas `purchase_quotes` (cÃ³digo COT-AAAA-NNNNNN; status
  registered/approved/rejected) e `purchase_quote_items` (valor por item; Ãºnica por proposta+item);
  o comprador registra propostas (`POST /:id/quotes`; repetir o mesmo fornecedor **atualiza** a
  proposta em vez de duplicar) e devolve (`/quotes/return` â†’ `quote_returned`); o gestor aprova
  (`/quotes/:quoteId/approve` â†’ `quote_approved`; as demais propostas viram "NÃ£o escolhida") ou
  recusa (`/quotes/:quoteId/reject` â†’ volta para `quoting`); proposta nova depois da devoluÃ§Ã£o
  volta a solicitaÃ§Ã£o para `quoting`.
- **Pedido (`/order`):** aceito em `approved`/`purchasing`/`quote_approved`; com proposta aprovada
  o pedido **exige o fornecedor da proposta** e **herda o preÃ§o cotado** por item quando o valor
  nÃ£o Ã© informado; ordenar durante `quoting`/`quote_returned` Ã© bloqueado (409).
- **NotificaÃ§Ãµes:** `purchase_quote_returned` (para quem aprova), `purchase_quote_approved`
  (solicitante + compradores) e `purchase_quote_rejected` (compradores).
- **Migration:** `0016` reconstrÃ³i `purchase_requests` (o CHECK do status Ã© imutÃ¡vel no SQLite) com
  backup das trÃªs filhas e derrubada filhaâ†’mÃ£e (cascade) â€” dados preservados, FK Ã­ntegras
  (`PRAGMA foreign_key_check` vazio); padrÃ£o reutilizÃ¡vel em `FACIL-DR11`.
- **EvidÃªncia:** `07-purchases.spec.ts` +2 cenÃ¡rios (fluxo completo com 2 propostas, fornecedor
  vinculado e heranÃ§a de preÃ§o; recusa da proposta e fluxo 100% direto) â€” pipeline **148/148**
  (15 arquivos), `check:api` 50Ã—119, typecheck/lint/build; verificaÃ§Ã£o visual real (SC-2026-000004:
  anÃ¡lise com mix direto/cotaÃ§Ã£o â†’ propostas `COT-2026-000001`/`0002` â†’ devoluÃ§Ã£o â†’ aprovaÃ§Ã£o da
  Construforte â†’ pedido com preÃ§o herdado R$ 11,80) e capturas `ux-shots/f02-*.png`.

## D-32 â€” Compras restantes: linha do tempo, uso direto no recebimento e relatÃ³rio ampliado (F-03..F-06) (19/10/2026) â€” VALIDADO

- **Contexto:** Ãºltimos itens do Grupo 1 do `PLANO-COMPLEMENTOS.md` (F-03 a F-06), implementados
  sobre o ciclo F-01/F-02 (D-31). Fecham o mÃ³dulo de compras sem tabela nova e sem serviÃ§o pago.
- **F-05 â€” Linha do tempo da solicitaÃ§Ã£o:** derivada do `audit_log` (sem tabela nova): o detalhe
  (`GET /api/purchases/:id`) devolve `timeline` com os eventos `purchase_request.*`,
  `purchase_quote.*` e `purchase_receipt.confirm` da solicitaÃ§Ã£o, das suas propostas e dos seus
  recebimentos (LIMIT 200, ordem cronolÃ³gica); o `after_json` Ã© decodificado para mostrar cÃ³digo
  (COT-/REC-), fornecedor, referÃªncia do pedido e nota. RÃ³tulos em `PURCHASE_EVENT_LABEL`
  (`src/shared/types.ts`).
- **F-06 â€” Uso direto no recebimento (formato decidido):** checkbox "Uso direto" **por item** +
  **uma justificativa** para o lote (mÃ­nimo 5 caracteres, validado no servidor â€” 400 sem ela). O
  material **entra e sai no mesmo lote**: movimento de entrada (`purchase_receipt`) seguido de
  saÃ­da (`consumption`, `from = local do recebimento`) no livro-razÃ£o, com a justificativa na razÃ£o
  ("Uso direto no recebimento REC-â€¦: â€¦") e `requestKey` prÃ³prio (`â€¦#u{Ã­ndice}`) â€” reenvio continua
  idempotente. **NÃ£o cria registro de consumo** (`consumption_records`): a baixa vive no livro de
  movimentos (o relatÃ³rio de MovimentaÃ§Ãµes a mostra; o de Consumo lista os registros formais). O
  recebimento exibe o selo "Uso direto" e a contagem (`directUseCount`) no detalhe.
- **F-03 â€” Fornecedor do pedido visÃ­vel:** o relatÃ³rio de compras ganhou `ordersBySupplier`
  (pedidos do perÃ­odo por fornecedor: itens, quantidade e valor comprometido) e a exportaÃ§Ã£o CSV
  ganhou as colunas Modo, CotaÃ§Ã£o aprovada, ReferÃªncia do pedido, Valor total e Ãšltimo recebimento.
- **F-04 â€” RelatÃ³rio de compras ampliado:** `quotes` (total + por situaÃ§Ã£o), `ordersBySupplier` e
  `requests` (ciclo por solicitaÃ§Ã£o: situaÃ§Ã£o, solicitante, itens, itens cotados, propostas,
  fornecedores, valor pedido, previsto/recebido, recebimentos; atÃ© 100; filtro `status` validado)
  na API e na tela ("CotaÃ§Ãµes no perÃ­odo", "Pedidos por fornecedor" e "Ciclo das solicitaÃ§Ãµes" com
  seletor de situaÃ§Ã£o).
- **P-19 (defeito encontrado e corrigido junto):** filtros de perÃ­odo que enviavam sÃ³ a data
  (`YYYY-MM-DD`) comparavam como texto com os instantes ISO gravados â€” o filtro padrÃ£o "atÃ© hoje"
  **escondia todo o prÃ³prio dia**. Corrigido nas duas pontas: `normalizeRangeBound` no worker
  (`src/worker/util.ts`, data do calendÃ¡rio vale o dia inteiro no fuso da aplicaÃ§Ã£o, usado por
  relatÃ³rios/consumo/movimentaÃ§Ãµes) e `toIsoDayBound`/`dayRangeParams` no cliente
  (`src/client/lib/format.ts`, converte no fuso configurado antes de enviar).
- **EvidÃªncia:** `07-purchases.spec.ts` +2 cenÃ¡rios (linha do tempo do ciclo completo com propostas
  e recusa; uso direto com justificativa, entrada+saÃ­da, `directUseCount`, recusa sem motivo e
  reenvio idempotente) e `09-reports.spec.ts` +2 (cotaÃ§Ãµes/pedidos por fornecedor/ciclo, filtro de
  situaÃ§Ã£o, exportaÃ§Ã£o com as colunas novas e recusa do filtro invÃ¡lido; data do calendÃ¡rio
  incluindo o prÃ³prio dia) â€” pipeline **151/151** (15 arquivos), `check:api` 50Ã—119,
  typecheck/lint/build; verificaÃ§Ã£o real no navegador: linha do tempo da `SC-2026-000004`
  (criaÃ§Ã£o â†’ aprovaÃ§Ã£o â†’ 2 propostas â†’ devoluÃ§Ã£o â†’ escolha â†’ pedido â†’ recebimento), recebimento
  `REC-2026-000004` com o cafÃ© em uso direto (entrada + saÃ­da no mesmo lote, validaÃ§Ã£o de
  justificativa visÃ­vel na UI) e relatÃ³rio mostrando o dia de hoje (2 solicitaÃ§Ãµes, 2
  recebimentos, R$ 84.237,20) com filtro de situaÃ§Ã£o; capturas `ux-shots/f05-1-timeline.png`,
  `ux-shots/f06-1-recebimento-uso-direto.png` e `ux-shots/f03-f04-relatorios-compras.png`.

## D-33 â€” EvidÃªncia por cÃ¢mera na execuÃ§Ã£o (F-07) e documento em chamado/OS restrito Ã  gestÃ£o (F-08) (19/10/2026) â€” VALIDADO

- **Contexto:** itens F-07/F-08 do `PLANO-COMPLEMENTOS.md` (grupo Chamados/OS): "foto somente por
  cÃ¢mera na execuÃ§Ã£o" (o tÃ©cnico registra a evidÃªncia na hora, sem escolher arquivo do aparelho) e
  "anexos auxiliares (PDF/planilha) somente para superiores".
- **F-07 â€” captura por cÃ¢mera no checklist da OS:** novo componente `CameraCaptureDialog`
  (`src/client/lib/camera.tsx`): abre `navigator.mediaDevices.getUserMedia` (cÃ¢mera traseira
  preferida), mostra o vÃ­deo ao vivo, converte o quadro em JPEG pelo canvas e entrega o arquivo ao
  fluxo existente de anexos por etapa (`work_order_checklist_item`). O seletor de arquivo foi
  **removido** desse fluxo; sem suporte/permissÃ£o negada/ausente hÃ¡ orientaÃ§Ã£o clara e nenhum
  caminho alternativo na interface (o navegador nÃ£o garante criptograficamente a origem â€” a UI
  bloqueia o fluxo alternativo, como registra o plano). **Metadados:** horÃ¡rio da captura no nome do
  arquivo (`foto-<ISO>.jpg`) e, no registro do anexo, autor/hora + etapa de origem.
- **F-08 â€” documento restrito por permissÃ£o prÃ³pria:** nova permissÃ£o `attachments.documents`
  ("Anexar documentos (PDF, planilha ou texto) a chamados e ordens de serviÃ§o", migration `0017`,
  concedida a `role_admin` e `role_manager`). O servidor (`POST /api/attachments`) recusa (403)
  **documento** (mime que nÃ£o Ã© `image/`) em `ticket`, `work_order` e `work_order_checklist_item`
  para quem nÃ£o tem a permissÃ£o; **imagem continua livre** para quem enxerga a entidade â€” Ã© a
  evidÃªncia de campo (cÃ¢mera). No cliente, o card de anexos do chamado vira "Anexar foto"
  (aceita sÃ³ imagem, com a dica de que documentos sÃ£o anexados pela gestÃ£o) para quem nÃ£o tem a
  permissÃ£o, e segue "Anexar arquivo" para a gestÃ£o. O catÃ¡logo ficou com **48 permissÃµes**.
- **EvidÃªncia:** `05-tickets.spec.ts` +1 cenÃ¡rio (PDF do tÃ©cnico â†’ 403 com a mensagem; foto do
  tÃ©cnico â†’ 201; PDF da gestÃ£o â†’ 201; contagem de anexos) e `01-auth.spec.ts` atualizado (48);
  pipeline **152/152** (15 arquivos), `check:api` 50Ã—119, typecheck/lint/build; verificaÃ§Ã£o real no
  navegador â€” como Diego Rocha (tÃ©cnico), o checklist capturou a foto pela cÃ¢mera simulada
  (`canvas.captureStream`) e o arquivo gravado foi conferido byte a byte (JPEG 640Ã—480 com os
  pixels do quadro); o card de anexos mostrou "Anexar foto" (tÃ©cnico) e "Anexar arquivo" (admin);
  capturas `ux-shots/f07-1-camera-dialog.png`, `f07-2-foto-capturada.png`,
  `f08-1-tecnico-anexo-foto.png` e `f08-2-admin-anexo-arquivo.png`.

## D-34 â€” OS filha: vÃ­nculo pai/filho definido na criaÃ§Ã£o, Ã¡rvore de gestÃ£o sÃ³ para gestores (F-10) (19/10/2026) â€” VALIDADO

- **Contexto:** item F-10 do `PLANO-COMPLEMENTOS.md`: "abrir OS vinculada Ã  OS pai
  (`parent_work_order_id`), Ã¡rvore pai/filha na tela da OS; informaÃ§Ãµes de gestÃ£o visÃ­veis sÃ³ a
  gestores".
- **Banco:** migration `0018_work_order_parent.sql` â€” `parent_work_order_id TEXT REFERENCES
  work_orders(id)` (auto-referÃªncia, nullable; SQLite/D1 aceita `ALTER TABLE ADD COLUMN` com
  `REFERENCES` sem default) + Ã­ndice. O vÃ­nculo Ã© **definido na criaÃ§Ã£o e nÃ£o muda depois** â€” como o
  id da OS filha Ã© novo, nÃ£o existe ciclo possÃ­vel (nÃ£o foi preciso checar ancestralidade).
- **Regra de criaÃ§Ã£o** (`POST /api/workorders` com `parentWorkOrderId`): OS pai precisa existir
  (404) e nÃ£o estar cancelada (409); concluÃ­da continua aceitando filha (trabalho de
  acompanhamento). O evento de criaÃ§Ã£o registra `Ordem de serviÃ§o criada como filha de <cÃ³digo>.` e
  a auditoria guarda `parentWorkOrderId` no `after_json`.
- **Visibilidade (a "informaÃ§Ã£o de gestÃ£o"):** o detalhe (`GET /api/workorders/:id`) devolve os
  resumos `parent`/`children` **apenas para `facilities_manager`/`admin`** â€” mesmo critÃ©rio de
  `isManagerView` jÃ¡ usado no painel (`src/worker/routes/dashboard.ts`); os demais perfis recebem
  `parent: null`/`children: []` (o servidor nem consulta). No cliente, o card "OS relacionadas"
  (link para a OS pai, lista de filhas com situaÃ§Ã£o/responsÃ¡vel e o botÃ£o **Abrir OS filha**) sÃ³
  aparece para a mesma visÃ£o de gestÃ£o. O tÃ©cnico continua vendo a OS normalmente e a linha do tempo
  registra a origem, mas a Ã¡rvore nÃ£o aparece.
- **UI:** "Abrir OS filha" abre o prÃ³prio diÃ¡logo de OS jÃ¡ com o vÃ­nculo (tÃ­tulo "Nova OS filha",
  aviso "SerÃ¡ criada como OS filha de â€¦", local herdado da OS pai) e, ao criar, navega para a filha;
  o pai passa a listar a filha na mesma tela.
- **EvidÃªncia:** `06-workorders.spec.ts` +1 cenÃ¡rio (criaÃ§Ã£o da filha, Ã¡rvore simÃ©trica, evento e
  auditoria com o vÃ­nculo, tÃ©cnico sem Ã¡rvore, pai inexistente â†’ 404, pai cancelada â†’ 409);
  pipeline **153/153** (15 arquivos), `check:api` 50Ã—119, typecheck/lint/build; verificaÃ§Ã£o real no
  navegador â€” OS-2026-000008 criada a partir da OS-2026-000007 pela tela (local herdado "Banheiro
  TÃ©rreo", evento de origem, pai listando a filha), tÃ©cnico sem o card; capturas
  `ux-shots/f10-1-dialogo-os-filha.png`, `f10-2-os-filha-com-pai.png`,
  `f10-3-os-pai-com-filha.png` e `f10-4-tecnico-sem-arvore.png`.

## D-35 â€” Estrutura: Ã¡rvore visual dos locais (padrÃ£o) e diÃ¡logo enxuto (F-14) (19/10/2026) â€” VALIDADO

- **Contexto:** item F-14 do `PLANO-COMPLEMENTOS.md`: "revisar usabilidade da gestÃ£o de estrutura
  (usuÃ¡rio achou confuso). Estudar simplificaÃ§Ã£o (Ã¡rvore visual, menos campos por tela) sem remover
  funÃ§Ãµes."
- **Ãrvore visual:** a aba **Locais** ganhou o seletor **Ãrvore | Tabela** (padrÃ£o: Ã¡rvore). A Ã¡rvore
  Ã© montada no cliente a partir da lista da unidade (`parentId` + `path`), com recuo por nÃ­vel,
  chevron de expandir/recolher, tipo/cÃ³digo (e unidade quando "todas as unidades"), contagem de
  sublocais, selo "Inativo" e as mesmas aÃ§Ãµes da tabela (**Editar**, **+ Sublocal**, **Desativar**).
  Locais cujo pai nÃ£o estÃ¡ na lista filtrada viram raiz (nunca somem).
- **"+ Sublocal" no nÃ³:** abre o diÃ¡logo de local jÃ¡ com **pai e unidade prÃ©-selecionados** â€” antes
  o usuÃ¡rio escolhia o superior numa lista plana de caminhos.
- **DiÃ¡logo enxuto:** **CÃ³digo** e **ObservaÃ§Ãµes** foram para dentro de um bloco recolhÃ­vel
  **"Mais opÃ§Ãµes"** (aberto por padrÃ£o sÃ³ na ediÃ§Ã£o quando jÃ¡ hÃ¡ valor); a tela principal mostra
  Unidade, Tipo, Local superior e Nome.
- **Filtro removido com justificativa:** o seletor "Todos os pais" era auto-referente (suas opÃ§Ãµes
  vinham da prÃ³pria lista jÃ¡ filtrada, que com `parentId` sÃ³ devolve filhos diretos) e perdeu a
  funÃ§Ã£o para a navegaÃ§Ã£o visual; nenhuma funÃ§Ã£o foi removida (filtro por unidade, tabela completa,
  ediÃ§Ã£o, desativaÃ§Ã£o e criaÃ§Ã£o seguem).
- **EvidÃªncia:** verificaÃ§Ã£o real no navegador â€” **Palco** criado como filho de **AuditÃ³rio** e
  **Camarim** como filho de **Palco** pela prÃ³pria tela (dois nÃ­veis, diÃ¡logo com o superior
  prÃ©-selecionado); expandir/recolher esconde os descendentes; "Mais opÃ§Ãµes" abre CÃ³digo/ObservaÃ§Ãµes;
  a Tabela continua igual. Sem mudanÃ§a de API/banco (nenhum teste novo; pipeline segue **153/153**,
  `check:api` 50Ã—119, typecheck/lint/build). Capturas `ux-shots/f14-1-arvore-nivel.png`,
  `f14-2-arvore-2-niveis.png` e `f14-3-dialogo-mais-opcoes.png`.
- **Pendente:** aceite do usuÃ¡rio da nova UX (o item pedia "estudar simplificaÃ§Ã£o").

## D-36 â€” Identidade visual aplicada: logo, login, favicon, splash e capas no topo dos painÃ©is (19/10/2026) â€” VALIDADO

- **Contexto:** D-25/D-28 â€” o funcional foi fechado (F-01..F-20) e o usuÃ¡rio depositou a marca em
  `branding/` (8 arquivos). Escopo combinado: **capas sÃ³ no topo dos painÃ©is iniciais (home de cada
  perfil) e no login**; telas internas limpas; nada publicado sem autorizaÃ§Ã£o.
- **O que chegou (e o que cada arquivo Ã© de verdade):** `logo.png` e `logo-escuro.png` sÃ£o **JPEG**
  (2752Ã—1536, sem alpha) â€” o claro tem fundo branco, o escuro fundo cinza (#2c2c2c); `marca.png` Ã© um
  JPEG quadrado (2048Â²) com o sÃ­mbolo sobre cinza (#252525); `splash.png` Ã© vertical (1536Ã—2752);
  `capa.jpg` e `login-fundo.jpg` sÃ£o 2752Ã—1536; `logo.svg` Ã© um SVG que **embute um raster 194Ã—94
  RGBA** (logo escuro com transparÃªncia); `image.webp` Ã© 485Ã—463 (composto quadrado com foto + marca).
- **Processamento (ffmpeg â€” nÃ£o hÃ¡ ImageMagick/Python na mÃ¡quina):** chave de cor
  (`colorkey=0x2c2c2c:0.18:0.12`) para tirar o fundo do logo escuro; fotos convertidas em **WebP**
  (1920 px, q80), total ~310 KB; a **capa foi prÃ©-cortada** em faixa (2752Ã—520 a partir de y=410)
  **com a logo centralizada** â€” sem isso o `object-fit: cover` corta a logo em telas largas (o centro
  da foto passa a ser o corte Ãºtil); favicon/Apple touch saem da marca em 64/180 px **com fundo** (a
  versÃ£o transparente some em aba clara).
- **Assets finais em `src/client/public/branding/`:** `logo.webp` (1200Ã—580, alpha) = **marca
  padrÃ£o** (cÃ­rculo preto, "Corp" branco, ponto laranja + "Services"); `logo-dark.webp` = **variante
  invertida** (cÃ­rculo branco, "Corp" preto) prevista para fundo escuro; `favicon.png`,
  `apple-touch-icon.png`, `login-bg.webp`, `cover.webp`, `cover-mobile.webp`, `splash.webp`. Os
  originais continuam intactos em `branding/` (fonte, nunca editados). **A extraÃ§Ã£o do logo foi
  refeita no D-37** (a chave de cor deste item nÃ£o serve para texto branco sobre shape escuro).
- **IntegraÃ§Ãµes:** `index.html` (favicon, Apple touch e **tela de abertura** antes do primeiro JS);
  **login** com o papel de parede (`login-bg.webp`) + vÃ©u escuro + cartÃ£o branco com o logo;
  **menu lateral** com o logo no lugar do "F"; tela de carregamento das rotas com o logo; **capa no
  topo de todas as homes por perfil** (`cover.webp` no desktop, `cover-mobile.webp` no mobile via
  `<picture>`).
- **Regra de variante:** o logo acompanha o **tema efetivo** (`resolveTheme(user.theme, app.theme)`)
  â€” no Noturno (superfÃ­cies escuras) entra o logo de texto claro. A decisÃ£o mora num hook Ãºnico
  (`useDarkSurface`), usado no menu, no login e no carregamento.
- **EvidÃªncia:** verificaÃ§Ã£o real no navegador (login com papel de parede, home no desktop com a
  capa, home em 390 px com a capa mobile, tema Noturno com o logo claro); pipeline verde **153/153**
  (15 arquivos), `check:api` 50Ã—119, typecheck/lint/build; capturas `ux-shots/vi-1-login.png`,
  `vi-2-home-cover.png` e `vi-3-home-mobile.png`.
- **Restante da fase:** Ã­cones internos e motion (transiÃ§Ãµes de pÃ¡gina, abertura de diÃ¡logos,
  microinteraÃ§Ãµes) ainda nÃ£o tratados; aceite do usuÃ¡rio sobre o resultado visual.
- **CorreÃ§Ã£o posterior:** o logo em si foi reconstruÃ­do no **D-37** (o material do D-36 sumia no
  tema Noturno e perdera o ponto laranja); as capturas acima foram refeitas com a marca final.

## D-37 â€” Logo reconstruÃ­da do original de alta resoluÃ§Ã£o (fundo transparente real + variante invertida para o tema escuro) (19/10/2026) â€” VALIDADO

- **Problema encontrado na verificaÃ§Ã£o:** o logo do tema Noturno **desaparecia**. A variante escura do
  D-36 vinha de `logo-escuro.png` (cÃ­rculo **preto** sobre fundo cinza-escuro) â†’ sobre a superfÃ­cie
  escura do menu o cÃ­rculo virava um borrÃ£o ilegÃ­vel. AlÃ©m disso, o logo claro era o `logo.svg` do
  usuÃ¡rio (raster 194Ã—94, **sem o ponto laranja**), ou seja, a marca do menu e a do favicon
  (que tem o ponto) eram **diferentes**.
- **DecisÃ£o:** reconstruir **as duas variantes a partir do original de maior resoluÃ§Ã£o**
  (`branding/logo.png`, 2752Ã—1536, fundo branco), em vez de remendar arquivo por arquivo.
- **Como foi feito (sem ImageMagick/Python na mÃ¡quina):** a geometria do cÃ­rculo foi medida no
  original (topo y=108, base y=1392, centro x=706 â†’ raio 642) e o processamento rodou **em canvas no
  navegador** (Playwright), pixel a pixel:
  - dentro do cÃ­rculo â†’ pixel intacto (cÃ­rculo preto + "Corp" em branco + **ponto laranja**);
  - fora do cÃ­rculo â†’ branco vira **transparente**, cinza-escuro ("Services") Ã© preservado, laranja
    Ã© preservado; a borda recebeu alfa suave (rampa 150â†’200) para nÃ£o ser serrilhado;
  - variante escura = **inversÃ£o** do RGB fora do laranja (cÃ­rculo branco, "Corp" preto, "Services"
    cinza-claro, **ponto laranja intacto**).
  SaÃ­da: 1200Ã—580 â†’ `logo.webp` e `logo-dark.webp` (28 KB cada, `libwebp` q92, alfa preservado).
- **CÃ³digo:** `src/client/lib/brand.tsx` passou a usar `/branding/logo.webp` (claro) e
  `/branding/logo-dark.webp` (escuro); o `logo.svg` saiu de `src/client/public/branding/` (o
  original do usuÃ¡rio continua em `branding/`). O hook `useDarkSurface` (mesmo tema efetivo de
  D-36) decide a variante no menu, no login e na tela de carregamento.
- **EvidÃªncia:** verificaÃ§Ã£o real no navegador â€” login com a marca completa (cÃ­rculo + "Corp" +
  ponto laranja + "Services"), home com a capa, home em 390 px, e **tema Noturno com o logo
  invertido legÃ­vel** (antes invisÃ­vel). Pipeline verde **153/153** (15 arquivos), `check:api`
  50Ã—119, typecheck/lint/build. Capturas `ux-shots/vi-1-login.png`, `vi-2-home-cover.png`,
  `vi-3-home-mobile.png`, `vi-4-sidebar-escuro.png` e `vi-5-logo-escuro-detalhe.png`.
- **LiÃ§Ã£o (reutilizÃ¡vel):** marca com fundo chapado e **texto branco sobre shape escuro** nÃ£o pode
  ser extraÃ­da por chave de cor (a chave leva junto as letras). A extraÃ§Ã£o correta Ã©
  **geomÃ©trica** (mÃ¡scara do shape) ou vetorial â€” nunca `colorkey` no miolo.

## D-38 â€” Logo sem a bolinha laranja: o mestre vetorial nÃ£o tem o ponto (19/10/2026) â€” VALIDADO

- **Problema apontado pelo usuÃ¡rio:** "vocÃª adicionou uma bolinha laranja que nÃ£o existe na logo
  original". Conferido **pixel a pixel**: o mestre `branding/logo.svg` (que embute um raster 194Ã—94
  RGBA) **nÃ£o tem nenhum pixel laranja** â€” Ã© o cÃ­rculo preto + "Corp" branco + "Services" cinza.
  O ponto laranja existia sÃ³ nos **exports/mockups** (`logo.png`, `logo-escuro.png`, `marca.png`,
  todos JPEG) e na arte da capa (`capa.jpg`) â€” e foi ele que entrou no logo do sistema.
- **CorreÃ§Ã£o (processamento em canvas, no navegador):** logo reconstruÃ­do a partir de
  `branding/logo.png` (2752Ã—1536) com a **geometria do cÃ­rculo medida** (centro 706,750; raio 642):
  o disco do ponto (bbox x 1008..1335, y 1066..1392) foi **reconstruÃ­do** â€” dentro do cÃ­rculo â†’
  preto, fora â†’ transparente â€” o que apaga tambÃ©m o **anel fantasma** deixado pelo ringing do JPEG
  (pintar sÃ³ os pixels laranja nÃ£o bastava). Variante escura = **inversÃ£o do RGB** (cÃ­rculo branco,
  "Corp" preto). Favicon e Apple touch refeitos a partir da variante invertida sobre `#252525`
  (o favicon transparente sumia em aba clara).
- **Capa:** o disco do ponto foi preenchido com amostragem do fundo local (fora do cÃ­rculo) e preto
  (dentro do cÃ­rculo); o resultado some no tamanho de exibiÃ§Ã£o. **Tela de abertura:** deixou de usar
  a arte vertical do usuÃ¡rio (que tinha a bolinha embutida) e passou a ser **HTML** â€” logo + spinner +
  "Carregando...", com `prefers-reduced-motion` respeitado.
- **PrincÃ­pio:** antes de extrair uma marca, **comparar com o mestre vetorial** (o SVG). O original
  do usuÃ¡rio nunca Ã© editado; todo processamento vai para `src/client/public/branding/`.
  Assets finais: `logo.webp`, `logo-dark.webp`, `favicon.png`, `apple-touch-icon.png`,
  `login-bg.webp`, `cover.webp`, `cover-mobile.webp` (7 arquivos, ~300 KB).
- **EvidÃªncia:** verificaÃ§Ã£o real no navegador (login, home desktop, home no tema Noturno) â€”
  nenhuma bolinha laranja em menu, login, capa ou favicon; capturas `ux-shots/vi-1-login.png`,
  `vi-3-home-mobile.png`, `vi-6-home-desktop.png` e `vi-7-home-noturno.png` (as capturas antigas
  que mostravam o ponto foram descartadas).

## D-39 â€” PublicaÃ§Ã£o 0.1.0: GitHub privado, Cloudflare Workers/D1 e assinatura sem dados pessoais (20/10/2026) â€” VALIDADO

- **Identidade e privacidade:** o autor Ã© **Allan Luiz Silveira Lima**; **CPF e e-mail nÃ£o sÃ£o
  gravados no projeto nem exibidos no sistema** (LGPD). A prova de autoria Ã© a chave **Ed25519**
  (fingerprint `65:BE:89:â€¦:98:50`), o manifesto SHA-256 de 152 arquivos e a data/hora de cada
  release. O nome aparece no `/build-info.json`, nos cabeÃ§alhos `X-Facil-*`, no rodapÃ© do login e
  em `<meta name="author">`; o Git registra o nome completo como autor.
- **RepositÃ³rio:** privado `Allanlugui/facil`, branch `main`, commit `4c878a8`; `.gitattributes`
  forÃ§a **LF** para o SHA-256 do manifesto bater em qualquer SO (Windows incluÃ­do).
- **Infra:** Worker `facil` + D1 `facil-db` (`10365b4d-7ed0-4e8e-8aba-65ebf354cb25`, ENAM) com as
  migrations 0001â€“0018 e **0 usuÃ¡rios**. URL `https://facil.cf-pilot-disposable.workers.dev`;
  sem domÃ­nio prÃ³prio â†’ sem Cloudflare Access (o login do app protege o acesso).
- **R2:** o bucket nÃ£o existe (erro 10042 â€” R2 exige ativaÃ§Ã£o no painel). Para nÃ£o bloquear o
  deploy, o binding ficou **comentado** em `wrangler.jsonc`, `attachmentsBucket()` responde
  **503 `R2_UNAVAILABLE`** e os testes usam `r2Buckets: ["ATTACHMENTS"]` no Miniflare. Ativar:
  painel â†’ R2 â†’ criar `facil-attachments` â†’ descomentar â†’ `npm run types` â†’ `npm run deploy`.
- **Release:** `npm run release` (sign + typecheck + lint + check:api + 153 testes + build) verde;
  `npm run verify` confere 152 arquivos. `wrangler deploy` publica Worker + assets; `/api/health`
  expÃµe o bloco `release` (versÃ£o, autor, empresa, data, tree hash, fingerprint).
- **Setup pendente de propÃ³sito:** `POST /api/auth/setup` nÃ£o foi executado para nÃ£o criar login com
  e-mail pessoal sem consentimento; a tela `/setup` estÃ¡ disponÃ­vel uma Ãºnica vez (`needsSetup: true`).
- **EvidÃªncia:** `/api/health` 200 + cabeÃ§alhos, `/build-info.json`, `/` 200 com `<meta author>`,
  `/setup` renderizado (captura `ux-shots/deploy-login.png`), D1 remoto `users=0`,
  `d1_migrations=18`.

## D-40 â€” Fase visual concluÃ­da: Ã­cones consistentes e movimento curto (20/10/2026) â€” VALIDADO

- **Ãcones:** o conjunto interno jÃ¡ era Ãºnico (`ui.tsx`, traÃ§o 1.6, viewBox 24, 20 px, classe
  `theme-icon` que respeita o tema). Faltavam trÃªs pontos: `â†` e `âœ•` literais (suporte e anexos) e
  `â–¸/â–¾` na Ã¡rvore de estrutura. Entraram `ArrowLeftIcon`, `CloseIcon` e `ChevronIcon` (com
  `rotate-90` animado); nÃ£o sobrou glifo de Ã­cone nas telas.
- **Movimento:** tokens em `styles.css` (`--motion-fast 120ms`, `--motion-base 180ms`,
  `--motion-slow 260ms`, `cubic-bezier(0.22, 1, 0.36, 1)`), keyframes de fade, diÃ¡logo, gaveta,
  popover e toast. DiÃ¡logo entra com elevaÃ§Ã£o + escala (260 ms) e vÃ©u em fade (180 ms); gaveta
  desliza (260 ms); menus de usuÃ¡rio/notificaÃ§Ãµes em pop (120 ms); toast entra/sai (180/120 ms) com
  remoÃ§Ã£o apÃ³s a saÃ­da; botÃµes, abas e linhas com `transition-colors` 150 ms.
  `prefers-reduced-motion` zera animaÃ§Ãµes e transiÃ§Ãµes.
- **ValidaÃ§Ã£o real (Playwright, 1440Ã—900 e 390Ã—844):** `getComputedStyle` confirmou
  `facil-pop-in` 0,12 s, `facil-dialog-in` 0,26 s + `facil-fade-in` 0,18 s, `facil-drawer-in`
  0,26 s, `facil-toast-in` 0,18 s e remoÃ§Ã£o apÃ³s 4,5 s; com `reducedMotion: reduce` a duraÃ§Ã£o cai
  para 0,00001 s. Capturas `ux-shots/motion-1-menu.png` â€¦ `motion-4-toast.png`.
- **Bug encontrado no caminho:** o hash demo do `seeds/demo.sql` tinha o Ãºltimo caractere em
  minÃºscula (`â€¦X0a=`), entÃ£o a senha documentada `Demo@Facil2026` **nÃ£o funcionava em banco novo**;
  corrigido para `â€¦X0A=` (6 usuÃ¡rios) e revalidado por login real (200).
- **Sem mudanÃ§a de API/banco** (exceto o seed). `typecheck`, `lint`, 153 testes e build verdes;
  release assinado e publicado â€” tree `6dae4bc38fcf3eb5629dd749651af0b577240b5dbaaf7a02dfd36702dbdb2713`,
  152 arquivos, 19/10/2026 23:28:49 âˆ’03:00. O par `AGENTS.md`/`structure.tsx` foi normalizado para
  LF antes da assinatura (CRLF quebrava o verify em clone novo) e um `.ics` que caiu em `branding/`
  foi movido para fora do repo.

## D-41 â€” Chat do suporte: mensagem otimista e painel de conversa (20/10/2026) â€” VALIDADO

- **Problema:** os dois fluxos (acompanhamento pÃºblico por token e atendimento interno) sÃ³
  mostravam a mensagem depois de `POST /messages` + `GET` completo (`state.reload()`), com o
  composer travado durante o envio. Em conexÃ£o lenta parecia que a mensagem "sumia".
- **SoluÃ§Ã£o (otimista):** `useOptimisticChat` (novo `src/client/lib/chat.tsx`) insere a mensagem
  localmente com id temporÃ¡rio e `sending: true` **antes** do POST. A resposta `{ id }` troca o id
  temporÃ¡rio pelo definitivo; quando a leitura seguinte contÃ©m esse id, a cÃ³pia local Ã© descartada
  (dedupe por id, sem bolha duplicada). Em erro, a bolha provisÃ³ria sai e o texto/anexos continuam
  no composer para nova tentativa.
- **Painel (`ChatThread`):** Ã¡rea rolÃ¡vel prÃ³pria (`clamp(320px,52vh,480px)`), mensagens ancoradas
  no fim, separadores de dia (Hoje/Ontem/data), avatar com iniciais, agrupamento de mensagens do
  mesmo autor em atÃ© 5 min, horÃ¡rio `HH:mm`, estado "enviando" com spinner, anexos como miniatura
  (imagem) ou cartÃ£o com extensÃ£o/tamanho. Rolagem automÃ¡tica sÃ³ quando o leitor estÃ¡ no fim (ou
  ao enviar); `prefers-reduced-motion` usa salto instantÃ¢neo.
- **Composer:** anexo com contador de limites, `Enter` envia e `Shift+Enter` quebra linha no desktop
  (no toque, `Enter` quebra linha), contador de caracteres a partir de 1800 e erro mantendo o texto.
- **Tempo real possÃ­vel sem WebSocket:** acompanhamento pÃºblico e atendimento interno releem a
  conversa a cada 20 s; o otimista cobre o intervalo do envio. `useAsync.reload()` continua `void`.
- **ValidaÃ§Ã£o real (Playwright):** com `fetch` desacelerado em 1,5 s, a bolha apareceu com
  "enviando" e o textarea ainda preenchido; depois do POST o texto limpou, o estado virou horÃ¡rio e
  **nÃ£o houve duplicata** (2 mensagens â†’ 3). Testado nos dois fluxos (pÃºblico e staff) e em
  390Ã—844. Capturas `ux-shots/chat-1-enviando.png` â€¦ `chat-7-mobile.png`.
- **Release:** 153 arquivos (entrou `chat.tsx`), tree
  `074474e0ef5e499bdc83b85fda4d197eb960ccca26ad4581e5e28442ea4f5b5c`, assinado
  2026-10-19T23:59:22âˆ’03:00, Worker version `e490f47e-ba20-4ff6-bcad-da2f9def888e`;
  typecheck, lint, 153 testes e build verdes. Sem mudanÃ§a de API/banco.
- **CorreÃ§Ã£o apÃ³s o primeiro aceite (20/10/2026):** na grade do atendimento o card do chat esticava
  atÃ© a altura da coluna lateral (e-mails), deixando uma Ã¡rea branca grande abaixo do composer.
  `self-start` no `section` resolve (o card passa a ter a altura do conteÃºdo); medido no navegador:
  `blankBelowComposer = 1 px`. Re-assinado: tree
  `343524605e9828df48466a59cf1a808122ed1b442ac1e5b14d4c441747794b4e`, 00:09:48 âˆ’03:00, Worker
  version `e94bbf0b-b4d2-4c76-b015-15a2b29cd685`; captura `ux-shots/chat-8-sem-espaco-vazio.png`.
- **Segunda correÃ§Ã£o (20/10/2026):** a lista â€œE-mails do pedidoâ€ crescia sem limite na coluna
  lateral (um e-mail por destinatÃ¡rio/mensagem). Ganhou teto de `16rem` com rolagem prÃ³pria,
  contador no cabeÃ§alho e ordem do mais recente primeiro; medido: 11 itens, lista 256 px visÃ­vel /
  718 px de conteÃºdo. Novo tree
  `e9f9c44c14e1b3d709605bb126511ee03ae3626694446c3195a05ae5f55131aa`, 00:15:08 âˆ’03:00, Worker
  version `76aa6993-47a7-40a4-ab7e-12c5037b1715`; captura `ux-shots/chat-9-emails-limitados.png`.

## D-42 â€” Auditoria de autorizaÃ§Ã£o e seguranÃ§a (20/10/2026) â€” CONCLUÃDA

- **Escopo:** revisÃ£o rota a rota do Worker, matriz de permissÃµes, escopo por local, anexos,
  configuraÃ§Ãµes secretas, uploads, limites de entrada e cabeÃ§alhos; consulta somente leitura ao D1
  de produÃ§Ã£o.
- **Resultado:** **12 achados corrigidos** â€” auto-remoÃ§Ã£o de escopo, ediÃ§Ã£o de admin/autoridade
  superior, relatÃ³rios, OS (escopo/responsÃ¡vel/`done`/cancelamento), PATCH e aÃ§Ãµes de chamado,
  compras, inventÃ¡rio, anexos por entidade, estoque por local, consumo/movimentaÃ§Ã£o/local. Nenhum
  crÃ­tico/alto aberto.
- **Endurecimento:** SVG/HTML bloqueados, disposiÃ§Ã£o segura, 1 MB de JSON, limites multipart,
  segredos mascarados/redigidos com limpeza explÃ­cita, CSP/HSTS/COOP/frame-options/`no-store`,
  Origin guard, limite de senha e throttle de 10 pedidos pÃºblicos/hora/IP.
- **EvidÃªncia:** `tests/16-security.spec.ts`, `tests/17-authorization.spec.ts`, pipeline
  **162/162 em 17 arquivos**, `npm audit` 0, `docs/SEGURANCA-AUDITORIA-2026-10-20.md`.
- **Dados histÃ³ricos:** 0 `settings.update`, 0 anexos e chaves `mail.*` vazias no D1 de produÃ§Ã£o;
  sem segredo histÃ³rico em auditoria e sem SVG armazenado.

## D-43 â€” Versionamento contÃ­nuo e fechamento da etapa 1 (20/10/2026) â€” ATIVO

- **PolÃ­tica:** SemVer adaptado; patch para correÃ§Ã£o/seguranÃ§a/interface/documentaÃ§Ã£o assinada,
  minor para funcionalidade ou mudanÃ§a relevante, major no 1.0. Toda alteraÃ§Ã£o em arquivo assinado
  sobe a versÃ£o; release publicada nÃ£o Ã© reescrita. Detalhes em `docs/VERSIONAMENTO.md`.
- **Fluxo:** editar â†’ atualizar `CHANGELOG.md` â†’ `npm version patch` â†’ `npm run deploy` (assina,
  valida, compila, publica) â†’ verificar `/api/health` e cabeÃ§alhos â†’ `npm run verify` â†’ commit, tag
  e push.
- **Fechamento:** release **0.1.2** (160 arquivos, tree
  `7e4433f6448566ae5bf6f0df97d03ec0d0fe14fbbc839e9f332745609d1ae13c`, 01:31:40 âˆ’03:00, Worker
  `14b4a87b-ec15-4b70-8175-f55ef6943a6f`). A 0.1.1 foi release intermediÃ¡ria, substituÃ­da pela
  0.1.2 e nÃ£o tagueada; tags `v0.1.0` e `v0.1.2`.
- **Marca:** login e metadados de assinatura passaram a exibir **CorpServices Group** (sem espaÃ§o),
  alinhados ao nome configurado pelo titular.

## D-44 â€” Fluxo corporativo de compras v2 convive com o fluxo legado (20/10/2026) â€” VALIDADO

- **DecisÃ£o:** a versÃ£o 2 Ã© usada por novas solicitaÃ§Ãµes; solicitaÃ§Ãµes antigas permanecem em
  `workflow_version = 1` e continuam funcionando no fluxo anterior. NÃ£o houve migraÃ§Ã£o destrutiva.
- **Etapas v2:** solicitante â†’ gestor do setor â†’ direÃ§Ã£o (necessidade/orÃ§amento) â†’ compras â†’
  comprador cota â†’ superior adjudica item a item â†’ comprador emite pedido por fornecedor â†’
  recebimento vinculado ao pedido.
- **Caminho alternativo:** gestor pode enviar direto a compras; a triagem pode devolver Ã  direÃ§Ã£o
  (cotaÃ§Ã£o) ou autorizar compra direta sem cotaÃ§Ã£o. O destino padrÃ£o Ã© **cotaÃ§Ã£o**; compra direta Ã©
  escolha explÃ­cita.
- **EvidÃªncia:** `tests/18-purchase-workflow.spec.ts`, migration `0019_purchase_workflow.sql`,
  `docs/COMPRAS.md`, `npm run check` 168/168.

## D-45 â€” PermissÃµes separadas e novos papÃ©is de compras (20/10/2026) â€” VALIDADO

- **PermissÃµes:** `purchases.view_all` (visÃ£o global), `purchases.authorize` (direÃ§Ã£o),
  `purchases.award` (adjudicaÃ§Ã£o), `purchases.direct` (compra direta); `purchases.order` e
  `purchases.receive` deixaram de ser exclusivas do gestor.
- **PapÃ©is:** `operations_director` e `purchasing_manager`; matriz de 48 â†’ 52 permissÃµes.
- **Regra:** o solicitante nÃ£o decide a prÃ³pria compra; a direÃ§Ã£o nÃ£o pode ser a mesma pessoa que
  aprovou como gestor (salvo administrador com `settings.manage`).
- **Efeito:** a UI consulta `/api/auth/me` no foco e a cada minuto; o servidor reavalia a permissÃ£o
  em cada requisiÃ§Ã£o.

## D-46 â€” Centro de custo, orÃ§amento e adjudicaÃ§Ã£o item a item (20/10/2026) â€” VALIDADO

- **Dados:** `purchase_requests` ganhou centro de custo, conta contÃ¡bil, observaÃ§Ãµes e situaÃ§Ã£o
  orÃ§amentÃ¡ria/financeira; `purchase_request_items` ganhou modo de compra, quantidade aprovada,
  pedida e recebida.
- **AdjudicaÃ§Ã£o:** `purchase_awards` liga item â†’ proposta â†’ fornecedor, com quantidade e preÃ§o;
  uma solicitaÃ§Ã£o pode gerar vÃ¡rios `purchase_orders` (um por fornecedor).
- **Pedido:** usa o preÃ§o da proposta adjudicada e recusa preÃ§o divergente; grava centro de custo e
  conta contÃ¡bil da solicitaÃ§Ã£o no prÃ³prio pedido.
- **Recebimento:** `purchase_receipts` e `purchase_receipt_items` vinculam pedido e item, atualizam
  quantidades e geram movimentaÃ§Ã£o de estoque sem entrada dupla.

## D-47 â€” IntegraÃ§Ãµes por outbox transacional e intake idempotente (20/10/2026) â€” VALIDADO

- **Outbox:** `integration_outbox` Ã© gravado no mesmo `batch` D1 da operaÃ§Ã£o, com
  `idempotency_key` Ãºnica; eventos `purchase_request.created`, `.submitted`, `.ordered` e
  `purchase_order.created`/`goods_receipt.posted` ficam pendentes para um integrador.
- **InspeÃ§Ã£o:** `/api/integrations/outbox` e `ack` permitem listar e confirmar eventos; nÃ£o hÃ¡
  chamada sÃ­ncrona a NetSuite/ServiceNow no caminho crÃ­tico.
- **Intake:** `POST /api/intake/tickets` exige `TICKET_INTAKE_KEY`, usa `externalRef` idempotente por
  fonte, limita 30 chamadas/10 min por IP e cria/usa o usuÃ¡rio tÃ©cnico `user_intake`.
- **SeguranÃ§a:** a chave nÃ£o fica no repositÃ³rio; sem segredo configurado, o endpoint responde
  `503 INTAKE_DISABLED`.

## D-48 â€” Release 0.2.0 e limite de escopo comercial (20/10/2026) â€” VALIDADO

- **VersÃ£o:** `0.2.0` (minor por funcionalidade nova), assinada com Ed25519; toda alteraÃ§Ã£o futura
  eleva a versÃ£o. Chave privada fora do repositÃ³rio, em `%USERPROFILE%\.facil-signing\`.
- **PublicaÃ§Ã£o:** tree `c19025940127c05cbb4bf172a706868a306e983694df7a5d183034a6a4e121f7`,
  20/10/2026 21:47:54 âˆ’03:00, Worker `ab266118-20a8-4fc5-a0bd-c245a79c9462`.
- **Custo:** nenhum serviÃ§o pago novo; D1 e Worker no plano atual, anexos R2 desativados, sem domÃ­nio
  customizado/Access e sem CI dedicada.
- **DocumentaÃ§Ã£o:** propÃ³sito, funÃ§Ã£o, contexto e proposta no relatÃ³rio externo
  `C:\Users\jalla\OneDrive\Desktop\Facil - Relatorio Executivo 0.2.0.md`; handoff no `README.md` e
  em `docs/COMPRAS.md`/`docs/INTEGRACOES.md`, sem afirmar construÃ§Ã£o por IA.

## D-49 â€” Item fora do catÃ¡logo com descriÃ§Ã£o livre e cadastro no recebimento (20/10/2026) â€” VALIDADO

- **Contexto:** compras foram abertas a mais usuÃ¡rios e o catÃ¡logo nÃ£o cobre todos os produtos. A
  solicitaÃ§Ã£o nÃ£o pode ser bloqueada sÃ³ porque o item ainda nÃ£o existe.
- **DecisÃ£o:** aceitar item de compra com `product_id = NULL` e `description` obrigatÃ³ria (mÃ­nimo 3
  caracteres na interface), mantendo quantidade e unidade. O formulÃ¡rio ganhou o modo explÃ­cito
  **Item fora do catÃ¡logo**, o atalho na busca sem resultado e o aviso de que o cadastro serÃ¡ feito
  durante o processo ou no recebimento.
- **Fluxo:** cotaÃ§Ã£o, adjudicaÃ§Ã£o e pedido usam a descriÃ§Ã£o; o recebimento mantÃ©m o cadastro rÃ¡pido
  do produto (nome informado) e o vÃ­nculo ao item, sem entrada de estoque sem produto.
- **Rastreabilidade:** o detalhe marca o item com o selo **Fora do catÃ¡logo**; a trilha de auditoria
  e o outbox continuam iguais.
- **ValidaÃ§Ã£o:** teste v2 de criaÃ§Ã£o/leitura com descriÃ§Ã£o apenas; `npm run check` **169/169**;
  verificaÃ§Ã£o visual desktop/mobile. Release **0.3.0**, tree
  `8757a04ed013ff3425f69837af402007b1a9c1f27a0c07154dde64dfc85a9c10`, Worker
  `cf468e3f-7a2f-4b06-96c2-948e6b38243e`.

## D-50 â€” Compras v3 por setor com autorizaÃ§Ã£o de Compras (21/10/2026) â€” VALIDADO

- **Contexto:** o fluxo v2 nÃ£o modela organizaÃ§Ãµes em que o gestor do setor envia direto para
  Compras e o responsÃ¡vel de Compras autoriza antes da cotaÃ§Ã£o, com o estoque recebendo.
- **DecisÃ£o:** criar o fluxo **v3** (`workflow_version = 3`, `flow_revision = 3`) convivendo com
  v1/v2. Etapas reaproveitadas: `manager`, `purchasing`, `buyer`, `award`, `receipt`, `completed`.
- **Setores:** `departments` (+ `is_purchasing`), `department_managers` e `users.department_id`.
  Um gestor pode responder por vÃ¡rios setores; a equipe de Compras vÃª a fila inteira.
- **PermissÃµes:** `purchases.approve_department` (gestor/admin) e `purchases.receive` para o perfil
  de estoque; `purchases.authorize` para o gestor de Compras.
- **Modos:** `quote` (â‰¥2 propostas), `budget` (1 proposta, fornecedor Ãºnico) e `direct` (sem
  cotaÃ§Ã£o, autorizado pelo responsÃ¡vel de Compras). `purchase_mode` oficial fica na solicitaÃ§Ã£o;
  o item mantÃ©m o CHECK legado (`direct`/`quote`).
- **AprovaÃ§Ã£o:** aprovar a proposta cria a adjudicaÃ§Ã£o de todos os itens e envia ao comprador.
- **Recebimento:** nota fiscal obrigatÃ³ria (nÃºmero, sÃ©rie, data, total) + local de entrega.
- **PendÃªncia:** assinatura da release 0.4.0, migration `0020` no D1 remoto e deploy.

## D-51 â€” Formas de pagamento influenciam a aprovaÃ§Ã£o (21/10/2026) â€” VALIDADO

- **DecisÃ£o:** `payment_methods` com `requires_authorization` e `requires_quote`.
- `requires_quote = 1` bloqueia compra direta; `requires_authorization = 1` obriga autorizaÃ§Ã£o do
  responsÃ¡vel de Compras. A regra vale para cotaÃ§Ã£o e orÃ§amento e Ã© aplicada na API e na UI.

## D-52 â€” Chat de suporte em tempo real com Durable Object e fallback (21/10/2026) â€” VALIDADO

- **DecisÃ£o:** Durable Object `SupportRoom` (binding `SUPPORT_ROOM`, migration
  `new_sqlite_classes`) transmite mensagem, digitaÃ§Ã£o e presenÃ§a por WebSocket; o **D1 continua a
  fonte da verdade** das mensagens.
- **AutenticaÃ§Ã£o:** o Worker valida sessÃ£o (interno) ou token (pÃºblico) antes de encaminhar ao DO.
- **DegradaÃ§Ã£o:** polling de 60s permanece como fallback; digitaÃ§Ã£o no mÃ¡ximo a cada 2s; o cliente
  ignora o prÃ³prio evento por `clientId`; reconexÃ£o com backoff atÃ© 30s.
- **Sem custo novo:** Durable Objects SQLite sÃ£o gratuitos no plano; nenhum serviÃ§o pago adicionado.

## D-53 â€” E-mail e notificaÃ§Ã£o em outbox no mesmo lote D1 (21/10/2026) â€” VALIDADO

- **DecisÃ£o:** `email_outbox` gravado na mesma transaÃ§Ã£o da operaÃ§Ã£o e entregue apÃ³s o commit.
  NotificaÃ§Ãµes internas e e-mails sÃ£o direcionados apenas a quem precisa agir.
- **Erros de permissÃ£o:** mensagem nomeia o responsÃ¡vel (â€œSolicite a [nome], responsÃ¡vel por
  [aÃ§Ã£o]â€), em vez de 403 genÃ©rico.

## D-54 â€” ExclusÃ£o controlada com arquivamento para histÃ³rico (22/10/2026) â€” VALIDADO

- **DecisÃ£o:** a exclusÃ£o de cadastros mestres passa por um motor Ãºnico no servidor
  (`src/worker/control.ts`). Sem referÃªncias histÃ³ricas â†’ `DELETE` fÃ­sico; com
  referÃªncias â†’ **arquivamento** (`deleted_at`, `deleted_by`, `is_active = 0`). O
  histÃ³rico nunca sofre cascata e continua exibindo o nome original com `(excluÃ­do)`.
- **Impacto:** recalculado no servidor a cada confirmaÃ§Ã£o (nunca aceito do cliente).
  Saldo de estoque e registros filhos ativos bloqueiam a aÃ§Ã£o; o motivo Ã© opcional e
  fica na auditoria. Administradores ativos sÃ£o notificados, exceto o autor.
- **`deleted_by` sem FK:** `TEXT` puro para nÃ£o impedir reset/recriaÃ§Ã£o de usuÃ¡rio.
- **Administradores:** o perfil Administrador Ã© atribuÃ­vel pela UI; o servidor impede
  remover/rebaixar o Ãºltimo admin e excluir a prÃ³pria conta.

## D-55 â€” DevoluÃ§Ã£o ao solicitante sem novo status de compra (22/10/2026) â€” VALIDADO

- **DecisÃ£o:** a devoluÃ§Ã£o usa `returned_at`/`returned_by`/`returned_reason` e mantÃ©m
  `status = pending_approval` e `approval_stage = purchasing`; a API deriva
  `returned: true` e `displayStatus: "returned"`. Evita rebuild do CHECK de `status`.
- **Reenvio:** o solicitante ajusta cabeÃ§alho e itens (`PUT /:id/items`, restrito a
  rascunho ou devolvida), os campos `returned_*` sÃ£o limpos e a solicitaÃ§Ã£o volta
  direto Ã  fila do gestor quando a triagem jÃ¡ foi concluÃ­da.
- **Filas:** devolvidas saem de `triage`/`purchasing` e entram em `queues.returned`
  (`stage=returned`), no painel e na tela de compras.

## D-56 â€” R2 em produÃ§Ã£o e destino do WIP Ã³rfÃ£o do PatrimÃ´nio (23/10/2026) â€” VALIDADO

- **Contexto (R2):** a Fase 1 do plano de melhorias pedia o bucket R2 para os anexos do
  suporte, atÃ© entÃ£o em 503 `R2_UNAVAILABLE` porque o binding estava comentado. O bucket
  `facil-attachments` foi criado via `wrangler r2 bucket create`, o binding `ATTACHMENTS`
  foi descomentado no `wrangler.jsonc` e os tipos regenerados.
- **Contexto (PatrimÃ´nio):** a Ã¡rvore de trabalho continha WIP nÃ£o commitado e sem
  registro em memÃ³ria de uma sessÃ£o anterior â€” `migrations/0023_assets.sql` (tabelas
  `asset_categories`/`assets`/`asset_movements`, categorias padrÃ£o, permissÃµes
  `assets.view/manage/move`), `src/shared/assets.ts` (constantes compartilhadas) e o grupo
  PatrimÃ´nio em `src/shared/permissions.ts`. O primeiro deploy da 0.7.1 jÃ¡ carregava esse
  conteÃºdo (o manifesto assina a Ã¡rvore de trabalho), enquanto o D1 remoto ainda nÃ£o tinha a
  migration â€” o catÃ¡logo de permissÃµes em produÃ§Ã£o exibia o grupo PatrimÃ´nio sem as
  permissÃµes existirem no banco.
- **DecisÃ£o:** fechar a 0.7.1 **com** a fundaÃ§Ã£o do PatrimÃ´nio em vez de reescrever a
  release publicada: a migration 0023 (aditiva, exercitada pela suÃ­te 187/187 no Miniflare)
  foi aplicada no D1 remoto, o teste de contagem de permissÃµes do admin foi corrigido de 53
  para 56 e o CHANGELOG/VERSIONAMENTO documentam a fundaÃ§Ã£o como parte da release. Assim o
  conteÃºdo publicado = commit = tag, sem reescrita de nÃºmero de versÃ£o. O restante do
  mÃ³dulo (rotas, telas, aba no `/controle`, testes) fica como item futuro do TODO.
- **Alternativas descartadas:** (a) reescrever a 0.7.1 publicada sem o WIP â€” viola "release
  publicada nunca Ã© reescrita" e deixaria conteÃºdo no ar sem commit; (b) stash do WIP â€”
  perderia trabalho legÃ­timo e deixaria a release publicada inconsistente com o commit.
- **Impacto:** produÃ§Ã£o com R2 ativo verificado ponta a ponta (`SUP-2026-000003`, anexo
  com round-trip idÃªntico); D1 remoto na migration 0023; nenhuma rota/tela referencia as
  tabelas de PatrimÃ´nio (fundaÃ§Ã£o inerte). ResÃ­duo: o pedido de teste ficou na fila do
  suporte como descartÃ¡vel.

## D-57 â€” PatrimÃ´nio sem exclusÃ£o de ativos e categorias no fluxo diÃ¡rio (24/10/2026) â€” VALIDADO

- **Contexto:** a fundaÃ§Ã£o do PatrimÃ´nio (migration 0023) existia desde a 0.7.1, mas
  sem API, telas, integraÃ§Ã£o com o `/controle` ou testes. O mÃ³dulo precisava decidir
  o que acontece com um ativo que sai de operaÃ§Ã£o e onde as categorias sÃ£o mantidas.
- **DecisÃ£o (ativos):** ativos **nunca sÃ£o excluÃ­dos**. `retired` (baixado) e
  `disposed` (descartado) sÃ£o estados terminais, exigem `assets.manage`, bloqueiam
  novas movimentaÃ§Ãµes e preservam o histÃ³rico; a tela mostra um aviso e mantÃ©m a
  consulta disponÃ­vel. A alternativa de exclusÃ£o fÃ­sica foi descartada porque
  apagaria a rastreabilidade de aquisiÃ§Ã£o, responsÃ¡vel e movimentaÃ§Ãµes.
- **DecisÃ£o (categorias):** criaÃ§Ã£o e ediÃ§Ã£o ficam em `/patrimonio` (uso diÃ¡rio,
  junto do cadastro de ativos); a exclusÃ£o com prÃ©via de impacto fica na aba
  **Categorias de patrimÃ´nio** da Central de Controle (`asset_category`). Categoria
  com ativos Ã© arquivada, nÃ£o apagada. A alternativa de manter todo o CRUD apenas
  no `/controle` foi descartada por afastar o cadastro do fluxo de patrimÃ´nio.
- **DecisÃ£o (atomicidade):** toda operaÃ§Ã£o (transferÃªncia, atribuiÃ§Ã£o, situaÃ§Ã£o,
  condiÃ§Ã£o, manutenÃ§Ã£o, inventÃ¡rio) grava `asset_movements` e auditoria no mesmo
  lote D1, com autor, motivo e resumo; nÃ£o existe movimentaÃ§Ã£o sem rastro.
- **DecisÃ£o (datas):** datas sem hora sÃ£o gravadas ao meio-dia UTC. `new
  Date("2026-10-01")` Ã© meia-noite UTC e, exibido em UTC-3, mostrava o dia
  anterior no histÃ³rico. O meio-dia mantÃ©m o dia correto na maior parte dos fusos.
- **Impacto:** release 0.8.0 com API `/api/assets`, telas, anexos de ativo, aba no
  `/controle`, 10 testes novos (204/204 em 24 arquivos) e sem migration nova. A
  verificaÃ§Ã£o Playwright local cobriu desktop e mobile; em produÃ§Ã£o a versÃ£o 0.8.0
  foi confirmada e `/api/assets` responde 401 sem sessÃ£o.

## D-59 â€” MÃ³dulo LGPD: consentimento para tratamento de dados (Art. 8Âº, Lei 13.709/2018) (24/10/2026) â€” VALIDADO

- **Contexto:** sequÃªncia direta do D-58 (base legal). O segundo requisito de Alta prioridade do mapeamento LGPD Ã© o consentimento (Art. 8Âº): manifestaÃ§Ã£o de vontade por escrito ou outro meio, clÃ¡usula destacada quando escrito, Ã´nus da prova do controlador, finalidades determinadas e revogaÃ§Ã£o a qualquer momento.
- **DecisÃ£o:** implementar consentimento como segundo requisito do Art. 7Âº/8Âº â€” depende da base legal e das operaÃ§Ãµes de tratamento (jÃ¡ implementadas no D-58), de baixo esforÃ§o (cadastro + prova de manifestaÃ§Ã£o) e desacoplado dos requisitos restantes (direitos do titular, registro de operaÃ§Ãµes, seguranÃ§a, encarregado, incidente).
- **Banco:** migration `0025_consents.sql` â€” tabelas `data_subjects` (titulares: cÃ³digo, nome, e-mail, documento, funÃ§Ã£o, ativo/inativo) e `consents` (vincula titular + operaÃ§Ã£o + base legal 'consentimento', com meio, versÃ£o do texto, clÃ¡usula destacada, IP, user-agent, status ativo/revogado/expirado, data da revogaÃ§Ã£o, motivo). Consentimentos nunca sÃ£o apagados: revogados ficam com status + data + responsÃ¡vel para servir como prova (Ã´nus do controlador). NÃ£o permite consentimento ativo duplicado para o mesmo titular + operaÃ§Ã£o. Regras do Art. 8Âº: consentimento por escrito exige clÃ¡usula destacada.
- **Worker:** `src/worker/consents.ts` â€” CRUD de titulares e consentimentos, listagem com paginaÃ§Ã£o/filtro, obtenÃ§Ã£o por cÃ³digo, criaÃ§Ã£o com validaÃ§Ãµes (titular ativo, operaÃ§Ã£o ativa, base legal = consentimento, sem duplicata ativa, clÃ¡usula destacada se escrito), atualizaÃ§Ã£o (somente ativos), revogaÃ§Ã£o (status revoked + data + responsÃ¡vel + motivo). Grava trilha no `audit_log` (module `consent`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/consents.ts` â€” `GET/POST /api/consent/subjects`, `PATCH /api/consent/subjects/:id`, `GET/POST /api/consent/`, `PATCH /api/consent/:id`, `POST /api/consent/:id/revoke`, `GET /api/consent/subjects/:subjectId/consents`. ValidaÃ§Ã£o com Zod, `requirePermission`.
- **Cliente:** `src/client/pages/consents.tsx` â€” duas abas (titulares de dados, consentimentos), cadastro/ediÃ§Ã£o de titulares, cadastro/ediÃ§Ã£o de consentimento com seleÃ§Ã£o de titular/operaÃ§Ã£o/base legal, meio, versÃ£o do texto, clÃ¡usula destacada, IP e user-agent, revogaÃ§Ã£o de consentimento, roteiro por permissÃ£o (`consent.view`/`consent.manage`).
- **IntegraÃ§Ã£o:** montado em `src/worker/index.ts` (`app.route("/api/consent", consentRoutes)`) e `src/client/app/router.tsx` (`/consent`, guarda `PERMISSIONS.CONSENT_VIEW`). Novas permissÃµes em `src/shared/permissions.ts` (grupo "LGPD - Consentimento"); tipos em `src/shared/types.ts`.
- **EvidÃªncia:** `npm run check` (typecheck, lint, check:api 64Ã—165) verdes; build do cliente OK (`consents-Cn6bDG0c.js`, 8,78 kB). Testes de unidade do D1 falham por erro prÃ©-existing de FOREIGN KEY no setup do D1 de teste (nÃ£o relacionado a esta migration). NÃ£o publicado: release pendente da decisÃ£o do titular.

## D-58 â€” MÃ³dulo LGPD: bases legais e operaÃ§Ãµes de tratamento (Arts. 7Âº e 37, Lei 13.709/2018) (24/10/2026) â€” VALIDADO

- **Contexto:** empresa de contabilidade usa o Facil e precisa enquadrar critÃ©rios legais. O mÃ³dulo `juridico-brasileiro` (acervo externo `ctresb/leis`, commit `15eb09b...`, Ã­ndice SQLite+FTS5 em `D:\JURBR`) localizou a Lei 13.709/2018 (LGPD) e resoluÃ§Ãµes do CFC, mas nÃ£o a Lei 8.934/1994. ImplementaÃ§Ã£o feita no Facil para registro prÃ³prio de bases legais e operaÃ§Ãµes de tratamento.
- **DecisÃ£o:** implementar primeiro o registro de base legal (Art. 7Âº) â€” Ã© fundacional (consentimento, exclusÃ£o, direitos do titular e registro de operaÃ§Ãµes dependem dele), de baixo esforÃ§o (cadastro/metadados) e desacoplado dos demais requisitos de Alta prioridade (consentimento, direitos do titular, registro de operaÃ§Ãµes, seguranÃ§a, encarregado, incidente).
- **Banco:** migration `0024_legal_basis.sql` â€” tabelas `legal_bases` (cÃ³digo, nome, referÃªncia ao artigo, ativo/inativo) e `data_processing_operations` (vinculada a exatamente uma base legal, com finalidade, categorias de dados/titulares, prazo de guarda, controlador, contato do DPO, ativo/inativo). Bases nunca sÃ£o apagadas: desativadas e preservadas para auditoria. PermissÃµes `legal.view` e `legal.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/legal.ts` â€” listagem/paginaÃ§Ã£o/filtro, obtenÃ§Ã£o, criaÃ§Ã£o e atualizaÃ§Ã£o de bases legais e operaÃ§Ãµes. Valida: base legal existe e estÃ¡ ativa antes de criar/alterar operaÃ§Ã£o; cÃ³digo Ãºnico. Grava trilha no `audit_log` (module `legal`, aÃ§Ã£o antes/depois) no mesmo lote D1.
- **Rotas:** `src/worker/routes/legal.ts` â€” `GET /api/legal/bases/catalog`, `POST /api/legal/bases`, `PATCH /api/legal/bases/:id`, `GET/POST /api/legal/operations`, `PATCH /api/legal/operations/:id`. ValidaÃ§Ã£o com Zod, `requirePermission`.
- **Ãndices (0030):** migration `0030_data_processing_operations.sql` â€” sÃ³ Ã­ndices idempotentes (`IF NOT EXISTS`) sobre `data_processing_operations` (por `legal_base_id`, `is_active`, `created_at`, `code` Ãºnico); a tabela nasceu na `0024`.
- **Cliente:** `src/client/pages/legal.tsx` â€” duas abas (bases legais, operaÃ§Ãµes de tratamento), cadastro/ediÃ§Ã£o em diÃ¡logo, seleÃ§Ã£o de base legal, chips de categorias de dados/titulares, estatÃ­sticas, roteiro por permissÃ£o (`legal.view`/`legal.manage`).
- **IntegraÃ§Ã£o:** montado em `src/worker/index.ts` (`app.route("/api/legal", legalRoutes)`) e `src/client/app/router.tsx` (`/legal`, guarda `PERMISSIONS.LEGAL_VIEW`). Novas permissÃµes em `src/shared/permissions.ts` (grupo "LGPD - Base legal"); tipos em `src/shared/types.ts`.
- **EvidÃªncia:** `npm run check` (typecheck, lint, check:api 50Ã—119) verdes; build do cliente OK; `legal-C9Uh8yny.js` gerado (9,64 kB). Testes de unidade do D1 falham por erro prÃ©-existing de FOREIGN KEY no setup do D1 de teste (nÃ£o relacionado a esta migration). NÃ£o publicado: release pendente da decisÃ£o do titular.

## D-60 â€” MÃ³dulo LGPD: encarregado (DPO) para tratamento de dados (Art. 41, Lei 13.709/2018) (24/10/2026) â€” VALIDADO

- **Contexto:** terceiro requisito de Alta prioridade do mapeamento LGPD (apÃ³s base legal D-58 e consentimento D-59). O encarregado (DPO) Ã© exigido pelo Art. 41: o controlador deverÃ¡ indicar encarregado, divulgar identidade e contato publicamente, e o encarregado aceita reclamaÃ§Ãµes, recebe comunicaÃ§Ãµes da autoridade nacional, orienta funcionÃ¡rios e executa demais atribuiÃ§Ãµes. Ã‰ prÃ©-requisito para a comunicaÃ§Ã£o de incidente (Art. 48).
- **DecisÃ£o:** implementar encarregado como terceiro requisito do LGPD â€” depende apenas da infraestrutura de usuÃ¡rios (jÃ¡ existente), de baixo esforÃ§o (cadastro com ativo/inativo, sÃ³ um ativo por vez) e desacoplado dos requisitos restantes (direitos do titular, registro de operaÃ§Ãµes, seguranÃ§a, incidente).
- **Banco:** migration `0026_dpo.sql` â€” tabela `data_protection_officers` (cÃ³digo, nome, e-mail, telefone, departamento, data de inÃ­cio, data de tÃ©rmino, ativo/inativo, quem criou/deativou, motivo). SÃ³ um encarregado ativo por vez: ao criar um novo, o anterior Ã© desativado automaticamente com auditoria. Nunca Ã© apagado: desativado com data e motivo. PermissÃµes `dpo.view` e `dpo.manage` concedidas a admin, gerente, diretor e DPO (view).
- **Worker:** `src/worker/dpo.ts` â€” listagem, obtenÃ§Ã£o, obtenÃ§Ã£o do ativo, obtenÃ§Ã£o por cÃ³digo, criaÃ§Ã£o, atualizaÃ§Ã£o e desativaÃ§Ã£o. Valida: cÃ³digo e e-mail Ãºnicos; sÃ³ um ativo por vez (desativa o anterior automaticamente); nÃ£o permite desativar jÃ¡ inativo. Grava trilha no `audit_log` (module `dpo`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/dpo.ts` â€” `GET/POST /api/dpo/`, `GET /api/dpo/active`, `PATCH /api/dpo/:id`, `POST /api/dpo/:id/deactivate`. ValidaÃ§Ã£o com Zod, `requirePermission`.
- **Cliente:** `src/client/pages/dpo.tsx` â€” listagem de encarregados, exibiÃ§Ã£o do ativo vigente, cadastro/ediÃ§Ã£o em diÃ¡logo, desativaÃ§Ã£o, roteiro por permissÃ£o (`dpo.view`/`dpo.manage`).
- **IntegraÃ§Ã£o:** montado em `src/worker/index.ts` (`app.route("/api/dpo", dpoRoutes)`) e `src/client/app/router.tsx` (`/dpo`, guarda `PERMISSIONS.DPO_VIEW`). Novas permissÃµes em `src/shared/permissions.ts` (grupo "LGPD - Encarregado (DPO)"); tipos em `src/shared/types.ts`.
- **EvidÃªncia:** `npm run check` (typecheck, lint, check:api 66Ã—169) verdes; build do cliente OK (`dpo-ImjDclGS.js`, 4,38 kB). Testes de unidade do D1 falham por erro prÃ©-existing de FOREIGN KEY no setup do D1 de teste (nÃ£o relacionado a esta migration). NÃ£o publicado: release pendente da decisÃ£o do titular.

## D-61 â€” MÃ³dulo LGPD: direitos do titular (Arts. 18 e 19, Lei 13.709/2018) (24/10/2026) â€” VALIDADO

- **Contexto:** quarto requisito de Alta prioridade do mapeamento LGPD (apÃ³s base legal D-58, consentimento D-59 e encarregado D-60). Os Arts. 18 e 19 garantem ao titular o direito de acesso, correÃ§Ã£o, eliminaÃ§Ã£o, portabilidade, revogaÃ§Ã£o de consentimento, informaÃ§Ã£o de compartilhamento, consequÃªncias da negativa e confirmaÃ§Ã£o de tratamento, com resposta em atÃ© 15 dias.
- **DecisÃ£o:** implementar direitos do titular como quarto requisito do LGPD â€” depende dos titulares (D-59) e operaÃ§Ãµes de tratamento (D-58), de mÃ©dio esforÃ§o (cadastro de solicitaÃ§Ã£o com status e prazo), desacoplado dos requisitos restantes (seguranÃ§a Art. 46/49 e incidente Art. 48).
- **Banco:** migration `0027_data_subject_requests.sql` â€” tabela `data_subject_requests` (cÃ³digo, titular vinculado, tipo de direito: acesso/correÃ§Ã£o/eliminaÃ§Ã£o/portabilidade/revogaÃ§Ã£o/informaÃ§Ã£o/consequÃªncias/outro, status: recebido/em_andamento/respondido/rejeitado, data da solicitaÃ§Ã£o, prazo de 15 dias, data da resposta, resumo e detalhes da resposta, responsÃ¡vel, criador). Nunca Ã© apagada: apenas atualizada de status/resposta, preservando auditoria para provar o cumprimento do prazo legal. PermissÃµes `dsr.view` e `dsr.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/data_subject_requests.ts` â€” CRUD de solicitaÃ§Ãµes, listagem com filtro, obtenÃ§Ã£o por cÃ³digo, criaÃ§Ã£o com validaÃ§Ã£o (titular ativo, prazo de 15 dias calculado automaticamente), atualizaÃ§Ã£o de status/resposta. Grava trilha no `audit_log` (module `dsr`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/dsr.ts` â€” `GET/POST /api/dsr/`, `GET /api/dsr/subjects/:subjectId`, `PATCH /api/dsr/:id`. ValidaÃ§Ã£o com Zod, `requirePermission`.
- **Cliente:** `src/client/pages/data-subject-requests.tsx` â€” listagem de solicitaÃ§Ãµes com filtro, cadastro/ediÃ§Ã£o em diÃ¡logo, seleÃ§Ã£o de titular/tipo de direito/data/status/resumo/detalhes/responsÃ¡vel, exibiÃ§Ã£o do prazo de 15 dias, roteiro por permissÃ£o (`dsr.view`/`dsr.manage`).
- **IntegraÃ§Ã£o:** montado em `src/worker/index.ts` (`app.route("/api/dsr", dsrRoutes)`) e `src/client/app/router.tsx` (`/dsr`, guarda `PERMISSIONS.DSR_VIEW`). Novas permissÃµes em `src/shared/permissions.ts` (grupo "LGPD - Direitos do titular"); tipos em `src/shared/types.ts`.
- **EvidÃªncia:** `npm run check` (typecheck, lint, check:api 67Ã—172) verdes; build do cliente OK (`data-subject-requests-Dsbg8PK6.js`, 5,89 kB). Testes de unidade do D1 falham por erro prÃ©-existing de FOREIGN KEY no setup do D1 de teste (nÃ£o relacionado a esta migration). NÃ£o publicado: release pendente da decisÃ£o do titular.

## D-62 â€” MÃ³dulo LGPD: medidas de seguranÃ§a (Arts. 46 e 49, Lei 13.709/2018) (24/10/2026) â€” VALIDADO

- **Contexto:** quinto requisito de Alta prioridade do mapeamento LGPD (apÃ³s base legal D-58, consentimento D-59, encarregado D-60 e direitos do titular D-61). O Art. 46 exige medidas de seguranÃ§a tÃ©cnicas e administrativas aptas a proteger dados pessoais de acessos nÃ£o autorizados e situaÃ§Ãµes acidentais/ilÃ­citas, desde a concepÃ§Ã£o atÃ© a execuÃ§Ã£o; o Art. 49 exige sistemas estruturados conforme requisitos de seguranÃ§a, boas prÃ¡ticas e governanÃ§a.
- **DecisÃ£o:** implementar como **inventÃ¡rio de medidas de seguranÃ§a** â€” a evidÃªncia concreta de conformidade nÃ£o Ã© uma Ãºnica funcionalidade, mas o registro organizado de cada medida (tÃ©cnica/administrativa), com categoria, status de implementaÃ§Ã£o, responsÃ¡vel, periodicidade de revisÃ£o e evidÃªncia. De baixo-mÃ©dio esforÃ§o (cadastro + revisÃµes) e desacoplado do incidente (Art. 48).
- **Banco:** migration `0028_security_measures.sql` â€” tabela `security_measures` (cÃ³digo, nome, descriÃ§Ã£o, tipo tÃ©cnico/administrativa, categoria: criptografia/controle de acesso/backup/logs/treinamento/resposta a incidentes/governanÃ§a/rede/outro, status de implementaÃ§Ã£o: implementada/parcial/planejada/nÃ£o implementada, responsÃ¡vel, periodicidade de revisÃ£o, Ãºltima e prÃ³xima revisÃ£o, evidÃªncia, ativo/inativo, desativada com data/responsÃ¡vel/motivo). Nunca Ã© apagada: desativada com rastro. PermissÃµes `sec.view` e `sec.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/security_measures.ts` â€” listagem com filtro (tipo, categoria, status, ativo, busca), obtenÃ§Ã£o por id/cÃ³digo, ativas, criaÃ§Ã£o (cÃ³digo e e-mail Ãºnicos), atualizaÃ§Ã£o e desativaÃ§Ã£o. Grava trilha no `audit_log` (module `sec`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/sec.ts` â€” `GET/POST /api/sec/`, `GET /api/sec/active`, `PATCH /api/sec/:id`, `POST /api/sec/:id/deactivate`. ValidaÃ§Ã£o com Zod (enums de tipo/categoria/status), `requirePermission`.
- **Cliente:** `src/client/pages/security-measures.tsx` â€” listagem com badges de situaÃ§Ã£o, contagem de medidas ativas, cadastro/ediÃ§Ã£o em diÃ¡logo com todos os campos, desativaÃ§Ã£o, roteiro por permissÃ£o (`sec.view`/`sec.manage`).
- **IntegraÃ§Ã£o:** montado em `src/worker/index.ts` (`app.route("/api/sec", secRoutes)`) e `src/client/app/router.tsx` (`/seguranca`, guarda `PERMISSIONS.SEC_VIEW`). Novas permissÃµes em `src/shared/permissions.ts` (grupo "LGPD - Medidas de seguranÃ§a"); tipos em `src/shared/types.ts`.
- **EvidÃªncia:** `npm run check` (typecheck, lint, check:api 68Ã—176) verdes; build do cliente OK. NÃ£o publicado: release pendente da decisÃ£o do titular.

## D-63 â€” MÃ³dulo LGPD: incidentes de seguranÃ§a (Art. 48, Lei 13.709/2018) (24/10/2026) â€” VALIDADO

- **Contexto:** sexto e Ãºltimo requisito de Alta prioridade do mapeamento LGPD (apÃ³s base legal D-58, consentimento D-59, encarregado D-60, direitos do titular D-61 e medidas de seguranÃ§a D-62). O Art. 48 exige que o controlador comunique Ã  autoridade nacional (ANPD) e ao titular incidentes de seguranÃ§a que possam acarretar risco/dano relevante, mencionando no mÃ­nimo: natureza dos dados afetados (I), titulares envolvidos (II), medidas de seguranÃ§a utilizadas (III), riscos (IV), motivo da demora (V) e medidas de reversÃ£o/mitigaÃ§Ã£o (VI).
- **DecisÃ£o:** implementar incidentes como registro estruturado com **os seis elementos da comunicaÃ§Ã£o obrigatÃ³ria como campos explÃ­citos**, garantindo que nenhum item do Â§1Âº do Art. 48 seja esquecido. Depende do encarregado/DPO (D-60), de mÃ©dio esforÃ§o e desacoplado.
- **Banco:** migration `0029_security_incidents.sql` â€” tabela `security_incidents` (cÃ³digo, tÃ­tulo, descriÃ§Ã£o/natureza, gravidade baixa/mÃ©dia/alta/crÃ­tica, data de detecÃ§Ã£o, dados afetados, titulares envolvidos, medidas de seguranÃ§a, riscos, motivo da demora, medidas mitigadoras, status detectado/em_anÃ¡lise/comunicando/comunicado/resolvido, comunicaÃ§Ã£o Ã  ANPD, comunicaÃ§Ã£o aos titulares, meio da comunicaÃ§Ã£o, responsÃ¡vel, resoluÃ§Ã£o). Nunca Ã© apagado: resolvido Ã© imutÃ¡vel como prova. PermissÃµes `incident.view` e `incident.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/security_incidents.ts` â€” listagem com filtro (status, gravidade, busca), obtenÃ§Ã£o por id/cÃ³digo, criaÃ§Ã£o (contador sequencial INC-AAAA-NNNNNN), atualizaÃ§Ã£o (incidente resolvido nÃ£o volta a outro status). Grava trilha no `audit_log` (module `incident`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/incident.ts` â€” `GET/POST /api/incident/`, `PATCH /api/incident/:id`. ValidaÃ§Ã£o com Zod (enums de gravidade/status), `requirePermission`.
- **Cliente:** `src/client/pages/security-incidents.tsx` â€” listagem com badges de gravidade/status e indicador de notificaÃ§Ã£o Ã  ANPD, cadastro/ediÃ§Ã£o em diÃ¡logo amplo com os seis elementos do Art. 48 Â§1Âº rotulados artigo por artigo, campos de comunicaÃ§Ã£o/resoluÃ§Ã£o visÃ­veis sÃ³ na ediÃ§Ã£o, roteiro por permissÃ£o (`incident.view`/`incident.manage`).
- **IntegraÃ§Ã£o:** montado em `src/worker/index.ts` (`app.route("/api/incident", incidentRoutes)`) e `src/client/app/router.tsx` (`/incidentes`, guarda `PERMISSIONS.INCIDENT_VIEW`). Novas permissÃµes em `src/shared/permissions.ts` (grupo "LGPD - Incidentes de seguranÃ§a"); tipos em `src/shared/types.ts`.
- **EvidÃªncia:** `npm run check` (typecheck, lint, check:api 69Ã—178) verdes; build do cliente OK. NÃ£o publicado: release pendente da decisÃ£o do titular.

## D-64 â€” Motion de verdade: entrada do login + transiÃ§Ã£o de rotas (28/11/2026) â€” VALIDADO

- **Contexto:** o sistema tinha micro-motion em overlays (D-40: diÃ¡logo, gaveta, pop, toast, 120â€“260 ms), mas pÃ¡ginas montavam estÃ¡ticas â€” o login surgia de uma vez sobre o papel de parede e a troca de rotas era um corte seco. Pedido do titular: motion de verdade, comeÃ§ando pelo login.
- **Gate (skill animate):** login Ã© ocasional (poucas vezes/dia) â†’ animaÃ§Ã£o padrÃ£o + orÃ§amento de delight na entrada, OK. PropÃ³sito: evitar a mudanÃ§a brusca + indicaÃ§Ã£o de estado (o alerta de erro re-dispara o pop-in por key). NavegaÃ§Ã£o entre rotas Ã© dezenal/dia â†’ quase imperceptÃ­vel (200 ms). Ãcones: sÃ³ entrada com stagger, nada contÃ­nuo.
- **DecisÃ£o:** sÃ³ CSS, sem biblioteca nova (ferramenta mais barata; padroes-codigo Â§20). SÃ³ opacity + transform. Curva existente --ease-out-soft mantida (estender tokens, nÃ£o forkar). CartÃ£o 420 ms (tier modal), itens 300 ms com stagger de 70 ms via --reveal-i, logo 450 ms (scale .92â†’1), rota 200 ms. Field ganhou style opcional (aditivo, sem quebra) para o stagger.
- **Acessibilidade:** bloco prefers-reduced-motion estendido com animation-delay zerado â€” sem isso o stagger deixaria a tela em branco pelo atraso mesmo com a animaÃ§Ã£o zerada.
- **TransiÃ§Ã£o de rota:** invÃ³lucro com key por pathname sobre o Outlet no AppShell; mesma pathname (sÃ³ query) nÃ£o re-anima. Remonta o que a troca de rota jÃ¡ remontaria â€” sem custo extra.
- **EvidÃªncia:** npm run check verde (typecheck, lint, check:api 69Ã—178, 204/204 em 24 arquivos); vite build OK; capturas Playwright do login (desktop, mobile 390 px, reduced-motion, erro, dashboard pÃ³s-login) em ux-shots/0.10.0-*.png, sem overflow. Release 0.10.0 publicada: assinatura Ed25519 (215 arquivos, tree 6da63985, 27/11/2026 23:26:25 -03:00), verify OK, Worker cd9abfc8, produÃ§Ã£o conferida nos dois endpoints. Sem migration.
- **Higiene:** bloco original chegou com escapes/controles (append via shell interpretou crases) e o arquivo misturava latin-1/UTF-8; normalizado para UTF-8 puro em 28/11. MemÃ³ria operacional nÃ£o exige versÃ£o.

## D-65 â€” VersÃ£o visÃ­vel no rodapÃ© do login e do sistema (28/11/2026) â€” VALIDADO

- **Contexto:** a versÃ£o sÃ³ existia na API (`/build-info.json`, `/api/health`); quem abre o sistema nÃ£o tinha como saber em qual release estÃ¡.
- **DecisÃ£o:** hook `useAppVersion` (`src/client/lib/version.tsx`) lÃª o `/build-info.json` pÃºblico do build em execuÃ§Ã£o â€” versÃ£o do deploy real, nunca literal descolado do `package.json`. Promise em cache no mÃ³dulo (um fetch por sessÃ£o); falha silenciosa (sem versÃ£o, sem tag). Exibido como `Â· vX.Y.Z` no rodapÃ© do login e no rodapÃ© do `AppShell`.
- **EvidÃªncia:** typecheck + lint + check:api verdes; 204/204; captura do rodapÃ© em `ux-shots/0.10.1-*.png` (login mostra `Â· v0.10.0` no build local, `Â· v0.10.1` em produÃ§Ã£o). Release **0.10.1** publicada: assinatura Ed25519 (216 arquivos, tree `37d20469â€¦`, 27/11/2026 23:46:15 âˆ’03:00), `verify` OK, Worker `f7d0649b-bfb9-4ec8-836c-6c418642f9a9`, produÃ§Ã£o conferida nos dois endpoints. Sem migration.

## D-67 â€” Cascata de entrada no conteÃºdo de todas as rotas (28/11/2026) â€” VALIDADO

- **Contexto:** pedido do titular â€” o motion do login (D-64) era o Ãºnico gesto
  de entrada do produto; o restante do sistema montava estÃ¡tico apÃ³s a transiÃ§Ã£o
  de rota. Pedido: o mesmo gesto (itens surgindo aos poucos) no sistema todo,
  mais discreto que o login, perceptÃ­vel sem exagero.
- **DecisÃ£o:** sÃ³ CSS, sem tocar nas 30 pÃ¡ginas: classe `facil-reveal-group` no
  invÃ³lucro da rota (`layout.tsx`, jÃ¡ remontado por pathname) + regras em
  `styles.css` que animam filhos diretos e filhos de `space-y-2..5` e `grid`
  (8 px de subida, 260 ms, 45 ms por degrau com teto no 8Âº item â‰ˆ 575 ms no
  total). `prefers-reduced-motion` global jÃ¡ zera tudo. Telas pÃºblicas fora do
  `AppShell` (login, suporte pÃºblico) mantÃªm o prÃ³prio motion.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.10.3** publicada (commit `a29ada9`, tag `v0.10.3`,
  tree `5981f490â€¦`, Worker `df210f83`). Sem mudanÃ§a de API/banco.

## D-66 â€” Responsividade mobile: empilhar no mobile, lado a lado no desktop (28/11/2026) â€” VALIDADO

- **Contexto:** relato do usuÃ¡rio (P-26) â€” campos saltam para fora da viewport no
  mobile. Auditoria achou 25 pontos reais em 9 arquivos, concentrados nos mÃ³dulos
  LGPD 0.9.0 (sem varredura mobile na release) + 4 tabelas de compras com
  `overflow-hidden` + header do support + footers do structure.
- **DecisÃ£o:** padrÃ£o mobile-first em todo header/form/tabela novo:
  `flex-col sm:flex-row`, `grid-cols-1 sm:grid-cols-2`, tabs sempre com
  `overflow-x-auto`, footers sempre com `flex-wrap`, tabelas artesanais sempre com
  wrapper `overflow-x-auto` + `min-w-[...]` (igual ao `.table-scroll` do Table).
  `Dialog wide` mantido â€” jÃ¡ Ã© bottom-sheet `w-full` no mobile.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.10.2** publicada (commit `a321f57`, tag `v0.10.2`).
  Sem mudanÃ§a de API/banco.

## D-68 â€” PWA instalÃ¡vel Fase 1: manifest, sem service worker (30/11/2026) â€” VALIDADO

- **Contexto:** pedido do titular â€” melhoria no "aplicativo mobile". O Facil Ã©
  web responsivo sem manifest: nenhum celular oferece instalaÃ§Ã£o na home.
- **DecisÃ£o:** Fase 1 sÃ³ com estÃ¡tico, sem tocar no Worker: `manifest.webmanifest`
  (standalone, pt-BR, theme `#0f766e`, Ã­cones 180 + 256 jÃ¡ existentes) em
  `src/client/public/` + link/metas em `src/client/index.html`
  (`mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`,
  `apple-mobile-web-app-title`). CSP jÃ¡ liberava `manifest-src 'self'`.
- **Limite honesto:** sem Ã­cone 512 nÃ£o hÃ¡ prompt automÃ¡tico no Android
  (pendente Fase 2, junto com service worker/offline e bottom nav); iOS
  "Adicionar Ã  Tela de InÃ­cio" funciona via `apple-touch-icon`.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.12.1** publicada (commit `aeb9947`, tag `v0.12.1`,
  tree `5ec2ba2câ€¦`, Worker `8e49ec2c`, produÃ§Ã£o em 0.12.1 nos dois endpoints).
  Sem mudanÃ§a de API/banco.

## D-69 â€” Remove aba "AdministraÃ§Ã£o" duplicada em ConfiguraÃ§Ãµes (30/11/2026) â€” VALIDADO

- **Contexto:** relato do titular â€” as abas "VisÃ£o geral" e "AdministraÃ§Ã£o"
  mostravam as mesmas informaÃ§Ãµes. Causa: `AdministrationSection`
  (`settings.tsx`) sÃ³ retornava `<OverviewSection />`, conteÃºdo idÃªntico.
- **DecisÃ£o:** aba removida do `navItems`; `section === "administracao"` agora
  renderiza `<Navigate to="/configuracoes" replace />` (favoritos e links
  profundos preservados). Componente morto apagado, `canAny` removido do
  `SettingsPage` (sÃ³ o `OverviewSection` usa).
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.12.2** publicada (commit `b16e920`, tag `v0.12.2`,
  tree `01df903câ€¦`, Worker `b1f08557`, produÃ§Ã£o em 0.12.2). Sem mudanÃ§a de
  API/banco.

## D-71 â€” ConfiguraÃ§Ãµes: sem abas, sem "Voltar ao painel" (30/11/2026) â€” VALIDADO

- **Contexto:** relato do titular â€” a barra de abas (VisÃ£o geral, AparÃªncia,
  Geral...) duplicava os cards da visÃ£o geral, e o "Voltar ao painel" no
  cabeÃ§alho era redundante com o menu lateral.
- **DecisÃ£o:** abas removidas (navegaÃ§Ã£o sÃ³ pelos cards; URLs das seÃ§Ãµes
  intactas; cada seÃ§Ã£o mantÃ©m "Voltar Ã s configuraÃ§Ãµes"); `backTo="/"` removido
  do `PageHeader` de ConfiguraÃ§Ãµes. Commit isolado `c534e76` (sÃ³ `settings.tsx`,
  arquivo intocado pelo kit) para reaplicaÃ§Ã£o sobre a 0.12.2 se o kit for
  revertido (`git checkout pre-uikit` + `cherry-pick c534e76`).
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.13.2** publicada (release commit `1f4f3cd`, tag
  `v0.13.2`, tree `6559e93dâ€¦`, Worker `d65b1a9f`, produÃ§Ã£o em 0.13.2).
  Sem mudanÃ§a de API/banco.

## D-70 â€” Kit corporate aplicado: Ã­cones + tokens + skeleton (30/11/2026) â€” VALIDADO

- **Contexto:** pedido do titular â€” aplicar o ui-kit prÃ³prio (`D:\DEV\Opencode\ui-kit`,
  436 itens: 49 Ã­cones, 4 temas, blocos, loading, motion, sons). Auditoria prÃ©via:
  13 Ã­cones do Facil tÃªm equivalente 1:1 no kit; 16 sÃ£o customs sem equivalente
  (gauge, ticket, wrench, chart, shield, palette, paperclip, boia, sliders...);
  2 pares divergem em sentido (chevron-right vs chevron-down; help boia vs
  help-circle) e foram preservados; Corporativo do Facil era azul, kit Ã© teal/navy.
- **DecisÃ£o (Fase A+B, sons fora):** (A) 13 paths trocados pelos oficiais do kit,
  customs mantidos, `className` em todos os 29; (B) tokens corporate-finance no
  tema Corporativo (brand teal, slate padrÃ£o, radius 4/8/12/16, traÃ§o 2) +
  `Skeleton` (CSS shimmer + componente) nos 6 painÃ©is e na guarda. Sons
  recusados (app corporativo; acessibilidade/ambiente). Serifada do kit e blocos
  HTMLâ†’React ficam como pendentes.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.13.0** publicada (commit `db00739`, tag `v0.13.0`,
  tree `9c3dfc86â€¦`, Worker `4f17c8c2`, produÃ§Ã£o em 0.13.0). Rede de seguranÃ§a:
  tag `pre-uikit` no estado 0.12.2. Sem mudanÃ§a de API/banco.

## D-72 â€” Menu lateral no kit corporate (30/11/2026) â€” VALIDADO

- **Contexto:** pedido do titular apÃ³s aprovar a Fase A+B â€” trocar tambÃ©m os
  Ã­cones do menu lateral pela biblioteca corporate.
- **DecisÃ£o:** 9 itens com paths oficiais do kit (home, pasta, arquivo, lista,
  cadeado, envelope, engrenagem Ã—2, ajuda). Boia do Suporte sai (vira
  ajuda-padrÃ£o; restaurÃ¡vel sob pedido). Gauge fica sÃ³ no card Estrutura.
  `HomeIcon` novo para os painÃ©is; `DashboardIcon` preservado.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.14.0** publicada (commit `6019235`, tag `v0.14.0`,
  tree `8c028c36â€¦`, Worker `77589fee`, produÃ§Ã£o em 0.14.0). Sem mudanÃ§a de
  API/banco.

## D-73 â€” Auditoria total dos Ã­cones com Lucide oficial (30/11/2026) â€” VALIDADO

- **Contexto:** titular pediu revisÃ£o de TODOS os Ã­cones (nÃ£o sÃ³ Estoque/
  Consumo) com referÃªncia externa antes de escolher. Pesquisa no Lucide oficial
  (ISC, mesma licenÃ§a do kit).
- **DecisÃ£o:** 12 paths oficiais adotados â€” menu: galpÃ£o (`warehouse`),
  pacote com baixa (`package-minus`), templo (`landmark`), bilhete (`ticket`),
  chave (`wrench`); ConfiguraÃ§Ãµes/cartÃµes: pacote (`package`), rede (`network`),
  etiquetas (`tags`), paleta, clipe, grÃ¡fico-coluna, escudo-check, sair, refresh.
  Novos: `PackageIcon`, `StructureIcon`, `TagsIcon`. Gauge removido (sem uso).
  Incidente: script trocou clipe/aviÃ£o entre si â€” detectado em revisÃ£o e
  corrigido antes do release.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.14.1** publicada (commit `3c1728f`, tag `v0.14.1`,
  tree `7458325aâ€¦`, Worker `c5f6286f`, produÃ§Ã£o em 0.14.1). Sem mudanÃ§a de
  API/banco.

## D-74 â€” PWA Fase 2: instalÃ¡vel + offline bÃ¡sico (30/11/2026) â€” VALIDADO

- **Contexto:** fechar o ciclo mobile â€” prompt de instalaÃ§Ã£o no Android exigia
  Ã­cone 512, e nÃ£o havia shell offline.
- **DecisÃ£o:** Ã­cones 192/512/maskable gerados do `apple-touch-icon` via ffmpeg
  (fundo branco, sÃ­mbolo centralizado com margem de seguranÃ§a); `sw.js` mÃ­nimo
  (`facil-shell-v1`: navegaÃ§Ã£o rede-primeiro + fallback; resto cache-primeiro;
  `/api/*`, build-info e o SW fora); manifest completo; registro com falha
  silenciosa. Offline total NÃƒO prometido: sem rede a API falha e as telas
  mostram os estados de erro existentes.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.15.0** publicada (commit `7c2f983`, tag `v0.15.0`,
  tree `4c7a985eâ€¦`, Worker `2bb1f278`, produÃ§Ã£o em 0.15.0; manifest + `sw.js`
  conferidos servidos). Sem mudanÃ§a de API/banco.

## D-75 â€” Progresso no envio de anexos (01/12/2026) â€” VALIDADO

- **Contexto:** pedido do titular â€” upload sem feedback (sÃ³ spinner), arquivos
  de atÃ© 20 MB no escuro.
- **DecisÃ£o:** `apiUploadProgress` via XHR com percentual (fetch nÃ£o expÃµe
  progresso); `apiUpload` delega (zero mudanÃ§a para os demais); `ProgressBar`
  acessÃ­vel (`role="progressbar"`); barra nos 5 pontos â€” cards de anexos
  (chamado/OS), foto do checklist (botÃ£o + barra no item) e composer do chat
  (hook repassa `onProgress`, sem mudar assinatura obrigatÃ³ria).
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.15.2** publicada (commit `6fd7867`, tag `v0.15.2`,
  tree `04b3bdd6â€¦`, Worker `a52082fb`, produÃ§Ã£o em 0.15.2). Sem mudanÃ§a de
  API/banco.

## D-76 â€” Skeleton em tudo (01/12/2026) â€” VALIDADO

- **Contexto:** titular aprovou o skeleton e recusou o wizard; pediu a troca nos
  pontos restantes.
- **DecisÃ£o:** `LoadingBlock` redesenhado (shimmer + rÃ³tulo) em vez de ~60
  ediÃ§Ãµes; spinner mantido sÃ³ em botÃµes (feedback de aÃ§Ã£o).
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**,
  `verify` OK, release **0.15.3** publicada (commit `a3d651e`, tag `v0.15.3`,
  tree `6ac7b8c8â€¦`, Worker `5b60c9b9`, produÃ§Ã£o em 0.15.3). Sem mudanÃ§a de
  API/banco.

## D-77 â€” Logo do menu: marca â†” sÃ­mbolo e cabeÃ§alho preenchido (01/12/2026) â€” VALIDADO

- **Contexto:** o titular pediu a marca completa no menu aberto e um sÃ­mbolo no
  recolhido; depois apontou o espaÃ§o vazio Ã  direita da marca no cabeÃ§alho.
- **DecisÃ£o:** dois recortes quadrados da prÃ³pria marca (`logo-mark.webp` claro e
  `logo-mark-dark.webp` escuro) em vez de recortar o logo horizontal por CSS;
  `Brand` recebe `collapsed`. O slot mede **196Ã—67** aberto (12 + 196 + 8 + 28 +
  12 = 256px) e **32Ã—32** recolhido; cabeÃ§alho fixo em **88px** para o menu nÃ£o
  pular; gaveta mobile usa a mesma marca grande. A troca segue a coreografia da
  barra (150ms labels â†’ 350ms barra â†’ 500ms sÃ­mbolo) e `prefers-reduced-motion`
  zera os delays.
- **EvidÃªncia:** typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**;
  assinatura de 224 arquivos, tree `fd54bb5câ€¦`, `verify` OK. Releases **0.15.4**
  (commit `6aa9d80`, tag `v0.15.4`, Worker `2369d17e`) e **0.15.5** (commit
  `71d9a9d`, tag `v0.15.5`, Worker `bd2171c9`), produÃ§Ã£o em 0.15.5 confirmada
  em `/build-info.json`. ValidaÃ§Ã£o Playwright em 1280Ã—800 e 390Ã—844, temas claro
  e Noturno, sem overflow no cabeÃ§alho. Sem mudanÃ§a de API/banco.

## D-78 â€” CÃ¢mera da execuÃ§Ã£o liberada (03/12/2026) â€” VALIDADO

- **Contexto:** as fotos antes/durante/depois da OS existiam no checklist, mas o
  app nunca pedia a cÃ¢mera â€” a permissÃ£o chegava negada por padrÃ£o.
- **Causa raiz:** `Permissions-Policy: camera=()` no Worker (`src/worker/index.ts`)
  e nos `_headers` bloqueava `getUserMedia` para qualquer origem, inclusive a
  prÃ³pria; o navegador nem exibia o prompt.
- **DecisÃ£o:** `camera=(self)` nas duas camadas (microfone e localizaÃ§Ã£o seguem
  bloqueados) + cobertura no teste de seguranÃ§a. O diÃ¡logo `CameraCaptureDialog`
  continua pedindo a cÃ¢mera ao abrir e agora orienta: permissÃ£o negada (cadeado
  na barra de endereÃ§o), cÃ¢mera em uso (`NotReadableError`) e HTTP simples
  (captura exige HTTPS).
- **EvidÃªncia:** fluxo completo validado no Playwright local (abrir diÃ¡logo â†’
  capturar JPEG â†’ upload â†’ anexo na etapa) e estados concedido/negado em
  390Ã—844; typecheck + lint + check:api 69Ã—178 + build verdes; **204/204**;
  assinatura de 224 arquivos, tree `e62da63aâ€¦`, `verify` OK; release **0.15.6**
  (commit `b9f5339`, tag `v0.15.6`, Worker `71a20990`), produÃ§Ã£o em 0.15.6
  confirmada em `/build-info.json` e `Permissions-Policy: camera=(self)` no
  HTML e na API. Confirmado em aparelho real pelo titular (03/12/2026). Sem
  mudanÃ§a de API/banco.

## D-79 â€” ImpressÃ£o, duplicaÃ§Ã£o e Central de Documentos: plano em etapas (19/12/2026) â€” FASE 0 CONCLUÃDA

- **Contexto:** o titular pediu (1) impressÃ£o profissional com PDFs salvos,
  (2) duplicaÃ§Ã£o inteligente de chamados/OS e (3) Central de Documentos
  (consulta, depois administraÃ§Ã£o), com backup antes de migraÃ§Ãµes, exclusÃ£o
  consciente e permissÃµes reais no backend. Roteiro em 4 entregas (Aâ€“D),
  sem implementar tudo de uma vez.
- **Auditoria (Fase 0):** `attachments` guarda metadados + binÃ¡rio no D1
  (`storage='d1'`) ou chave R2 (`storage='r2'`, sÃ³ suporte); hotlink/download
  genÃ©rico exige permissÃ£o do mÃ³dulo **e** visibilidade da entidade
  (`assertEntityAccess`); delete hoje Ã© fÃ­sico, sÃ³ dono ou `settings.manage`,
  com auditoria `attachment.delete`. Limites: `attachments.max_bytes`
  (padrÃ£o 20 MB) e allowlist de MIME em `src/worker/files.ts` (SVG/HTML fora).
  **NÃ£o hÃ¡** biblioteca de PDF nem `@media print` no projeto. Settings jÃ¡ tem
  `company.name`/`company.timezone` (seÃ§Ã£o Geral) e seÃ§Ã£o Anexos â€” identidade
  institucional nova entra como chaves `company.*` na mesma estrutura, sem
  cadastro paralelo. Auditoria append-only em `audit_log`
  (`entity_type`/`entity_id`) cobre geraÃ§Ã£o/renomeaÃ§Ã£o/exclusÃ£o futuras.
- **DecisÃ£o de desenho (a validar na Etapa A):** PDF gerado no servidor a
  partir de HTML prÃ³prio do Facil (nÃ£o screenshot), com escape de todo texto
  do usuÃ¡rio; binÃ¡rio salvo como anexo (`entity_type` ticket/work_order,
  `application/pdf`) â€” reaproveita R2 futuro e a Central sem armazenamento
  novo; comentÃ¡rios internos **nunca** entram no PDF do chamado. DuplicaÃ§Ã£o:
  campos operacionais copiÃ¡veis definidos por mÃ³dulo; checklist renasce
  desmarcado; origem registrada em auditoria (`ticket.duplicate`/
  `work_order.duplicate` com `after.sourceId`), sem tocar o original.
  Central (C): catÃ¡logo somente-leitura sobre `attachments` existente
  (sem cÃ³pias), permissÃµes novas `documents.view/download/...` validadas no
  backend; (D) soft-delete (`deleted_at`) antes de qualquer exclusÃ£o fÃ­sica.
- **Estado:** diagnÃ³stico entregue ao titular em 19/12/2026; nenhuma
  alteraÃ§Ã£o estrutural feita nesta fase. PrÃ³xima etapa recomendada: A
  (impressÃ£o/PDF de OS e chamado), com backup lÃ³gico do D1 antes da
  migration de settings/permissÃµes, se houver.

## D-80 â€” Centralizar Estoque/Consumo/InventÃ¡rio na navegaÃ§Ã£o (20/12/2026) â€” AUDITORIA CONCLUÃDA, AGUARDANDO APROVAÃ‡ÃƒO

- **Contexto:** o titular quer um Ãºnico item "Estoque" no menu lateral, com
  PosiÃ§Ã£o, MovimentaÃ§Ãµes, Consumo e InventÃ¡rio como Ã¡reas internas â€” sem
  reconstruir mÃ³dulos, sem mudar rotas/permissÃµes/banco.
- **Auditoria:** o menu lateral Ã© `layout.tsx` com 7 listas por perfil
  (`OPERATION/TECH/REQUESTER/BUYER/STOCK/CLEANING/RECEPTION`); hoje
  Estoque/Consumo/InventÃ¡rio aparecem como itens independentes com
  permissÃ£o prÃ³pria por item. Rotas sÃ£o irmÃ£s com `PermissionGate` prÃ³prio
  (`/estoque` STOCK_VIEW, `/consumo` CONSUMPTION_VIEW, `/inventario[/:id]`
  INVENTORY_VIEW) e o backend jÃ¡ exige a mesma permissÃ£o por mÃ³dulo â€” nada a
  fundir no servidor. `StockPage` jÃ¡ tem abas internas por `?tab=`
  (`position`/`movements`, componente `Tabs` compartilhado) â€” Ã© o padrÃ£o a
  estender. Links internos apontam para as rotas atuais (dashboard por
  perfil, detalhe/relatÃ³rios de inventÃ¡rio); notificaÃ§Ãµes do worker **nÃ£o**
  linkam para os trÃªs mÃ³dulos (verificado).
- **Pegadinha de permissÃ£o:** limpeza e recepÃ§Ã£o tÃªm `consumption.view` mas
  **nÃ£o** `stock.view` (0014); o item Ãºnico "Estoque" precisa aparecer para
  quem tem qualquer uma das trÃªs permissÃµes e pousar na primeira Ã¡rea
  permitida (consumo), senÃ£o o gate de `/estoque` barra quem sÃ³ consome.
- **EstratÃ©gia de menor risco (proposta):** rotas e backend intocados;
  `StockSubNav` compartilhado (NavLinks no visual do `Tabs` atual) no topo de
  Estoque/Consumo/InventÃ¡rio(+detalhe), itens filtrados por permissÃ£o;
  sidebar com item Ãºnico `Estoque` (any-of + estado ativo para as trÃªs
  rotas); pouso de quem nÃ£o tem `stock.view` redireciona para a primeira
  Ã¡rea permitida. Arquivos: `layout.tsx`, `router.tsx`, `lib/stock-nav.tsx`
  (novo), `pages/stock.tsx`, `pages/consumption.tsx`, `pages/inventory.tsx`.
- **Estado:** diagnÃ³stico apresentado ao titular em 20/12/2026; implementaÃ§Ã£o
  aguarda aprovaÃ§Ã£o (Etapa 3 do roteiro). Sem migration.

## D-81 â€” TransformaÃ§Ã£o SaaS multi-tenant: backup feito, plano aprovado como roteiro (26/12/2026) â€” PLANEJADO

- **Contexto:** titular decidiu transformar o Facil em SaaS vendÃ¡vel (centenas de empresas),
  com limpeza do banco para recomeÃ§ar do zero, isolamento total de dados por cliente,
  conformidade LGPD e identidade visual personalizÃ¡vel por empresa (logo, plano de fundo,
  capa, pÃ¡gina de login) em ConfiguraÃ§Ãµes â€º Geral â€” web e app mobile.
- **DiagnÃ³stico:** sistema hoje Ã© single-tenant (grep `tenant|company_id` em `src/` = 0);
  `settings` global com chaves `company.*` (0031) e branding estÃ¡tico em `branding/`.
- **Backup geral executado** em `D:\backups\facil-saas-20261226\` (D1 remoto/local, bundles
  git web+mobile, Ã¡rvores de trabalho, APKs, manifesto com SHA-256; contÃ©m keystore â€” confidencial).
- **DecisÃ£o:** executar por fases F1â€“F8 de `memory/PLANO-SAAS.md` com testes cross-tenant como
  gate; tenant sempre derivado da sessÃ£o no servidor; **nenhum wipe de banco antes de restore
  testado + confirmaÃ§Ã£o explÃ­cita de escopo**. Estado: PLANEJADO (cÃ³digo nÃ£o alterado).
- **Escopo da limpeza (titular, 26/12/2026):** somente **depois do isolamento (F2)** estar
  validado â€” nenhum banco (local ou remoto) serÃ¡ limpo antes disso.
- **Modelo de dados SaaS (titular, 26/12/2026):** confirmado o modelo **compartilhado**
  (um D1, `company_id` em todas as tabelas de empresa, escopo derivado da sessÃ£o no servidor).
  Alternativa de tabela separada por empresa foi avaliada e rejeitada pelo custo/risco
  (migraÃ§Ã£o replicada em N conjuntos, nomes dinÃ¢micos, milhares de tabelas); a seguranÃ§a de
  exclusÃ£o de uma companhia serÃ¡ garantida por prÃ©via de impacto + exportaÃ§Ã£o prÃ©via +
  confirmaÃ§Ã£o + auditoria, com `DELETE` filtrado por `company_id`.
- **Marca CorpServices Ã© de tenant, nÃ£o do produto (titular, 28/12/2026):** a CorpServices Ã©
  **cliente** do sistema â€” sua marca (cÃ­rculo â€œCorpâ€, fundo/capa atuais em `branding/`) fica
  vinculada **somente** Ã  empresa `corpservices` (branding por tenant da F4) e **nunca** aparece
  para outros clientes. O padrÃ£o global de todos os tenants sem branding cadastrado Ã© a nova
  identidade do produto Facil (arquivos do titular em `D:\identidade-facil`).
- **SubstituiÃ§Ã£o da identidade padrÃ£o (titular, 28/12/2026):** os arquivos estÃ¡ticos processados
  atuais (`src/client/public/branding/*.webp/png` â€” marca CorpServices) serÃ£o **substituÃ­dos**
  pelos derivados da nova identidade Facil, **mantendo os mesmos nomes** (`logo.webp`,
  `logo-dark.webp`, `logo-mark*.webp`, `favicon.png`, `apple-touch-icon.png`, `icon-192/512*.png`,
  `login-bg.webp`, `cover*.webp`) para `BRANDING_DEFAULTS` e o fallback da F4 continuarem servindo
  a marca nova sem mudanÃ§a de contrato. Os originais CorpServices em `branding/` **nÃ£o sÃ£o
  apagados**: ficam como fonte do tenant `corpservices`, que sÃ³ os exibe se cadastrÃ¡-los em
  ConfiguraÃ§Ãµes â€º Identidade Visual da prÃ³pria empresa. Splash do web (`#boot-splash` no
  `index.html`, hoje com `logo-dark.webp` + spinner laranja) passa a usar a animaÃ§Ã£o SVG nova
  do titular (a versÃ£o antiga em `D:\identidade-facil\facil-logo-animada.svg` serÃ¡ substituÃ­da
  pelo titular antes da aplicaÃ§Ã£o â€” nÃ£o usar o arquivo atual).
- **Logo personalizÃ¡vel da empresa contratante onde o cliente aparece; Facil nos demais lugares
  (titular, 28/12/2026):** cada empresa do SaaS pode cadastrar a **prÃ³pria logotipo** em
  ConfiguraÃ§Ãµes â€º Identidade Visual; quando cadastrada, ela substitui a marca nos pontos visÃ­veis
  do cliente â€” logotipo do menu lateral (claro/escuro e sÃ­mbolo recolhido), login e capa do
  dashboard. A marca **Facil** permanece como identidade do produto nos demais pontos: favicon/
  Ã­cones PWA, loader/splash, Ã­cone do app mobile, rodapÃ©/versÃ£o e crÃ©ditos. Sem logo cadastrada,
  vale o padrÃ£o global (marca Facil). O campo de favicon por empresa sai da personalizaÃ§Ã£o
  (fica o do produto), conforme a decisÃ£o de identidade em duas camadas jÃ¡ registrada.
- **Identidade visual do produto Facil (titular, 28/12/2026):** criar identidade **prÃ³pria do
  produto** (nÃ£o mais a marca CorpServices como padrÃ£o): sÃ­mbolo geomÃ©trico **â€œFâ€** construÃ­do de
  trilhos/chaves (leitura facilities/operacional), wordmark â€œFacilâ€ + descritor discreto
  â€œGestÃ£o de Facilitiesâ€; paleta **teal petrÃ³leo + slate** (`#0f766e` primÃ¡ria do produto, slate
  800/900 de apoio, superfÃ­cies claras) com **laranja apenas como acento raro** (ex.: alerta),
  nunca como cor da marca â€” o ponto laranja do logo Corp sai do padrÃ£o. EntregÃ¡veis:
  logo completo claro/escuro, sÃ­mbolo isolado (menu recolhido/PWA/app), favicon + apple-touch +
  Ã­cones 192/512 maskable, splash simples, capa/fundo padrÃ£o do produto e tokens documentados
  (cores/fontes prÃ³ximas Ã s jÃ¡ usadas, sem webfont pesada). A marca CorpServices vira apenas o
  tenant-piloto `corpservices` (seu branding por empresa Ã© delas); os defaults globais passam a
  ser a marca Facil substituindo os processados em `src/client/public/branding/` e o Ã­cone do app
  mobile. Desenho em `docs/IDENTIDADE-FACIL.md`; execuÃ§Ã£o como fase prÃ³pria apÃ³s aprovaÃ§Ã£o visual.
- **Identidade visual em duas camadas (titular, 28/12/2026):** o **Facil** passa a ter identidade
  visual prÃ³pria e fixa como produto â€” logotipo do produto, favicon, nome do app e demais assets
  estÃ¡ticos (`BRANDING_DEFAULTS` em `src/shared/branding.ts`) servem como padrÃ£o para **todos** os
  clientes e nÃ£o sÃ£o removidos. Por empresa (SaaS), o cliente personaliza somente: logotipo que
  aparece no menu dele, papel de parede da pÃ¡gina de login, capa/template do cabeÃ§alho do
  dashboard, nome de exibiÃ§Ã£o, cor primÃ¡ria e tema. Todo o restante das configuraÃ§Ãµes segue como
  identidade visual do Facil. Ajuste fino pendente: remover `favicon` do upload por empresa na
  seÃ§Ã£o de Identidade Visual (dentro da F6, sem redesenho).
- **RetenÃ§Ã£o/eliminaÃ§Ã£o (titular, 26/12/2026):** cancelamento de assinatura **nÃ£o** apaga dados
  de imediato â€” ciclo `active â†’ suspended â†’ janela de exportaÃ§Ã£o â†’ eliminaÃ§Ã£o auditada â†’
  expiraÃ§Ã£o dos backups por rotaÃ§Ã£o datada`, com matriz de retenÃ§Ã£o por tipo de dado a validar
  com advogado/contador (planejamento, nÃ£o parecer jurÃ­dico). ProteÃ§Ã£o contra vazamento
  entre empresas Ã© tratada como defesa em profundidade na F2 (sessÃ£oâ†’tenant, middleware de
  escopo, 404 anti-enumeraÃ§Ã£o, R2 prefixado, filas tenant-aware e testes com 2 empresas).

## D-82 â€” SaaS/F1: schema multi-tenant aditivo executado (0.23.0, 26/12/2026)

- **ExecuÃ§Ã£o:** migration `0035_saas_tenants_foundation.sql` (aditiva, reversÃ­vel
  conceitualmente por rollback de release; nenhum dado apagado). `companies` criada com a
  empresa padrÃ£o `cmp_corpservices` (slug `corpservices`); nome/CNPJ herdados das settings
  `company.*` existentes (fallback `CorpServices`). `company_id` nullable + backfill +
  Ã­ndice `idx_<tabela>_company_id` em 42 tabelas de dados por empresa (inclui `users`,
  `roles`, `counters`, LGPD, suporte, catÃ¡logos editÃ¡veis por empresa e outboxes).
- **Settings:** reconstruÃ­da com PK composta `(company_id, key)`, preservando todas as
  linhas/valores; `key` mantida para os leitores legados (todos leem sÃ³ por `key`).
  `company_id` entra **nullable** (mesma regra aditiva), mas com `DEFAULT
  'cmp_corpservices'`: a PK exige NOT NULL efetivo e os INSERTs legados (setup, PATCH de
  chave nova) passam a gravar na empresa padrÃ£o sem tocar rotas. Triggers de estoque de
  `0006` derrubados e recriados com o mesmo SQL apÃ³s a reconstruÃ§Ã£o (evitar referÃªncia Ã 
  tabela intermediÃ¡ria; escopo por empresa da subquery Ã© F2).
- **ClassificaÃ§Ã£o (todas as tabelas de 0001..0034):** `permissions` = catalogo global da
  plataforma (sem coluna); 18 tabelas derivadas via FK sem coluna (`sessions`,
  `role_permissions`, `user_location_scopes`, `department_managers`, `consumption_items`,
  `inventory_items`/`counts`, `ticket_comments`, `work_order_events`/`checklist_items`,
  `support_messages`, itens de compras/recebimento, `asset_movements`, `notifications`) â€”
  escopo vem do pai sempre presente. Tabelas legadas remotas fora das migrations
  (`consents_full`, `consents_test`, 0 linhas) intocadas.
- **Ãšnico ajuste fora da migration:** `ON CONFLICT(company_id, key)` no upsert de
  `settings` do setup (`src/worker/routes/auth.ts`), exigido pela PK composta.
- **NÃ£o feito (fases seguintes):** NOT NULL em `company_id`, UNIQUEs compostos por
  empresa, isolamento de rotas/escopo de sessÃ£o (F2), usuÃ¡rios/sessÃµes por tenant (F3),
  branding (F4). Contagens remotas prÃ©=pÃ³s, 0 linhas fora da empresa padrÃ£o nas 43
  tabelas alteradas.

## D-83 â€” SaaS/F2: isolamento multi-tenant por sessÃ£o executado (0.24.0, 27/12/2026)

- **ExecuÃ§Ã£o:** migration `0036_tenant_scoping.sql` aditiva (12 comandos): `counters` com PK
  `(company_id, name)` preservando os contadores; `idx_attachments_request_key` Ãºnico em
  `(company_id, entity_type, entity_id, request_key)` parcial; triggers de estoque lendo
  `stock.allow_negative` da empresa da linha (`settings.company_id = NEW.company_id`).
- **Isolamento:** `src/worker/tenant.ts` (`DEFAULT_COMPANY_ID`, `tenantId`, `companyOfContext`,
  `tenantInsertStatement`, `tenantUpdateStatement`) e `AuthUser.companyId` (de `users.company_id`);
  toda rota/helper escopa leitura/escrita por `company_id` da sessÃ£o; detalhe/update/delete de
  outra empresa â†’ 404; filhas filtradas via JOIN/EXISTS com o pai; fluxos pÃºblicos resolvem a
  empresa pela linha/token ou caem em `cmp_corpservices`; anexos R2 novos com chave
  `t/{company_id}/...`; settings, `/api/auth/me`, dashboard, relatÃ³rios, contadores, auditoria e
  outboxes por empresa; `outbox-consumer.ts` permanece global (exceÃ§Ã£o documentada).
- **Testes:** nova suÃ­te `tests/30-tenant-isolation.spec.ts` (8 cenÃ¡rios: listas, detalhe 404,
  criaÃ§Ãµes gravam `company_id`, update/delete 404, anexos D1/R2, settings/me, dashboard/relatÃ³rios,
  contadores e triggers por empresa) + ajustes em `14-support-attachments` e
  `29-saas-foundation`; suÃ­te completa 32 arquivos / **237/237** testes verdes.
- **Limites aceitos:** UNIQUEs globais existentes permanecem (ex.: `tickets.code`, `units.code`,
  `products.sku`, `users.email`) â€” colisÃ£o de cÃ³digo/SKU entre empresas pode retornar 500 atÃ© a
  F3; `company_id` ainda nullable; dados de negÃ³cio intocados (nenhum wipe).
- **PublicaÃ§Ã£o:** backup remoto prÃ©-0036 em `D:\backups\facil-saas-20261227\facil-remote-pre-0036.sql` (57.659.631 bytes, SHA-256 `DEB91835â€¦A711`) + contagens 62 tabelas prÃ©=pÃ³s
  (0 diffs); migration local/remota aplicada (`d1_migrations` id 36); sign 244 arquivos tree
  `bc2200d5â€¦`; `verify` OK; deploy Worker `9a1b8b16-bfd5-4cff-a171-933d362281ec`; `/build-info.json`
  0.24.0; `/api/health` ok; smoke anÃ´nimo `/api/tickets` 401; tag `v0.24.0`. PrÃ³xima: **F3**
  (auth/provisÃ£o por tenant).

## D-84 â€” SaaS/F3: endurecimento multi-tenant, provisÃ£o e super-admin de plataforma (0.25.0, 28/12/2026)

- **Migration `0037_tenant_hardening.sql`** (481 comandos no remoto, idÃªntica local): `company_id`
  NOT NULL nas 43 tabelas de tenant (42 da F1 + `settings`, cujo DEFAULT `cmp_corpservices`
  mantÃ©m INSERTs legados); UNIQUEs reconstruÃ­dos por empresa (cÃ³digo de chamado/OS, SKU, siglas,
  nomes, e-mails de suporte etc.); globais justificados preservados (`companies.slug`,
  `permissions.code`, `users.email`, `support_requests.token_hash`); `_bk_*` removidas; Ã­ndices
  `idx_<tabela>_company_id` recriados; triggers de estoque recriados lendo a empresa da linha.
  Nenhum dado de negÃ³cio apagado ou mesclado.
- **Super-admin de plataforma:** `users.is_platform_admin` (0/1), empresa `cmp_platform`
  (slug `platform` reservado) e perfil `role_platform_admin`; conta criada fora de banda por
  `scripts/create-platform-admin.mjs` (sem credencial fixa em migration). `requireAuth` nega a
  conta de plataforma em toda rota de tenant (403 auditado como `tenant_access_denied`);
  `requirePlatformAdmin` exige `is_platform_admin=1` + `cmp_platform` + `platform_admin`, cobre
  `/api/platform/*` e audita negativas (`platform_access_denied`). A conta de plataforma nÃ£o lÃª
  nem escreve dados de empresa cliente.
- **ProvisÃ£o (`src/worker/provisioning.ts`, `POST /api/platform/companies`):** um `db.batch`
  transacional cria empresa pelo slug (idempotente: repetiÃ§Ã£o devolve a existente com
  `created:false`, sem nova senha), clona `settings` sem segredos/identidade do titular, clona
  perfis/permissÃµes com IDs novos, clona dados de referÃªncia (categorias, UOMs, tipos de local,
  bases legais, formas de pagamento), cria unidade `MATRIZ` + almoxarifado `ALM-01` e o primeiro
  admin com senha temporÃ¡ria e `must_change_password=1`; audita `company.provision` com o
  `company_id` da nova empresa.
- **Auditoria de joins auxiliares:** joins de usuÃ¡rio/local/categoria/produto/UOM/fornecedor
  correlacionados ao `company_id` do registro pai em ativos, documentos, chamados, OS, LGPD,
  relatÃ³rios, compras, consumo, inventÃ¡rio, estoque e biblioteca de documentos; joins sem risco
  (sessÃµes, perfis, permissÃµes, Ã¡rvores jÃ¡ escopadas, itens filtrados pelo pai no WHERE)
  documentados como justificados.
- **Testes:** nova suÃ­te `31-platform-provisioning.spec.ts` (5 cenÃ¡rios: bloqueio de plataforma em
  rotas de tenant + auditoria; negativa de usuÃ¡rio comum em `/api/platform`; provisÃ£o completa,
  idempotente e isolada com troca obrigatÃ³ria de senha; rejeiÃ§Ã£o de slug reservado/timezone/e-mail
  duplicado; `NOT NULL` e ausÃªncia de `_bk_*`) + ajustes em `02`, `18`, `29`, `30` (removido
  `setCounter`; mesmo cÃ³digo de chamado/OS/SKU em duas empresas sem colisÃ£o). SuÃ­te completa
  33 arquivos / **243/243** verdes; lint/typecheck/check:api/build verdes.
- **PublicaÃ§Ã£o:** backup prÃ©-0037 em `D:\backups\facil-saas-20261228-pre-0037\` (remoto 57.659.977
  bytes SHA-256 `D8F790DBâ€¦468D`, local sqlite, bundle git; restore nÃ£o testado); migration remota
  prÃ©=pÃ³s (companies 1â†’2, roles 14â†’15, settings 22â†’25, users 13, tickets 6, OS 7, products 10,
  audit_log 711, `_bk_*` 0); sign 249 arquivos tree `ff9e7e3eâ€¦`; deploy Worker
  `51e35749-b649-4528-81a9-a91d3289bed2`; `/build-info.json` 0.25.0; `/api/health` ok; anÃ´nimo
  `/api/tickets` 401 e `/api/platform/companies` 401; commit `67454a0`, tag `v0.25.0` enviada.
- **PrÃ³xima:** **F4** (branding por empresa + login por slug). Wipe/L2â€“L3 sÃ³ depois da F7 e com
  gates cumpridos (restore testado + confirmaÃ§Ã£o do titular). F5 mobile (D:\f) intocado; F8
  billing fora; `users.email` segue Ãºnico global.

## D-85 - SaaS/F4: identidade visual por empresa e login por slug (0.26.0, 28/12/2026)

- **Armazenamento:** chaves `brand.display_name`, `brand.primary_color`, `brand.logo_light`,
  `brand.logo_dark`, `brand.favicon`, `brand.login_background` e `brand.home_cover` no `settings`
  existente (por `company_id`), sem tabela nova; migration `0038_branding_settings.sql` aditiva
  semeia sÃ³ chaves vazias para `cmp_corpservices` e `cmp_platform`. Chave vazia/ausente = padrÃ£o
  estÃ¡tico atual (`/branding/*`); `company.*` (PDFs) e `ui.theme` (aparÃªncia) permanecem separados.
- **Upload (servidor):** `POST /api/settings/branding/:slot` e `DELETE .../:slot` exigem
  `settings.manage` do tenant; formato detectado pela assinatura binÃ¡ria (PNG/JPG/WebP; favicon
  aceita ICO/PNG), teto por slot (1 MB logos, 256 KB favicon, 5 MB fundo/capa), nome gerado pelo
  servidor `t/{company_id}/branding/{slot}-{hash}.{ext}`; HTML/SVG e extensÃ£o/MIME mentindo sÃ£o
  rejeitados; R2 + settings + auditoria (`settings.branding.upload`/`delete`) na mesma operaÃ§Ã£o,
  objeto antigo removido e rollback do R2 se o banco falhar.
- **Leitura:** `/api/settings` e `/api/auth/me` devolvem `branding` resolvido (URLs versionadas
  `/branding-asset/{company_id}/{slot}-{hash}.{ext}` ou padrÃ£o); `/branding-asset/...` Ã© rota
  pÃºblica fora de `/api/*` (cache imutÃ¡vel) com padrÃ£o de nome obrigatÃ³rio; `homeCoverMobile`
  acompanha a capa customizada. Cliente consome marca da sessÃ£o com fallback byte a byte
  (`brand.tsx`, `session.tsx`, `login.tsx`, `dashboard.tsx`; CSS vars de cor + favicon).
- **Endpoint pÃºblico:** `GET /api/branding/public?slug=` devolve sÃ³ apresentaÃ§Ã£o (allowlist: slug,
  nome, cor e URLs de imagem), sem settings/PII; slug invÃ¡lido ou inexistente responde o mesmo 404
  (`Empresa nÃ£o encontrada.`); limite de 60 req/min por isolate/IP. Login web resolve empresa por
  `?empresa=<slug>`.
- **UI:** ConfiguraÃ§Ãµes â€º Geral â€º Identidade Visual (`src/client/pages/settings-branding.tsx`) â€”
  nome (â‰¤80), cor `#rrggbb` e os 5 slots com prÃ©-visualizaÃ§Ã£o, envio e remoÃ§Ã£o; catÃ¡logo de
  settings recebeu as chaves `brand.*` na seÃ§Ã£o `identidade` (nÃ£o aparecem no editor genÃ©rico).
- **Testes:** nova suÃ­te `32-branding.spec.ts` (8 cenÃ¡rios) + ajustes de contagem em `08` (24
  chaves) e `29` (22â†’24); 34 arquivos / **251/251** verdes; lint/typecheck/check:api 77Ã—194/build
  verdes; sign 255 arquivos tree `8e70ebfaâ€¦`; `verify` OK.
- **PublicaÃ§Ã£o:** backup prÃ©-0038 em `D:\backups\facil-saas-20261228-pre-0038\` (remoto 57.668.312
  bytes SHA-256 `B2D1D51Eâ€¦F1351`, local sqlite 1.798.144 bytes, bundle git 40.436.860 bytes;
  restore nÃ£o testado); migration local e remota aplicadas (remoto prÃ© migrations 37/settings 25/
  brand_rows 0 â†’ pÃ³s migrations 38/settings 39/brand_rows 14/companies 2); deploy Worker
  `f392a43f-7abe-4bf0-a4f4-876079dc7113`; `/build-info.json` 0.26.0; `/api/health` ok; anÃ´nimo
  `/api/tickets` 401 e `/api/settings` 401; pÃºblico por slug OK, slug inexistente 404 uniforme,
  asset com nome forjado/traversal 404; commit `23fdc9a`, tag `v0.26.0` enviada.
- **Escopo mobile:** `D:\f` nÃ£o foi alterado nesta release â€” servidor/web apenas; `AppMeta` do app
  segue `{companyName, timezone, theme}` e a marca por empresa no app fica para a **F5**. Wipe/L2â€“L3
  seguem apÃ³s F7/gates; `users.email` segue Ãºnico global; F8 billing fora.

## D-86 - SaaS/F6: ciclo de vida da empresa â€” suspensÃ£o e exportaÃ§Ã£o LGPD (0.28.0, 30/12/2026)

- **Escopo:** rotinas de plataforma do desligamento, sem migration e sem apagar dados:
  `PATCH /api/platform/companies/:id/status` (`active`/`suspended`) e
  `GET /api/platform/companies/:id/export` (ZIP somente-leitura), em
  `src/worker/routes/platform.ts`. A empresa de plataforma (`cmp_platform`) nÃ£o pode ser
  suspensa nem exportada (400); empresa inexistente 404; tenant comum 403 auditado
  (`platform_access_denied`); anÃ´nimo 401.
- **SuspensÃ£o:** grava `companies.status='suspended'`, apaga as sessÃµes da empresa
  (`DELETE FROM sessions` por `company_id`) e audita `company.suspend`/`company.resume`
  na empresa de plataforma. `src/worker/auth.ts` (`resolveUser`) bloqueia sessÃ£o de empresa
  suspensa (exceto conta de plataforma). `src/worker/routes/auth.ts` (login) checa o status
  DEPOIS de validar a senha (senha errada segue 401), responde 403 `FORBIDDEN` com mensagem
  de empresa suspensa e audita `auth/login_company_suspended`. Nenhum dado Ã© apagado ou
  alterado; reativar devolve o acesso (sessÃµes antigas continuam invÃ¡lidas).
- **ExportaÃ§Ã£o:** `src/worker/company-export.ts` (`exportCompanyArchive`) monta ZIP *stored*
  com `manifest.json` (produto, data, empresa, `tableCounts`, anexos, R2 e exclusÃµes),
  `data/<tabela>.json` das **43 tabelas com `company_id`** e das **16 tabelas-filhas**
  (subconsulta pelo pai, nunca JOIN solto), binÃ¡rios de anexos D1/R2 em
  `attachments/<id>-<nome>` e demais objetos R2 do tenant (`t/{company_id}/`) em
  `r2/<chave>`. Exclui `sessions`, tabelas globais (`permissions`, `companies`,
  `d1_migrations`), `attachments.content` e os hashes de senha de `users`; `settings` com
  chave `secret` do catÃ¡logo saem com `value: ""` e `redacted: true`. Cada chamada grava
  `company.export` (slug, tabelas, anexos, r2, bytes) na empresa de plataforma. Ãšnica
  exceÃ§Ã£o documentada Ã  regra D-84 (plataforma nÃ£o lÃª dados de tenant).
- **ZIP compartilhado:** `buildZip`/`crc32` extraÃ­dos de `document-library.ts` para
  `src/worker/zip.ts` (mesmo formato; `document-library.ts` sÃ³ importa o helper).
- **Favicon:** sai da personalizaÃ§Ã£o por empresa (`src/shared/branding.ts`,
  `src/worker/branding.ts`, `src/worker/routes/branding.ts`, `src/client/lib/brand.tsx`,
  `src/client/lib/session.tsx`, `src/client/pages/login.tsx`,
  `src/client/pages/settings-branding.tsx`); o favicon Ã© sempre o do produto Facil.
  Valor antigo `brand.favicon` em `settings` Ã© ignorado (chave Ã³rfÃ£ inofensiva, sem
  migration); ICO nÃ£o Ã© mais aceito em slot algum.
- **DocumentaÃ§Ã£o:** `docs/RETENCAO-LGPD.md` (matriz de retenÃ§Ã£o com prazos **a validar com
  advogado/contador**, ciclo `active -> suspended -> exportaÃ§Ã£o -> eliminaÃ§Ã£o -> rotaÃ§Ã£o de
  backups`, exclusÃµes da exportaÃ§Ã£o, exceÃ§Ã£o do export pela plataforma; snapshot JURBR
  2026-10-21 sem vigÃªncia certificada, sem parecer jurÃ­dico) e `docs/RIPD-MODELO.md`
  (estrutura-modelo sem dados). EliminaÃ§Ã£o definitiva (wipe) fica para a F7.
- **Testes:** nova suÃ­te `tests/33-company-lifecycle.spec.ts` (suspensÃ£o/reativaÃ§Ã£o e
  exportaÃ§Ã£o/isolamento entre duas empresas, contagens contra o banco, anexos D1/R2,
  redaÃ§Ã£o de segredo, ausÃªncia de hashes de senha, auditoria); `tests/30-tenant-isolation`
  limpa os mÃ³dulos LGPD da empresa B; `tests/32-branding` ajustado para favicon fora da
  personalizaÃ§Ã£o. `npm run check`: **35 arquivos / 254 testes verdes**.
- **PublicaÃ§Ã£o:** `npm run deploy` (sign 263 arquivos, tree `f54a4035608488f7e9269eeccf544a67b8f7721e8fa1f2428998226c9e43175d`,
  Worker `b2d451c2-33b9-4c38-8198-5b9b5b80064e`); `/build-info.json` 0.28.0; `/api/health` ok;
  anÃ´nimo `/api/tickets` 401 e `/api/platform/companies` 401; D1 remoto somente-leitura:
  companies 2, users 13, tickets 9, settings 39, audit_log 987, migrations 38 (sem migration
  nova; nenhum dado apagado); commit `27871e9`, tag `v0.28.0`.
- **APK 0.4.17:** artefato EAS baixado e auditado (package `com.corpservices.facil`,
  versionName 0.4.17, versionCode 26, apenas arm64-v8a, assinado v2 com a keystore definitiva
  `8E:1A...85:BD`) e publicado em `downloads/facil-tecnico.apk` no bucket `facil-attachments`
  (31.565.227 bytes, SHA-256
  `FFA5656E86CD82B0AEA9FF590D8CF71CF9B67F4286FBC0DCF227C503D1D3061B`, idÃªntico ao objeto
  pÃºblico conferido por download).
- **Fora desta release:** F7 (wipe), F5 (mobile branding), F8 (billing), revisÃ£o jurÃ­dica
  independente dos prazos, DPA assinado, exportaÃ§Ã£o iniciada pelo prÃ³prio cliente.

## D-87 - SaaS/F7: corte definitivo em produÃ§Ã£o executado (30/12/2026) - EXECUTADO

- **Backup final:** `D:\backups\facil-f7-20261230\` â€” `d1-remoto-pre-f7.sql` (129.817.195
  bytes, SHA-256 `7BE7F4C2503E2B76AED751230BA5C5EA67481AC6F637030D566DDCE79366B86F`), 19
  objetos do R2 `facil-attachments` baixados em `r2/<key>` (inventÃ¡rio em
  `r2-inventory-pre.json`, hashes em `r2-download-manifest.json`), `MANIFEST.txt` com
  contagens prÃ©-wipe das 67 tabelas. `downloads/facil-tecnico.apk` nÃ£o foi baixado nem
  apagado (mantido vivo, APK 0.4.18, 31.567.051 bytes).
- **Conta real de plataforma:** criada por `scripts/create-platform-admin.mjs --remote`
  (script original falhou no `spawnSync npx.cmd` no Windows; cÃ³pia temporÃ¡ria executando o
  `wrangler.js` via `process.execPath` fez a criaÃ§Ã£o, sem alterar o repo). `cmp_platform`,
  `allanestq@gmail.com` ("Allan Lima (Plataforma)"), `usr_b601121b-7be4-400e-b93f-e57960df6cf5`,
  perfil `role_platform_admin`, `is_platform_admin=1`, `must_change_password=1`. Senha
  temporÃ¡ria gravada apenas em `D:\backups\facil-f7-20261230\platform-admin-temp-password.txt`
  (uso Ãºnico; nunca registrada em memÃ³ria/log).
- **Keep-list do wipe (D1 remoto):** `companies` 2 (`cmp_corpservices`, `cmp_platform`);
  `permissions` 69; `roles` 15; `role_permissions` 312; `settings` 39 (`brand.*` zeradas em
  ambas as empresas; `company.*`/`mail.*` da CorpServices mantidas; `cmp_platform` com
  `company.name`/`company.timezone`); `users` 3 â€” 2 admins CorpServices (`jallanluiz@gmail.com`
  id `127bae6c-f3ec-474a-85f7-6442bb747868` e `admsis@corpservices.com.br` id
  `862592f9-48c5-4b48-9ba8-6684e459bdf4`, ambos `role_admin`, `unit_id`/`department_id` NULL)
  + conta de plataforma; `d1_migrations` 38. Apagados: todas as tabelas operacionais/LGPD
  (43 `COMPANY_TABLES` + 16 `CHILD_TABLES` de `company-export.ts`), `sessions`, `audit_log`,
  `counters`, `notifications`, `email_outbox`, `integration_outbox` e as 5 tabelas avulsas
  de teste em produÃ§Ã£o (`consents_full`, `consents_test`, `data_subjects_test`,
  `legal_bases_test`, `test_table`).
- **`user_intake`:** apagada com seguranÃ§a â€” criada sob demanda no primeiro intake por
  `INSERT OR IGNORE` em `src/worker/routes/intake.ts` (linhas 72-88).
- **Reseed mÃ­nimo CorpServices:** nÃ£o existe seed isolado exportado em `provisioning.ts`
  (sÃ³ `provisionCompany`/`findCompanyBySlug`/`listCompanies`); os dados de referÃªncia foram
  copiados para tabelas temporÃ¡rias `_f7_*`, restaurados das mesmas linhas e as temporÃ¡rias
  removidas: 1 unidade `MATRIZ` (`54633973-4c13-4ed3-b779-6d6eb51149d5`, "Corpservices Group
  - Matriz"), 1 local `ALM-01` "Almoxarifado Central" (`0aba1d29-46f2-4541-8246-23855aed24d0`,
  tipo `almoxarifado`, path "Almoxarifado Central"), `legal_bases` 10, `location_types` 11,
  `uoms` 12, `ticket_categories` 8, `product_categories` 9 (hierarquia preservada),
  `asset_categories` 9, `payment_methods` 6. `cmp_platform` sem dados operacionais. Sem
  funÃ§Ã£o exportada de seed isolada, o reseed foi SQL direto documentado (`f7-02-restore.sql`).
- **R2:** 19 objetos apagados por chave via `wrangler r2 object delete --remote`
  (`r2-delete-log.json`, 0 falhas); bucket confirmado com 1 objeto apenas
  (`downloads/facil-tecnico.apk`, 31.567.051 bytes).
- **VerificaÃ§Ã£o pÃ³s-wipe (somente leitura):** 67 tabelas, 15 nÃ£o-zero (companies 2, users 3,
  permissions 69, roles 15, role_permissions 312, settings 39, estrutura reseminada;
  `d1_migrations` 38 fora da contagem das 67); `platform_admins=1`, admins CorpServices=2;
  `orphan updated_by=0`; `/api/health` 200 release 0.28.0; `/build-info.json` 0.28.0;
  anÃ´nimo `/api/tickets` 401 e `/api/platform/companies` 401; GET pÃºblico
  `/downloads/facil-tecnico.apk` 200 `Content-Length` 31567051 e SHA-256
  `46BC2BBFB88E349797065BD95345F05E177180C4C23D961E7A2B53266B630436` (local = remoto);
  `git status` web sem arquivos rastreados alterados (`ux-shots/` intocado). Sem migration,
  sem deploy, zero mudanÃ§a de cÃ³digo de produto.
- **NÃ£o validado:** login real em produÃ§Ã£o dos usuÃ¡rios mantidos e da conta de plataforma
  (senha temporÃ¡ria nÃ£o usada nesta sessÃ£o); restore do backup de 30/12 (sÃ³ o backup de
  26/12 teve restore testado); prazos legais com advogado/contador.
- **Desvios da keep-list:** nenhum item da keep-list foi perdido; `consents_full`,
  `consents_test`, `data_subjects_test`, `legal_bases_test` e `test_table` (tabelas avulsas
  de teste em produÃ§Ã£o, fora das migrations) foram apagadas por nÃ£o integrarem o produto.

## D-88 - Painel Plataforma: sistema web desktop separado (30/12/2026) - DESENHO APROVADO, NÃƒO CONSTRUÃDO

- **DefiniÃ§Ã£o (adendo do titular, 30/12/2026):** o painel de administraÃ§Ã£o da plataforma
  (D-87/F7 e seÃ§Ã£o 8 do plano SaaS) NÃƒO Ã© aplicativo mobile. Ã‰ um **sistema web para
  desktop**, projeto e deploy prÃ³prios, fora do site Facil, com layout desktop-first (telas
  largas, tabelas de empresas, teclado/mouse), acessado apenas pelo navegador no PC. PWA
  instalÃ¡vel Ã© opcional como atalho. APK, app nativo e qualquer relaÃ§Ã£o com o repo mobile
  `D:\f` estÃ£o FORA.
- **Acesso:** Cloudflare Access (cÃ³digo por e-mail) + login de plataforma.
- **Escopo por versÃ£o:** v1 â€” empresas, suspender, exportar, saÃºde; v2 â€” mÃ©tricas Cloudflare;
  anti-bot por Ãºltimo (decisÃ£o do titular).
- **Ordem na fila pÃ³s-F7:** somente depois de (1) F5 restante (cache/fila do app por
  empresa+usuÃ¡rio + commit da Ã¡rvore mobile) e (2) eliminaÃ§Ã£o de empresa (endpoint de
  plataforma com prÃ©via de impacto + confirmaÃ§Ã£o + auditoria). Registrar em `TODO.md` como
  fase nova; nÃ£o construir nesta sessÃ£o.

## D-89 â€” EliminaÃ§Ã£o definitiva de empresa cliente (0.29.0, 30/12/2026) - EXECUTADO

- **Contexto:** item 2 da fila pÃ³s-F7; fecha o ciclo LGPD `active â†’ suspended â†’
  exportaÃ§Ã£o â†’ eliminaÃ§Ã£o` (PLANO-SAAS Â§8.2/Â§8.4; `docs/RETENCAO-LGPD.md` Â§5.2). Sem
  migration (schema 0038/38 migrations mantidas) e sem tocar em dados de produÃ§Ã£o.
- **PortÃ£o de seguranÃ§a (o que foi decidido):** eliminaÃ§Ã£o **somente por aÃ§Ã£o explÃ­cita
  do super-admin** (`requirePlatformAdmin`), nunca automÃ¡tica e nunca por job/expiraÃ§Ã£o.
  Duas rotas: `GET /api/platform/companies/:id/deletion-preview` (somente-leitura) e
  `DELETE /api/platform/companies/:id`. Guardas em ordem, sem apagar nada antes de todas
  passarem: empresa existe (404) e nÃ£o Ã© `cmp_platform` (400); `companies.status =
  'suspended'` (409 â€” exige suspender antes; empresa ativa nunca Ã© eliminada direto);
  `confirmSlug` = slug da empresa e `confirmPhrase` = `ELIMINAR` (400); `expectedTotalRows`
  recalculado no servidor e igual ao enviado (409 com `currentTotalRows` â€” protege contra
  mudanÃ§a entre prÃ©via e ato, inclusive corrida). A prÃ©via devolve `tableCounts` (43
  tabelas com `company_id` + 16 filhas + `sessions`), `totalRows`, `attachmentCount`,
  `r2ObjectCount` (prefixo `t/{id}/` + `r2_key` de anexos da empresa, sem duplicar) e
  `generatedAt`, sem baixar binÃ¡rios.
- **Fonte Ãºnica das tabelas:** `company-export.ts` passou a exportar `COMPANY_TABLES`,
  `CHILD_TABLES` e `listAllR2Keys`; a eliminaÃ§Ã£o usa as MESMAS listas (exportaÃ§Ã£o e
  eliminaÃ§Ã£o nÃ£o podem divergir). `src/worker/company-delete.ts` guarda a ordem de
  exclusÃ£o e uma checagem em carga (`assertDeletionPlan`) que exige cobertura exata das
  listas e 1 bind por filtro de filha.
- **Ordem de exclusÃ£o no D1 (um Ãºnico `db.batch` atÃ´mico):** 16 filhas primeiro
  (`inventory_counts` antes de `inventory_items`; `purchase_receipt_items` antes de
  `purchase_order_items`/`purchase_quote_items`/`purchase_request_items`) â†’ `sessions` via
  `users` â†’ 43 tabelas com `company_id` das folhas para as raÃ­zes (`attachments`/`audit_log`/
  outboxes antes de `users`; `assets` antes de categorias/locais/departamentos/fornecedores;
  compras `receipts â†’ awards â†’ orders â†’ quotes â†’ requests`; `movements`/`stock`/
  `consumption_records`/`inventories` antes de `products`/`locations`/`users`; `work_orders`
  e `ticket_intake_events` antes de `tickets`; `settings` antes de `users`; `users` antes
  de `roles`/`departments`; `products` antes de `uoms`/`suppliers`/`product_categories`;
  `locations` antes de `units`/`location_types`) â†’ `companies`. Nenhuma FK desativada.
  Validado em `tests/34-company-deletion.spec.ts` com empresa provisionada e dados reais
  (chamado, OS, comentÃ¡rio, anexo D1, anexo R2 legado, branding R2, produto, movimento de
  estoque, DPO) â€” tudo apagado com `foreign_keys` ativo.
- **R2 depois do D1, nunca antes:** chaves coletadas antes do batch (prefixo `t/{id}/` +
  `r2_key` de anexos R2 da empresa, inclusive chaves legadas fora do prefixo â€” nunca
  chaves de outra empresa); exclusÃ£o em lotes de 1000 com fallback por chave. Falha de R2
  nÃ£o desfaz a eliminaÃ§Ã£o jÃ¡ comitada e Ã© contada em `r2Failed`, no JSON e na auditoria.
- **Auditoria sobrevive Ã  eliminaÃ§Ã£o:** `company.delete` gravado em `cmp_platform`
  (`info.companyId`), com `before` (slug, `trade_name`, `totalRows`, `tableCounts`) e
  `after` (`deleted`, `r2Deleted`, `r2Failed`); o `audit_log` da empresa eliminada Ã© dado
  dela e sai na eliminaÃ§Ã£o. Resposta 200: `{ deleted, company, deletedRows, r2Deleted,
  r2Failed }`.
- **Testes e publicaÃ§Ã£o:** `tests/34-company-deletion.spec.ts` (6 cenÃ¡rios); `npm run
  check` 36 arquivos / 260 testes verdes (check:api 77Ã—198); `npm run sign` 265 arquivos
  tree `ff157075c6078e1376e67a9aa71f6a524dcdbeaa103ee57d976037f3145bc6a3`; deploy Worker
  `327544f4-b84a-4588-9216-920975a59113`; produÃ§Ã£o `/build-info.json` 0.29.0 e
  `/api/health` 0.29.0 com o tree assinado; anÃ´nimo `deletion-preview` e `DELETE` 401;
  D1 remoto inalterado (companies 2, users 3, platform_admins 1, migrations 38); commit
  `c38ffb6`, tag `v0.29.0` no remoto.
- **Fora de escopo / nÃ£o validado:** Painel Plataforma (item 3), F8 billing, anti-bot;
  eliminaÃ§Ã£o real em produÃ§Ã£o nÃ£o foi exercitada (restriÃ§Ã£o de seguranÃ§a â€” coberta sÃ³
  pela suÃ­te em D1 isolado); restore de backup nÃ£o repetido; prazos legais seguem a
  validar com advogado/contador.

## D-90 â€” Painel Plataforma: decisÃµes do titular de 30/12/2026 (acesso, 2FA e escopo v1) - APROVADO, NÃƒO INICIADO

- **Contexto:** complementa D-88 (painel Ã© sistema web desktop separado, fora do site
  Facil) e substitui o desenho de acesso por Cloudflare Access/domÃ­nio prÃ³prio. As 3
  pendÃªncias tÃ©cnicas da varredura de 30/12/2026 (script `create-platform-admin` no
  Windows, P-21, modelo DPA) foram fechadas antes de iniciar o painel (0.29.1).
- **(1) Hospedagem/acesso:** **sem domÃ­nio prÃ³prio e sem Cloudflare Access por enquanto**
  â€” o painel roda em endereÃ§o prÃ³prio `*.workers.dev`, separado do site Facil.
- **(2) AutenticaÃ§Ã£o em 2 fatores:** login com a conta de plataforma (e-mail + senha)
  **mais** cÃ³digo de verificaÃ§Ã£o (OTP de 6 dÃ­gitos) enviado por e-mail via Gmail SMTP (jÃ¡
  configurado no sistema), restrito a allowlist do(s) e-mail(s) autorizado(s) do titular.
  Requisitos de seguranÃ§a registrados para a implementaÃ§Ã£o: OTP armazenado sÃ³ como hash,
  expiraÃ§Ã£o de 5â€“10 min, mÃ¡ximo de 5 tentativas, rate limit por IP e por e-mail, cookie de
  sessÃ£o `HttpOnly`/`Secure`/`SameSite=Strict` de curta duraÃ§Ã£o e `deny-by-default` em
  todas as rotas do painel.
- **(3) Escopo v1 aprovado pelo titular:** lista de empresas clientes (sem misturar
  `cmp_platform` como cliente), criar empresa, suspender/reativar, prÃ©via + exportar ZIP,
  prÃ©via + eliminar definitivo, saÃºde do sistema (versÃ£o, status, nÂº de empresas) e
  trilha de auditoria das aÃ§Ãµes da plataforma. MÃ©tricas de uso/consumo ficam para v2;
  anti-bot segue por Ãºltimo (item 5 da fila).
- **(4) Ordem mantida:** as 3 pendÃªncias tÃ©cnicas foram fechadas antes de iniciar o
  painel. O painel **nÃ£o** foi construÃ­do nesta sessÃ£o â€” Ã© a prÃ³xima etapa.

## D-91 â€” ExecuÃ§Ã£o do Painel Plataforma v1 e Release 0.30.0 (30/12/2026) - EXECUTADO

- **(a) `GET /api/platform/audit` (0.30.0, `src/worker/routes/platform.ts`):** rota
  restrita a `cmp_platform` para o painel externo nÃ£o expor auditoria de clientes:
  `WHERE company_id = 'cmp_platform'` fixo no servidor, `companyId`/`company_id` na query
  â†’ 400, allowlist `limit` (1..100, padrÃ£o 50), `offset`, `action` e `entityId`; resposta
  `{ items, total, limit, offset }` com campos reais de `audit_log`. `check:api` passou a
  77 caminhos Ã— 199 rotas (rota server-only, consumida pelo painel).
- **(b) BFF no Worker do prÃ³prio painel:** projeto separado
  `D:\DEV\Opencode\FacilPainel` (Worker `facil-painel`, `*.workers.dev` prÃ³prio, KV
  `PANEL_KV`, `FACIL_BASE_URL` para o Facil). O token Bearer da conta de plataforma Ã©
  obtido no login (`mobile: true`) e guardado **apenas** no KV do servidor (challenge
  `otp:<id>` e sessÃ£o `sess:<sha256(token)>`) â€” nunca no navegador/localStorage. SessÃ£o do
  painel em cookie `facil_panel_session` opaco, `HttpOnly`/`Secure`/`SameSite=Strict`, TTL
  2h; logout apaga a sessÃ£o no KV e chama logout do Facil (best-effort, timeout 5s).
  MutaÃ§Ãµes autenticadas exigem `X-Requested-With: XMLHttpRequest` e Origin same-origin;
  GET (ex.: export ZIP) sÃ³ exige a sessÃ£o.
- **(c) OTP de 6 dÃ­gitos por Gmail SMTP restrito a `allanestq@gmail.com` (allowlist em
  `vars.PANEL_ALLOWED_EMAILS`):** CSPRNG, hash SHA-256 de `${challengeId}:${code}:pepper`
  (`PANEL_OTP_PEPPER` secret), TTL 10 min no KV + checagem de `expiresAt`, mÃ¡ximo 5
  tentativas (5Âª apaga o challenge), comparaÃ§Ã£o em tempo constante, uso Ãºnico, cooldown de
  60s e teto de 3 envios/15 min por e-mail, rate limit de 20 tentativas/15 min por IP
  (sÃ³ `CF-Connecting-IP`) sobre as rotas de auth, cÃ³digo nunca exibido na resposta (sÃ³ no
  e-mail). Sem `PANEL_SMTP_PASS`/`PANEL_SMTP_USER` â†’ 503 `PANEL_MAIL_NOT_CONFIGURED` antes
  de gerar challenge. Login com `mustChangePassword` guarda token temporÃ¡rio em
  `prepw:<pendingId>` (TTL 10 min), exige troca de senha na tela do painel e reloga com a
  nova senha antes do OTP (polÃ­tica real do Facil: mÃ­nimo 10 caracteres, diferente da
  atual, sem conter o e-mail).
- **(d) Sem domÃ­nio prÃ³prio e sem Cloudflare Access:** painel em `*.workers.dev` prÃ³prio
  (`https://facil-painel.cf-pilot-disposable.workers.dev`), desktop-first, headers CSP
  restritiva/HSTS/nosniff/DENY/no-referrer/`X-Robots-Tag: noindex`/`no-store` em API.
- **(e) SeparaÃ§Ã£o estrutural de `cmp_platform`:** o BFF filtra `platformCompanyId` das
  listas (`clients` vs `platformCompany`), o overview conta apenas clientes, o BFF recusa
  `DELETE` de `cmp_platform` com 400 antes de chamar o Facil, e a UI nÃ£o oferece
  suspender/eliminar para a operaÃ§Ã£o interna.
- **(f) CorreÃ§Ã£o do cron do outbox (0.30.0):** `src/worker/index.ts` `scheduled` filtrava
  `event.cron === "outbox-consumer"`, mas o gatilho configurado em `wrangler.jsonc` Ã©
  `*/5 * * * *` â€” o cron nunca chamava `runOutboxConsumer`; agora qualquer disparo
  `scheduled` processa o outbox (consumidor pula sem chaves). TambÃ©m corrigido o `.run()`
  ausente nas trÃªs atualizaÃ§Ãµes de status do `integration_outbox` em `outbox-consumer.ts`
  (o status nÃ£o persistia). Teste `tests/35-platform-audit-and-cron.spec.ts` chama o
  handler `scheduled` real com `event.cron = "*/5 * * * *"`.
- **Testes e publicaÃ§Ã£o:** Facil 0.30.0 â€” `npm run check` 37 arquivos / 264 testes verdes,
  sign 267 arquivos tree
  `0636f94cc7860713c4908d53109806af8f878ddb854f0f00d5b5b0b780d8fbb4`, Worker
  `58c839c0-8d57-49cf-844c-4e4ff317c16e`, commit `6355c97`, tag `v0.30.0` no remoto; D1
  remoto inalterado (companies 2, users 3, platform_admins 1, migrations 38). Painel â€”
  `npm run check` (typecheck + lint + 10 testes) verde, build Vite ok, Worker
  `b4c8b82a-8243-492b-abc5-b7337a301584`, KV `33d693d3244a4907aa62d0910b7579e4`,
  `PANEL_OTP_PEPPER` configurado, commit local `63923c9` (sem remote).
- **Pendente do titular / nÃ£o validado:** configurar `PANEL_SMTP_PASS` (senha de app do
  Gmail) com `npx wrangler secret put PANEL_SMTP_PASS` em `D:\DEV\Opencode\FacilPainel` e
  fazer o 1Âº login/OTP real (troca da senha temporÃ¡ria da conta de plataforma); atÃ© lÃ¡ o
  login responde `503 PANEL_MAIL_NOT_CONFIGURED`. Envio real de OTP e login completo em
  produÃ§Ã£o nÃ£o exercitados. `PANEL_SMTP_PASS` deliberadamente NÃƒO configurado nesta sessÃ£o.

## D-92 â€” Pacote 0.31.0: limpeza da CorpServices, Administrador editÃ¡vel, provisÃ£o mÃ­nima e assistente inicial (30/12/2026) - EXECUTADO

- **Causa raiz do bug "LGPD - Base legal" (confirmada em produÃ§Ã£o):** `permissions` tinha 69
  linhas e ZERO `legal.*` (migration 0024 aplicada por script manual parcial em 24/10); a FK
  `role_permissions.permission_code â†’ permissions(code)` recusava gravar `legal.view`/
  `legal.manage`; somado a isso, `PUT /api/users/roles/:id/permissions` devolvia 409 para
  `role.code === 'admin'` e `PATCH /roles/:id` bloqueava o admin. DecisÃ£o do titular:
  reconciliar o catÃ¡logo, dar 100% das permissÃµes ao Administrador e **permitir editÃ¡-lo**.
- **Migration 0039 (`0039_legal_permissions_reconcile.sql`):** aditiva/idempotente â€”
  `INSERT OR IGNORE` das duas permissÃµes `legal.*` e `INSERT OR IGNORE ... SELECT r.id, p.code
  FROM roles r CROSS JOIN permissions p WHERE r.code='admin' AND r.company_id <> 'cmp_platform'`.
- **Guarda mÃ­nima do Administrador:** `PUT /roles/:id/permissions` exige que o array do
  `admin` inclua `users.permissions` (400 caso contrÃ¡rio) para nÃ£o trancar a administraÃ§Ã£o;
  `PATCH /roles/:id` permite nome/descriÃ§Ã£o do admin, recusa `isActive: false` e qualquer
  `code` diferente de `admin` (400). Demais perfis seguem a regra de autoridade.
- **Limpeza dirigida da CorpServices (decisÃ£o do titular):** manter somente ConfiguraÃ§Ãµes
  Gerais (`company.*`, valores intactos), Identidade Visual (`brand.*` vÃ¡lidos, sem
  `brand.favicon`), os 2 admins existentes e o perfil `role_admin` (71 permissÃµes). Removidos:
  demais settings (`mail.*`, `stock.*`, `consumption.*`, `inventory.*`, `purchases.*`,
  `ui.theme`, `attachments.max_bytes`), os 13 perfis extras e os cadastros mestres/estrutura
  (`units`, `locations`, `location_types`, `ticket_categories`, `product_categories`,
  `asset_categories`, `uoms`, `payment_methods`, `departments`). **Mantidos** `legal_bases`
  (10 â€” referÃªncia legal do mÃ³dulo LGPD, nÃ£o configuraÃ§Ã£o da empresa; decisÃ£o do primÃ¡rio
  informada ao titular) e `cmp_platform` (intocada). `setup.completed_at` nÃ£o existe na
  CorpServices â†’ o assistente inicial aparece no 1Âº login pÃ³s-deploy.
- **ConfiguraÃ§Ãµes enxuta:** `settings.tsx` mostra somente cartÃµes Geral, Identidade Visual
  (nova seÃ§Ã£o prÃ³pria) e UsuÃ¡rios; as demais pÃ¡ginas/rotas/endpoints continuam existindo por
  URL direta (nada foi apagado do produto).
- **ProvisÃ£o mÃ­nima (`provisioning.ts`):** empresa nova nasce com `companies` + 8 chaves
  `company.*` + UM perfil `admin` ("Administrador do sistema") com as 71 permissÃµes +
  1Âº admin com troca obrigatÃ³ria; sem perfis extras, estrutura, categorias, UOMs, formas de
  pagamento ou bases legais. Resposta mantÃ©m `company`, `created`, `temporaryPassword`,
  `admin`, `ids` (Painel externo compatÃ­vel; `unitId`/`warehouseId` = `null`). Trigger de
  estoque jÃ¡ usa `COALESCE(..., 'false')`, seguro sem a linha `stock.allow_negative`.
- **Assistente de primeira configuraÃ§Ã£o:** flag Ãºnica por empresa `setup.completed_at`
  (fora do `SETTINGS_CATALOG`), exposta como `AppInfo.initialSetupRequired` em
  `/api/auth/login` e `/api/auth/me`; `POST /api/settings/complete-initial-setup`
  (`requirePermission(settings.manage)`) grava `INSERT OR IGNORE` (idempotente e imutÃ¡vel) e
  audita `initial_setup.complete`. Rota `/configuracao-inicial` em 3 passos: (1) dados da
  companhia pelo mesmo `PATCH /api/settings` da Geral; (2) unidade inicial opcional
  (`POST /api/structure/units`); (3) perfis sugeridos opcionais desmarcados (`solicitante`,
  `tecnico`, `comprador`; 409 existente Ã© ignorado com aviso) + concluir. `AppShell`
  redireciona somente admin (`settings.manage`) e somente enquanto a flag for true, depois de
  `mustChangePassword`; pÃ¡gina concluÃ­da nÃ£o reabre o fluxo.
- **Ordem de publicaÃ§Ã£o e dados:** backup em `D:\backups\facil-saas-20261230-pre-0039\`
  (dump 175.740 bytes SHA-256 `3F0FB7B7C064A5206F76EB1179AEE40325A6A148C89CEF4931DBDACCF8EEC98A`,
  contagens prÃ©, `company.*` prÃ©, lista de usuÃ¡rios); migration local + `npm run check`
  (38 arquivos / 267 testes verdes); sign 273 arquivos tree
  `d34564ff8fda0236e5977907c0fa88f6d54497c0be07bfab628e52a0fdbf3568`; migration remota
  (permissions 69â†’71, migrations 39); deploy Worker
  `e7fb4a0e-c24e-44c4-a74a-72484689f428`; limpeza dirigida (prÃ©-checagem: 2 admins esperados,
  zero dados operacionais; 318 linhas alteradas) e pÃ³s-verificaÃ§Ã£o (`company.*` idÃªnticos
  byte a byte, 14 settings restantes, `role_admin` 1/71, 2 usuÃ¡rios, mestres/estrutura 0,
  `legal_bases` 10, `cmp_platform` intacta). ProduÃ§Ã£o 0.31.0 (`/build-info.json` tree
  `d34564ffâ€¦`, `/api/health` 200, anÃ´nimos 401, APK 200).
- **Nota de roteiro:** `legal_bases` mantidos da CorpServices (referÃªncia legal do mÃ³dulo);
  o assistente inicial vai aparecer no 1Âº login web da CorpServices e o titular deve concluÃ­-lo.
- **NÃ£o validado:** interaÃ§Ã£o real em navegador de produÃ§Ã£o (wizard e nova tela de
  ConfiguraÃ§Ãµes), login real pÃ³s-0.31.0 e clique real admin nas permissÃµes â€” sÃ³ testes
  automatizados em D1 isolado.

## D-93 â€” CorreÃ§Ã£o de escopo: ConfiguraÃ§Ãµes completa restaurada/reorganizada, limpeza Ã© sÃ³ de DADOS (30/12/2026) - PUBLICADA (0.31.2)

- **Erro de escopo da 0.31.0 (reconhecido pelo titular):** D-92 interpretou "limpar
  configuraÃ§Ãµes/campos" como retirada de cartÃµes/abas da tela ConfiguraÃ§Ãµes. O titular
  esclareceu que pediu apenas limpeza de dados em campos especÃ­ficos, nÃ£o remoÃ§Ã£o de UI.
- **CorreÃ§Ã£o (0.31.2, publicada em 30/12/2026 apÃ³s verificaÃ§Ã£o local completa e autorizaÃ§Ã£o do titular):**
  `src/client/pages/settings.tsx` restaurado da versÃ£o prÃ©-0.31.0 (`5d52041`, todos os
  componentes internos e campos preservados) e reorganizado apenas na moldura: grupos
  "Dados e aparÃªncia da empresa", "ParÃ¢metros operacionais" e "MÃ³dulos, cadastros e
  relatÃ³rios" (8 seÃ§Ãµes + 7 atalhos originais, via `components/settings/settings-groups.ts`,
  `SettingsOverview`, `SettingsSectionNav`). `GET /api/settings` projeta o `SETTINGS_CATALOG`
  completo (27 chaves) com defaults de runtime (`CATALOG_DEFAULT_VALUE`) para chaves sem
  linha no banco, somente leitura (sem gravar); `PATCH` segue inserindo a linha quando
  ausente. Nenhum dado de produÃ§Ã£o foi restaurado.
- **Regra permanente registrada em `memory/AGENTS.md`:** "limpeza Ã© sÃ³ de DADOS, nunca de
  UI" â€” nunca remover campos/mÃ³dulos/cartÃµes sem pedido explÃ­cito e literal do titular.
- **ContenÃ§Ã£o cumprida e liberada:** durante a preparaÃ§Ã£o, produÃ§Ã£o permaneceu em 0.31.1 sem
  sign/deploy/tag/push; apÃ³s auditoria local aprovada e autorizaÃ§Ã£o explÃ­cita do titular, a
  0.31.2 foi assinada (tree `3735758eb87a66f0fcef4065e377f6fa5141fac31789c066515e1d47dd013795`),
  publicada (Worker `0c551694-f1d5-4bff-ac0c-ad05b7c2fe77`), commitada (`ff1966c`) e tagueada
  (`v0.31.2`), com contagens D1 prÃ© = pÃ³s (banco intocado, sem migration).

## D-94 - Pacote de UI 0.31.3 aprovado em duas etapas pelo titular: ConfiguraÃ§Ãµes limpa, menu 56px com orelha, logo do cliente no recolhido e recomendaÃ§Ã£o das duas logos (30/12/2026) - PUBLICADA

- **AprovaÃ§Ã£o em 2 etapas:** primeiro pacote de 5 pontos visuais; depois dois adendos do
  titular (logo do cliente no menu recolhido; orientaÃ§Ã£o das duas logos com fallback seguro
  nos dois temas).
- **ConfiguraÃ§Ãµes sem cabeÃ§alho externo nem chips:** `<PageHeader title="ConfiguraÃ§Ãµes"
  description="Regras do sistema...">` externo removido (raiz de `SettingsPage` devolve sÃ³ o
  corpo); `SettingsSectionNav` (barra de chips entre categorias) removido e arquivo apagado;
  cada seÃ§Ã£o vira tela prÃ³pria limpa com tÃ­tulo + "Voltar" (sem `description`). VisÃ£o geral
  mantÃ©m 3 grupos/15 cartÃµes (8 seÃ§Ãµes + 7 mÃ³dulos) sem a etiqueta "abre tela"; textos que
  prometiam "nome exibido" ajustados.
- **`company.name` sai da UI e da ediÃ§Ã£o, sem apagar o dado no banco:** removido da topbar,
  do rodapÃ© lateral, do `SETTINGS_CATALOG` (`GET /api/settings` projeta 26 chaves) e do Passo 1
  do wizard (campo "Nome exibido"); o valor continua gravado/lido internamente
  (loadAppSettings/branding/documentos/provisionamento/setup) e no banco.
- **Menu lateral 56px com orelha externa:** recolhido = 56px com aba saliente Ã  direita
  (`.facil-sidebar-ear`, 26Ã—46, 24px para fora, seta `â†’`, `aria-label="Expandir menu
  lateral"`); aberto (256px) mantÃ©m botÃ£o no cabeÃ§alho com seta `â†` (`rotate-180`); Ã­cones
  centralizados; rodapÃ© sÃ³ com a versÃ£o.
- **Logo do cliente no recolhido (e nos dois temas):** `resolveEffectiveLogo(branding, dark,
  compact)` em `src/client/lib/logo-resolver.ts` â€” se a empresa personalizou QUALQUER logo, o
  shell usa a marca do prÃ³prio cliente nas duas superfÃ­cies (claro e Noturno, aberto e
  recolhido); o sÃ­mbolo/marca padrÃ£o do produto Facil sÃ³ aparece quando nada foi
  personalizado. `LogoMark` usa `object-fit: contain` no slot 36Ã—32.
- **OrientaÃ§Ã£o das duas logos em Identidade Visual:** banner "Cadastre os dois tipos de logo:
  tema claro e tema escuro.", hints reforÃ§ados, aviso Ã¢mbar do slot faltante (informativo) e
  status real de personalizaÃ§Ã£o via `branding` resolvido; campo `brand.display_name`
  ("Nome de exibiÃ§Ã£o") MANTIDO por decisÃ£o expressa do titular.
- **PublicaÃ§Ã£o (30/12/2026):** `npm run sign` 279 arquivos tree
  `87a1269927291f81e726e47445df357575c8e0202a3fd6430476c0ad1a17f0a7`; `npm run verify` OK;
  `npm run build`; `wrangler deploy` Worker `7fa12ec9-d1c1-4705-bc23-f3e34513e0cb`; provas de
  CSS/JS novos baixados da produÃ§Ã£o (True), 401 anÃ´nimos, contagens D1 prÃ© = pÃ³s (banco
  intocado, sem migration). Commit `8fa244d`, tag `v0.31.3` enviada. Testes: 41 arquivos / 280
  testes verdes; 101 asserÃ§Ãµes Playwright locais. **NÃƒO VALIDADO:** clique real do titular no
  navegador apÃ³s Ctrl+F5.

## D-95 - Logo do menu aberto e logo do menu fechado: dois uploads separados na Identidade Visual (0.31.6, 30/12/2026) - PUBLICADA

- **DecisÃ£o do titular (por voz, em adendos):** a personalizacao white-label e feita pelo proprio
  cliente e precisa de DOIS arquivos separados de logomarca: (1) a logo do menu ABERTO â€”
  campos "Logo do menu aberto (tema claro)" e "Logo do menu aberto (tema escuro)" â€” e (2) a logo
  do menu FECHADO â€” novo campo "Logo do menu fechado" â€”, exibida dentro do menu recolhido.
  A mesma logo comprimida no menu fechado foi explicitamente rejeitada ("nao e isso que eu pedi").
  Os exemplos 16:9 e 1:1 foram apenas ilustrativos: NENHUMA proporcao e imposta; cada arquivo e
  exibido inteiro (`object-fit: contain`) na proporcao natural da marca. Formato comum de imagem:
  PNG, JPG ou WebP ate 1 MB â€” nao e arquivo `.ico` e nada e chamado de "icone" nos rotulos.
- **Slot novo `logo-mark` (`brand.logo_mark`) sem migration:** `BRANDING_SLOT_IDS` com 5 slots
  (`logo-light`, `logo-dark`, `logo-mark`, `login-background`, `home-cover`), `BRANDING_DEFAULTS.
  logoMark` e `BrandingInfo.logoMark` (`PublicBrandingInfo` pre-login intacto); `worker/branding.ts`
  com `BRANDING_SLOTS["logo-mark"]` (1 MB, png/jpg/webp), `BRANDING_SETTING_KEYS` e
  `BRANDING_FILE_PATTERN` atualizados e `buildBranding` devolvendo `logoMark`; chave fora do
  `SETTINGS_CATALOG` (26 chaves do catalogo textual inalteradas).
- **Transicao sequencial:** aberto mostra a logo do menu aberto (slot 64px, largura automatica
  `measureExpanded` da 0.31.5); ao fechar, a logo do aberto faz fade-out em 150ms e some, e a do
  menu fechado entra em fade-in (200ms) com atraso de 480ms, quando o menu ja esta fechado em 56px;
  ao abrir, a do fechado sai em 120ms e a do aberto entra com atraso de 200ms.
- **Isolamento white-label:** `resolveEffectiveLogo` no compact prioriza o `logoMark` do proprio
  tenant (fallback na logo personalizada do aberto; padrao do produto sem upload) e no aberto
  nunca usa `logoMark`; testes `41-branding-whitelabel-isolation` provam A/B/C isolados (leitura,
  escrita/delete cruzado e parametro forjado sem afetar outro tenant, R2 200 de A, C so defaults).
- **Validacao real e publicacao:** upload real pela UI no Playwright local (setInputFiles + clique
  "Enviar imagem") com `validacao-upload-ui.json` (D1 local com chaves distintas, downloads 200
  bytes diferentes), `motion-timeline.json`, screenshots 10/11/13 e frames; `npm run check` 43
  arquivos / 289 testes verdes; sign 282 arquivos tree
  `6f3ce6a547e95988f07c22a10a6bcfbc0d5fadeb4848052f962890b563d41268`; verify OK; build OK; deploy
  Worker `afbd6492-673c-4b9e-b34e-aea2251cf17c`; producao 0.31.6 (chunks publicos com "Logo do
  menu fechado"/"Logo do menu aberto (tema claro)" True e sem "Logo curta (icone)"/"Logo quadrada
  (1:1)"; POST anonimo logo-mark 401; D1 pre=pos). Commit `757de53`, tag `v0.31.6` enviada.
  **NAO VALIDADO:** upload real em producao pelo titular na tela e abrir/fechar no navegador.

## D-96 - Logo do menu fechado tambem com variante por tema: 4 campos independentes (0.31.7, 30/12/2026) - PUBLICADA

- **Decisao do titular (por voz):** "e preciso ter a opcao de enviar a logo para o tema claro ou
  escuro" â€” a logo do menu fechado passa a ter variante por tema. Identidade Visual fica com
  QUATRO campos de logomarca independentes: "Logo do menu aberto (tema claro)", "Logo do menu
  aberto (tema escuro)", "Logo do menu fechado (tema claro)" e "Logo do menu fechado (tema
  escuro)" (PNG/JPG/WebP ate 1 MB, qualquer proporcao, sem `.ico`).
- **Retrocompatibilidade:** `logo-mark` (`brand.logo_mark`) vira a variante TEMA CLARO do menu
  fechado (quem ja subiu na 0.31.6 nao perde nada); novo `logo-mark-dark` (`brand.logo_mark_dark`,
  default `/branding/logo-mark-dark.webp`); `BRANDING_FILE_PATTERN` com `logo-mark-dark` antes de
  `logo-mark`; fora do `SETTINGS_CATALOG`; sem migration.
- **Prioridade no menu fechado:** mesmo tema -> variante do outro tema -> logo personalizada do
  menu aberto -> simbolo padrao do produto. No menu aberto nada muda (so `logoLight`/`logoDark`).
- **UI:** 4 cartoes agrupados no topo com previews nos fundos de cada tema, banner "Logos para o
  menu aberto e para o menu fechado, nos temas claro e escuro" e aviso ambar unico dos campos
  vazios quando ha alguma logo salva.
- **Validacao e publicacao:** provas Playwright locais (porta 8796) com 4 uploads reais pela UI
  (AZUL/VERDE/VERMELHA/AMARELA), D1 local com 4 chaves/hashes distintos, tema claro (aberto azul /
  fechado vermelho) e escuro (aberto verde / fechado amarelo) em `validacao-4-slots.json`;
  `npm run check` 43 arquivos / 294 testes verdes; sign 282 arquivos tree
  `85f75d96e7f63602acff1b2f060f9de72e7947782dcfa2a895ab1579fcb7e86e`; verify OK; build OK; deploy
  Worker `dc41488e-bcda-40a2-a76f-9e7e06f8ba0d`; producao 0.31.7 com strings dos 4 campos True e
  sem "Logo curta (icone)"; POST anonimo `logo-mark-dark` 401; D1 pre=pos. Commit `5cd141b`, tag
  `v0.31.7` enviada. **NAO VALIDADO:** upload real em producao pelo titular e teste nos dois temas.

## D-97 - Desbloqueios e resets auditados de seguranca pela plataforma, sem apagar auditoria (0.32.0 Facil + Painel 1.1.0, 30/12/2026) - PUBLICADA

- **Especificacao final do titular (literal + adendo):** "dentro da minha plataforma de gestao do meu
  SaaS, meu painel la, tenha uma area para eu visualizar TODOS os usuarios de todos os clientes que
  estao com o tempo de bloqueio correndo â€” bloqueados por excesso de tentativas de login e/ou porque
  esqueceram credenciais. Eles tem duas ferramentas: a primeira e zerar o contador e liberar para
  tentar mais uma vez; a segunda e redefinir a senha/credenciais porque esqueceu. Um cliente NAO pode
  ter essa funcao de liberacao de tempo â€” so eu tenho essa ferramenta de zerar contador de tempo. E
  eu so libero o contador de tempo para usuarios administradores, o cliente direto. Redefinicao de
  senha e outra coisa: meus clientes ja tem dentro do sistema redefinicao de senha dos seus usuarios
  [comuns]; no caso eu, como dono do SaaS, preciso poder resetar a senha desses USUARIOS
  ADMINISTRADORES."
- **Contador de seguranca mantido:** 10 falhas/15 min no login do Facil e 3 envios/15 min + cooldown
  60s de OTP do painel (`reserveOtpSend` intacto) â€” nao removido, nao afrouxado. O desbloqueio nao
  apaga auditoria: grava o marco `login_throttle_reset` (module `auth`, entityType `email`, entityId
  e-mail, na empresa do usuario) e o login passa a contar `login_failed` com `created_at > resetAt`;
  as falhas antigas permanecem no historico.
- **Plataforma-only:** as 4 rotas de seguranca ficam em `src/worker/routes/platform.ts` sob
  `requirePlatformAdmin` (401 anonimo, 403 tenant e 403 `is_platform_admin` falso); nenhuma rota/UI
  no Facil para a empresa cliente. No painel, tudo sob sessao do painel (`PANEL_ALLOWED_EMAILS` +
  OTP) e CSRF.
- **Zerar tempo restrito a `roles.code = 'admin'`:** `POST /api/platform/security/reset-login-throttle`
  devolve 403 para qualquer outro perfil sem gravar nada; a lista `GET /api/platform/security/blocked-logins`
  mostra todos (admin e nao-admin) com empresa, nome, e-mail, perfil (`roleCode`, `isAdmin`),
  `failCount` na janela e `lastAttemptAt`; na UI os botoes do nao-admin ficam desabilitados com
  aviso "Acoes restritas a administradores do cliente".
- **Reset de senha da plataforma restrito a admins (`POST /api/platform/security/reset-user-password`):**
  mesma tecnica da rota interna `POST /api/users/:id/reset-password` â€” senha temporaria
  `Fl-` + `randomToken(9)` (12 chars base64url), `hashPassword`, `must_change_password = 1`,
  `UPDATE ... WHERE id = ? AND company_id = ?`, `DELETE FROM sessions WHERE user_id = ?` e, no mesmo
  batch, o marco `login_throttle_reset` (para o temporario funcionar na hora mesmo com o admin
  bloqueado) + auditoria `user.reset_password` + resumo `user.password.reset` em `cmp_platform`.
  A senha temporaria e exibida UMA vez no modal do painel ("Copiar senha") para o titular entregar
  pessoalmente pelo canal seguro dele; nunca vai para auditoria, trilha local (`log:unblock-events`),
  log ou e-mail; funciona sem SMTP configurado.
- **Busca de administrador (`GET /api/platform/security/find-admin?email=`):** so `r.code = 'admin'`
  de empresas clientes (`cmp_platform` nunca), exato ou parcial com `%`/`_`/`\` escapados no LIKE e
  parametros sempre bindados, termo 3..200 chars, LIMIT 20, read-only â€” para quem esqueceu a senha
  antes de bloquear.
- **Contador de codigos do proprio painel e recuperacao fora do painel:** `POST
  /api/panel/security/reset-otp-counter` (autenticado; so e-mail da `PANEL_ALLOWED_EMAILS`; apaga
  `rl:sent:<email>` e `rl:cooldown:<email>`, nao apaga challenges `otp:`); `POST
  /api/panel/auth/recover-otp-counter` (publico na allowlist de sessao: valida e-mail+senha da
  plataforma contra o Facil, exige `isPlatformAdmin` e allowlist, encerra o token temporario com
  `client.logout`, apaga so `rl:sent`/`rl:cooldown`, rate limit proprio `rl:recover-ip:<ip>` 10/15
  min, sem criar sessao e sem pular o OTP; na tela de login: link discreto "Estou bloqueado para
  pedir codigo" + botao destacado quando `OTP_RATE_LIMITED`).
- **Trilha local:** KV `log:unblock-events` (ate 50 eventos `{id, at, action, target, by, ok}`,
  mais recentes primeiro, TTL 180 dias), sem senha/codigo/token; `GET /api/panel/security/unblock-log`
  devolve os 20 ultimos e `allowedEmails` (sem segredo).
- **Validacao:** Facil `npm run check` 44 arquivos / 303 testes verdes (nova suite 42 com 9 casos);
  `tests/42` prova auditoria preservada, re-bloqueio apos 10 falhas novas, 403 de nao-admin nas duas
  ferramentas, temporaria entrando com `mustChangePassword: true`, sessoes revogadas e senha ausente
  de `audit_log`. Painel `npm run check` 2 arquivos / 21 testes (12 antigos + 9 novos em
  `tests/security.spec.ts`, incluindo anti-bypass da recuperacao com contadores intactos em 401/403 e
  trilha sem a senha temporaria). Prova E2E local com os 2 Workers reais em
  `D:\backups\verificacao-bloqueios-e2e.json` (ok=true, 22 asserts, 0 erro de console): destruir 10
  falhas de admin e de nao-admin, listar os 2, zerar tempo do nao-admin 403 real cross-worker e
  continua 429, zerar tempo do admin 200 e login volta 200, reset de senha pela UI retorna
  `Fl-...` que entra 200 exigindo troca com senha antiga 401, busca de admin, contador OTP allowlist
  200 / fora 403, recuperacao externa com senha errada 401 (contadores intactos) e correta 200
  (contadores apagados, 0 Set-Cookie); screenshots lidos
  (`D:\backups\painel-1.1.0-seguranca-bloqueados.png`, `painel-1.1.0-modal-senha-temporaria.png`,
  `painel-1.1.0-login-recuperacao.png`).
- **Publicacao:** Facil 0.32.0 (commit `493cf61`, tag `v0.32.0`, tree
  `430a59538d4b11f5d3ff717a51b312d2f656d8339159d869db057ea0161ba6a0`, Worker
  `4b5877c4-ca73-47b6-9b28-3cfc844f9147`, 4 rotas novas 401 anonimo em producao, D1 pre=pos sem
  migration) e Painel 1.1.0 (commit local `e586353`, Worker
  `63d84d5c-abc4-402c-b388-d21371a4f3fd`, health `"panelVersion":"1.1.0"`, 6 rotas autenticadas 401
  anonimo, sonda `recover-otp-counter` senha errada 401 sem criar `rl:sent`/`rl:cooldown`, chunk com
  os textos novos). Ordem respeitada: Facil primeiro, Painel depois. Zero migrations (39), zero SQL
  de escrita manual em producao, secrets do painel intocados.
- **NAO VALIDADO (depende do titular logado em producao com a senha dele):** uso real logado da
  pagina "Acessos e bloqueios" em producao, recebimento real do e-mail OTP apos clicar em Continuar e
  a recuperacao com a senha correta em producao.

## D-98 - Painel Plataforma 1.2.0: 2FA principal por autenticador TOTP (RFC 6238) com recuperacao por e-mail Facil (30/12/2026) - PUBLICADA

- **Decisao do titular (literal):** "Autenticarmos com usuario e senha, depois com codigo de
  autenticacao de um autenticador como o Google. E se eu nao tiver mais acesso ao autenticador, eu
  posso recuperar com um codigo por e-mail." E sobre o e-mail: "Nao podemos receber o e-mail feio
  simples, sem detalhe nenhum, porque o proprio Google reconhece como spam... precisamos configurar
  o e-mail para ele ir com a identidade visual do Facil, bem feitinho."
- **2FA principal = TOTP, nao e-mail:** o login normal passa a ser e-mail allowlistado + senha da
  conta de plataforma (validada no Facil) + codigo de 6 digitos do aplicativo autenticador
  (Google Authenticator ou qualquer app RFC 6238/4226, HMAC-SHA1, 30s). Nenhum e-mail e enviado no
  login normal (`stage: "totp"`/`"enroll"`); o OTP de e-mail de `verify-otp`/`resend-otp` foi
  removido do fluxo.
- **Ativacao sem PC:** na 1a entrada o painel gera um segredo base32 (160 bits CSPRNG) e o
  navegador mostra **QR Code** (SVG gerado pelo pacote `qrcode`, sem imagem externa e sem
  `dangerouslySetInnerHTML` â€” passa na CSP) + a **chave em blocos com "Copiar chave"** (para quem
  esta no celular usar "+" -> "Inserir chave de configuracao") + campo do codigo de 6 digitos.
  Confirmar com o 1o codigo (`enroll-totp`) grava `totp:config` ativo e ja abre a sessao. O segredo
  ativo nunca mais sai numa resposta; `login-start` com config ativo devolve so `stage: "totp"`.
- **Seguranca reforcada e limites preservados:** 5 tentativas por desafio (4 erros 401, 5o esgota
  -> 429 `TOO_MANY_ATTEMPTS` e desafio apagado); desafio TTL 10 min e uso unico; **anti-replay**
  (`lastAcceptedStep`): codigo do mesmo passo de 30s ou anterior e rechacado (`401 TOTP_REPLAYED`,
  consumindo tentativa); janela Â±1 passo (relogio levemente fora). `rateLimitAuthIp` (20/15 min) e
  `reserveOtpSend` (3 envios/15 min + cooldown 60s, agora para o e-mail de recuperacao) intactos â€”
  falha de SMTP continua consumindo cota (sem reembolso). `recover-otp-counter` (zerar contador
  por senha, 10/15 min por IP) mantida.
- **Recuperacao por e-mail (so com desafio `totp` valido):** `send-recovery-email` recebe apenas
  `challengeId`; o destino e sempre `challenge.email` da allowlist (e-mail forjado no body e
  ignorado e o objeto Zod descarta campos extras). Codigo CSPRNG de 6 digitos hasheado SHA-256 com
  pepper (`challengeId:code:pepper`), TTL 10 min, 5 tentativas proprias. `verify-recovery` valido
  **apaga o `totp:config` antigo no mesmo instante** (o aparelho perdido para de valer), transforma
  o desafio em `enroll` com segredo novo e devolve `stage: "enroll"` com QR/chave **sem abrir
  sessao**; o login so termina depois de `enroll-totp` com o novo autenticador. Nenhum momento o
  autenticador antigo segue ativo e nenhum estado "logado sem 2FA".
- **Troca voluntaria logada:** cartao "Autenticador do painel" na Visao geral -> modal "Trocar
  autenticador": `POST /api/panel/security/reconfigure-totp` (sessao + CSRF) reexige a senha da
  conta de plataforma (e encerra o token temporario no Facil), devolve um `enroll` novo **sem
  apagar o autenticador atual**; `enroll-totp` com o desafio de reconfiguracao troca o segredo e
  mantem a sessao aberta (`{ ok: true, replaced: true }`, sem novo cookie).
- **E-mail com identidade visual Facil e tecnica anti-spam honesta:** template `recoveryEmailTemplate`
  (navy `#0B192C`, teal `#0f766e`, fundo `#F8FAFC`, texto `#0F172A`, tabelas com estilos inline,
  selo "F" em CSS, codigo em mono grande, aviso de seguranca, rodape) â€” **sem imagens externas e
  sem nenhum link `<a href>`**; `mime.ts` monta `multipart/alternative` com `text/plain` e
  `text/html` em base64 UTF-8 (76 colunas por CRLF), `From: Painel Facil <lima.atecnica@gmail.com>`
  (endereco autenticado do proprio Gmail -> SPF/DKIM/DMARC nativos), `Subject` encoded-word UTF-8
  base64, `Date` UTC, `Message-ID`, CRLF em tudo e dot-stuffing; `smtpDeliver` envia e termina com
  `\r\n.\r\n`. **Honestidade:** o visual e o multipart bem formado ajudam a credibilidade, mas
  quem mais evita spam e a autenticacao nativa do remetente Gmail; nao ha garantia de 100% de
  entrega na caixa de entrada â€” so testes reais no Gmail do titular confirmam (item no TODO).
- **Arquivos novos/alterados no painel (repo `D:\DEV\Opencode\FacilPainel`):** novos
  `src/server/totp.ts`, `src/server/totpStore.ts`, `src/server/authEvents.ts`, `src/server/mime.ts`,
  `src/server/recoveryEmailTemplate.ts`, `src/client/components/QrCode.tsx`,
  `src/client/components/ReconfigureTotpDialog.tsx`; alterados `src/server/auth.ts` (OtpChallenge
  com `mode`/`pendingSecret`/`recovery*`/`reconfigure`), `src/server/routes/auth.ts`,
  `src/server/routes/panel.ts` (reconfigure-totp), `src/server/smtp.ts`, `src/server/mailer.ts`,
  `src/server/index.ts` (`1.2.0`), `src/client/pages/LoginPage.tsx`, `src/client/pages/OverviewPage.tsx`,
  `package.json`/`package-lock.json` (`qrcode` + `@types/qrcode`, 0 vulnerabilidades), `README.md`.
- **Validacao:** `npm run check` **5 arquivos / 40 testes verdes** (totp.spec com os 6 vetores
  oficiais RFC 6238, janela, anti-replay e otpauth; mime-recovery.spec com debug do assunto
  encoded-word, base64 76 colunas, acentos, sem links e smtpDeliver real contra socket fake;
  totp-flow.spec com TOTP independente node:crypto; panel.spec 12 e security.spec 9 adaptados).
  E2E local com os 2 Workers reais (persist/KV isolados, config temporaria sem service binding
  removida ao fim): `D:\backups\verificacao-totp-painel-1.2.0\e2e-totp.json` ok=true, 13 asserts,
  0 erro de console; screenshots lidos `totp-qr-enroll.png`, `totp-tela-6-digitos.png`,
  `totp-reconfigurar-modal.png`. **Publicacao:** Painel 1.2.0 deploy Worker
  `51096eea-6706-4753-a7f8-377606f5b7c0`, commit local `67ec5cc`; producao: health
  `"panelVersion":"1.2.0"`, secrets so nomes (`PANEL_OTP_PEPPER`, `PANEL_SMTP_PASS`), sonda
  `login-start` senha errada -> 401 `INVALID_CREDENTIALS` (Service Binding vivo; nenhum
  `otp:`/`totp:` criado), chunk `index-DCBD9x_f.js` com "Ative seu autenticador", "Perdi o acesso
  ao autenticador", "Google Authenticator", "Acessos e bloqueios", "Zerar tempo", "Trocar
  autenticador", "Copiar chave" True. Facil 0.32.0 intocado (nada em src/migrations/tests).
- **NAO VALIDADO (depende do titular em producao):** ativar o autenticador no Google Authenticator
  do celular dele com a senha real (em producao ainda nao existe `totp:config`), fazer login real
  com TOTP, e a entrega real do e-mail de recuperacao na caixa do Gmail.

## D-99 - Regra reforcada: Painel Plataforma e DESKTOP-ONLY, para PC (30/12/2026) - REGRA PERMANENTE

O titular reforcou regra critica apos testar o Painel pelo celular deliberadamente
para conferir se ela seria seguida, palavra dele: o Painel de gestao do SaaS **nao
vai ser acessado por telefone**; ele acusou que "ate agora voce nao seguiu a regra,
voce esta comecando a moldar a plataforma para um dispositivo mobile e essa nao e
ideia".

- **Sentido da regra:** nenhuma adaptacao, otimizacao, texto ou fluxo do Painel
  pode assumir uso por telefone. O Painel e ferramenta de PC. Acessos pontuais do
  titular por celular sao teste dele, nao direcao de produto.
- **Auditoria honesta feita em resposta (30/12):** nenhuma moldura estrutural para
  mobile existe no Painel (unico @media do CSS e prefers-reduced-motion;
  classes sm:/xl: sao grades de janela do Tailwind, nao telefone; sem menu
  mobile, sem alvo de toque, sem layout colapsado). O que existia de orientado a
  celular: (a) a redacao da tela de ativacao do autenticador ("Se voce esta no
  celular, copie a chave...") e (b) as instrucoes passo a passo que o assistente
  passou no chat para o titular entrar pelo celular (por ele estar sem PC no
  momento) â€” impressao de moldagem, nao mudanca de layout.
- **Correcao imediata (Painel 1.2.1):** redacao da tela de ativacao reescrita
  desktop-first ("escaneie o QR com o app do celular" com o Painel aberto no PC);
  a chave copiavel permanece so como alternativa manual se o QR nao escanear.
- **Excecao inerente registrada:** mencionar "celular" apenas como aplicativo
  autenticador (TOTP vive num app de telefone por natureza, com o Painel no PC) â€”
  nao e acesso ao Painel por telefone.
- Gravada como regra permanente em memory/AGENTS.md ("Painel Plataforma e
  DESKTOP-ONLY, para PC").

## D-100 - Painel Plataforma completo: projeto a elaborar antes de implementar; comunicacao equipe<->clientes e so um modulo (31/12/2026) - EM ELABORACAO

Apos validar login/TOTP no PC, o titular avaliou o Painel atual (1.2.1, 4 paginas) como fraco
para gestao de um SaaS e pediu: buscar referencias, criar plano e entregar projeto completo -
sem implementar "qualquer coisa". Instrucao dele: nada de mudanca aleatoria; plano primeiro,
aprovado por ele, depois implementacao por fases.

- **Central de comunicacao (confirmada pelo titular, 31/12):** canal entre a **equipe de gestao do
  SaaS** (titular + sua equipe, com papeis) e os clientes. O cliente abre o chamado dentro do
  Facil e a equipe responde **diretamente pelo Painel**, em caixa compartilhada com atribuicao
  por operador, nota interna separada de resposta ao cliente e auditoria por ator. Hoje esse canal
  nao existe: o support_requests do Facil e o suporte **interno** de cada empresa (respondido
  por usuarios da mesma empresa com support.manage) - o canal cliente->plataforma e modulo novo,
  desenhado para nao quebrar o isolamento por tenant nem o suporte interno existente.
- **Escopo e maior que a comunicacao:** o titular reforcou que a central e so um item; o projeto
  cobre a gestao completa do SaaS sobre a base ja existente (empresas, auditoria, acessos e
  bloqueios, TOTP): visao executiva/KPIs, ciclo de vida e pagina 360o da empresa, usuarios e
  acessos, LGPD, saude/operacao, billing/planos/limites (F8), comunicacoes/avisos, busca global
  e **equipe do painel com papeis** (hoje: conta unica de plataforma + allowlist; o desenho preve
  operadores individuais com papel e TOTP proprio, nunca conta compartilhada).
- **Restricoes que valem para o projeto inteiro:** desktop-only, para PC (D-99); painel continua
  sem ler conteudo operacional de cliente por padrao (suporte a plataforma so enxerga o que o
  cliente enviou nesse canal); toda acao destrutiva auditada com confirmacao; nenhuma remocao de
  tela/campo existente sem pedido literal (regra permanente de escopo).
- **Estado:** auditoria local do Painel/Facil concluida em 30/12; pesquisa de referencias
  (researcher) em andamento com o ajuste de equipe recebido em 31/12; plano a entregar em arquivo
  no repo D:\DEV\Opencode\FacilPainel\docs\ + resumo ao titular. Nada sera implementado antes
  da aprovacao dele.

- **Adendo 31/12/2026 - plano entregue, aguardando aprovacao:** pesquisa de referencias concluida
  (researcher, relatorio filtrado pela realidade do Facil) e confrontada com o codigo. Plano em
  D:\DEV\Opencode\FacilPainel\docs\PLANO-PAINEL-COMPLETO.md (commit 7d884f): 5 blocos
  (Empresas 360o, Comunicacao, Acessos e bloqueios, Saude e uso, Equipe+Auditoria) em Fases
  1->2->3; Fase 4 billing/F8 depois; Fase 5 impersonacao opcional (recomendado nao fazer).
  Achados que moldam o plano: equirePlatformAdmin exige oleCode='platform_admin'
  (src/worker/auth.ts:219) - Fase 1 reescreve autorizacao por papel no servidor e TOTP por
  operador com migracao transparente do titular; canal cliente->equipe estende
  support_requests com udience='platform' reusando sala tempo real/anexos R2/email_outbox
  ja provados, sem tocar no suporte interno de cada empresa. Nada implementado; proximos passos
  dependem da aprovacao do titular (ordem das fases, quem elimina empresa, equipe/papeis,
  desenho do canal).

## D-101 - Plano do Painel APROVADO pelo titular; cliente ativo/em uso NAO pode ser removido (31/12/2026) - APROVADO, FASE 1 EM IMPLEMENTACAO

O titular respondeu "Aprovado" ao plano completo do Painel (D-100) e acrescentou uma regra
nova, literal: **o cliente que ja esta ativo e utilizando o sistema nao deve ser removido**.

- **Trava de remocao (regra permanente):** a eliminacao de empresa fica bloqueada no SERVIDOR
  enquanto companies.status = 'active' - a rota de preview/eliminacao responde 409 com a
  orientacao de suspender, exportar os dados e concluir a janela de desligamento antes de
  eliminar. Vale para qualquer cliente ativo (inclui a CorpServices), nao e protecao de uma
  empresa especifica gravada no codigo. Suspender/reativar continuam operacoes normais do
  dono (reversiveis); "remover" aqui e a eliminacao definitiva LGPD.
- **Premissas aprovadas junto:** ordem Fases 1->2->3 do plano; eliminar empresa restrito ao
  papel Owner; canal cliente->equipe estendendo support_requests com udience='platform'
  (Fase 2); equipe inicial do painel = so o titular, com operadores criaveis depois na tela
  Equipe (Fase 1), cada um com login + TOTP proprios.
- **Execucao:** Fase 1 (fundacao: papeis de operador no servidor, TOTP por operador, tela
  Equipe, Empresa 360o com metadados, KPIs/busca global, layout desktop fixo e a trava acima)
  delegada ao dev em 31/12/2026, com publicacao e validacao do titular no PC antes da Fase 2.
  FacilPainel segue desktop-only (D-99).

## D-102 - Fase 1 do Painel publicada (Facil 0.33.0 + Painel 1.3.0); validacao do titular pendente (31/12/2026)

Executada e publicada a Fase 1 (fundacao) do plano aprovado (D-100/D-101):

- **Facil 0.33.0** (commit 99f7cc7, tag 0.33.0, deploy 3317805-e87f-471a-827e-a08f52b17d55):
  migration  040_platform_operator_roles; papeis platform_owner|platform_admin|platform_support|
  platform_reader em cmp_platform com llanestq@gmail.com promovido a owner no D1 remoto;
  equirePlatformAdmin por papel + equirePlatformRole com matriz no servidor (GETs staff;
  mutacoes owner+admin; eliminar so owner; operadores so owner); motivo obrigatorio em
  suspender/exportar/eliminar; **trava D-101** (ativa -> 409 COMPANY_ACTIVE_PROTECTED no
  preview e no delete, nada excluido; suspensa elimina como antes); endpoints novos
  /overview, /search, /companies/:id/detail (so metadados) e /operators* com senha
  temporaria 1x fora de auditoria. Testes 45 arquivos/309 verdes (spec nova 43 com 6 casos).
- **Painel 1.3.0** (commit local 865cc4, deploy 4f03b98-7e20-4efe-969f-5b8fe3c3b2ea): sessao
  com papel do operador, gates BFF/UI por papel, TOTP por operador (	otp:config:{userId}) com
  migracao transparente da chave legada do titular (mesmo segredo provado localmente), tela
  Equipe, Empresa 360o, KPIs na Visao Geral, busca global Ctrl+K, layout desktop fixo sem a
  barra estreita (D-99), dialogo de eliminar bloqueado para empresa ativa e com
  motivo+senha para suspensa. Testes 6 arquivos/47 verdes (spec nova phase1 com 7 casos).
- **Verificacao:** E2E local 2 Workers isolados 27/27 asserts (owner/support/reader reais,
  matriz 403, operador criado logando com TOTP proprio, re-login do owner com o mesmo
  autenticador); screenshots conferidos pelo primario (dialogo D-101 sem botao de confirmar;
  pagina 360o) em D:\backups\verificacao-fase1-painel-0.33.0-1.3.0\shots\; producao conferida
  pelo primario (build-info 0.33.0, health do painel 1.3.0, anonimo 401).
- **NAO VALIDADO:** login real do titular em producao no PC apos a migracao da chave TOTP - e o
  proximo passo dele; se o codigo dele for recusado, a recuperacao por e-mail (D-99) continua
  disponivel na tela do autenticador. Fase 2 (comunicacao) nao iniciada.

## D-103 - URGENTE: identidade visual de cliente so DEPOIS do login; vazamento pre-login corrigido na 0.33.1 (31/12/2026)

Relato do titular com print de aba InPrivate em maquina limpa: a tela de login do Facil exibia
logo, nome (Corp Services Group), fundo e cor da empresa cliente **antes de qualquer login**.
Para o titular isso e grave: marca/dados de um cliente nao podem ser exibidos a terceiros;
a identidade do cliente so pode carregar **apos a autenticacao** dele.

- **Causa raiz localizada no codigo (31/12):** (1) GET /api/auth/setup-status publico devolvia
  companyName/	heme/randing da empresa padrao cmp_corpservices
  (src/worker/routes/auth.ts:93-119) e o boot web aplicava isso no estado pp antes do
  /me (src/client/lib/session.tsx:104-112) - o login renderizava a marca da CorpServices a
  partir dai, sem slug e sem sessao; (2) GET /api/branding/public?slug= (desenho F4) entregava
  a marca de qualquer empresa ativa anonimamente (src/worker/routes/branding.ts);
  (3) fallback fixo "CorpServices Group" no rodape do login (login.tsx:153);
  (4) /branding-asset/:companyId/:file servia arquivos do tenant sem autenticacao
  (src/worker/index.ts:167), com cache publico imutavel.
- **Decisao (titular):** toda superficie anonima (login, suporte publico, setup) mostra **somente
  a identidade do produto Facil** (defaults estaticos). A marca do cliente carrega apenas com
  sessao autenticada daquele tenant (web via cookie; app/e-mail via URL assinada de curta/
  media duracao emitida no payload autenticado); logout limpa a marca do estado. Fica revogado
  o desenho F4 de "marca publica por slug antes da sessao" para exibicao pre-login.
- **Correcao delegada ao dev (release 0.33.1, so repo Facil):** setup-status sempre com defaults
  do produto; boot web nao aplica marca pre-login; login sem fetch por slug e sem fallback
  hardcoded; endpoint publico por slug aposentado (404 uniforme); assets de tenant exigindo
  sessao do mesmo tenant ou assinatura valida (anonimo 401, outro tenant 404, cache private);
  auditoria de outras superficies anonimas; mobile auditado (leitura) para nao quebrar logos
  pos-login. Painel 1.3.0 intocado.

- **Adendo 31/12/2026 (decisao do titular sobre o link personalizado):** o titular escolheu a
  alternativa do **link personalizado por cliente**: o link generico (/, /login) abre SEMPRE
  na identidade do produto Facil (nunca exibe cliente - fecha o vazamento reportado), e o link
  proprio de cada empresa (/acesso/<slug>, ex.: /acesso/corpservices) abre o login ja com a
  identidade visual daquele cliente, mesmo antes de autenticar - quem recebe esse link e a
  propria empresa; nenhum dado operacional e exposto pre-login em nenhum dos dois caminhos.
  Ajuste sobre a correcao em andamento: o endpoint publico por slug NAO e aposentado; ele fica
  restrito a resolver a marca (allowlist de apresentacao) para o login via link personalizado,
  com URLs de assets assinadas de curta duracao emitidas nessa resposta; assets continuam
  exigindo sessao do tenant ou assinatura valida (anonimo sem assinatura 401, outro tenant 404).

- **Encerramento da correcao em producao (31/12/2026, 0.33.1):** commit 13fad25, tag 0.33.1,
  deploy ef2612aa-8880-4f79-855d-7b1912701de4; segredo BRANDING_ASSET_URL_SECRET criado em
  producao (nome conferido, valor nunca impresso). Regra final: / e /login = produto Facil;
  /acesso/<slug> = marca do cliente pre-login via endpoint allowlist com URLs assinadas de
  30 min; assets de tenant = sessao do mesmo tenant ou assinatura valida (anonimo 401, outro
  tenant 404, cache private). Testes 46 arquivos/311 verdes + Playwright local 18/18 (prints
  conferidos pelo primario); producao reconferida pelo primario (setup-status anônimo sem
  marca, publico da CorpServices assinado, asset sem assinatura 401). Mobile auditado
  read-only: URLs assinadas de 30 dias no AppMeta funcionam nos <Image>; cache antigo do app
  volta ao normal no proximo /me. Pendente apenas a validacao do titular nos dois links em
  aba anonima.

- **Adendo 31/12/2026 (correcao da linha do tempo):** a verificacao inicial do primario ocorreu
  DEPOIS do rollback e concluiu errado que nao houve deploy. A lista de deployments do Worker
  acil agora confirma: deploy do layout rejeitado as 17:40Z (21ab28b1-8973-4f8b-8459-4b3f5d021aba,
  antes da ordem de segurar chegar), rollback as 18:34Z para ef2612aa (0.33.1, 100% atual).
  A foto do titular (15:36 -03, rodape v0.33.2) era a aba com bundle em cache do deploy
  rejeitado. Estado final: producao na 0.33.1 com o layout anterior, tag v0.33.2 removida do
  GitHub, main com o commit de revert no topo (conteudo 0.33.1). Modificacao descartada.

## D-104 - Fase 2 solicitada: suporte direto a plataforma so pelo admin do cliente, aba extra no suporte existente (31/12/2026) - PESQUISA EM ANDAMENTO

O titular pediu a Fase 2 (comunicacao equipe de gestao <-> clientes) com regras novas explicitas:

- **Quem abre:** somente **administradores do sistema da empresa cliente** tem a ferramenta para
  abrir solicitacao direto para a plataforma (pedir ajuda e receber atendimento). Usuario comum
  NAO abre chamado para a plataforma - continua usando o suporte interno da propria empresa.
- **Onde abre:** no **Facil**, numa **aba extra dentro da Central de Suporte que ja existe**
  (/ajuda), reutilizando o mesmo chat, anexos e trilha de mensagens ja provados. O chamado do
  admin e direcionado a plataforma (udience='platform' sobre o support_requests, desenho da
  Fase 2/3.2 do plano aprovado) e respondido pela equipe **diretamente pelo Painel**.
- **Ferramentas de resolucao (pedido do titular):** antes de implementar, buscar **que tipo de
  situacao acontece quando um cliente pede ajuda**, imaginar/prever situacoes futuras e prever
  as ferramentas no painel para a equipe resolver qualquer problema, manter o site funcionando e
  a satisfacao dos clientes. Pesquisa de cenarios/taxonomia/ferramentas delegada ao researcher
  em 31/12/2026; o desenho da Fase 2 sai dela + da auditoria do suporte atual.
- **Auditoria do suporte atual (31/12):** POST /api/support/requests mistura fluxo publico
  (senha perdida) e interno; qualquer logado abre help interno; a fila exige support.manage
  **da mesma empresa** (staffIds/staffEmails por company) - o canal novo precisa de gate de
  admin do tenant + udience='platform' invisivel ao suporte interno da empresa (so solicitante
  admin + equipe da plataforma veem), reusando sala tempo real (Durable Object por solicitacao),
  anexos R2 do tenant e email_outbox na mesma transacao.
- **Gate de publicacao (licao do incidente do layout 0.33.2):** Fase 2 implementa e entrega
  preview/evidencias para o titular avaliar **antes** de qualquer deploy; nada vai a producao sem
  revisao dele.

- **Adendo 31/12/2026 - pesquisa de cenarios concluida e desenho MVP da Fase 2 fechado:**
  taxonomia de 25 cenarios em faixas P0-P3 (emergencia/seguranca, bloqueios de acesso, operacao/
  duvidas/bugs, LGPD/administrativo/melhoria/plano-futuro), cada um com sinais, diagnostico por
  metadados, acao resolutiva no Painel e template de resposta. Achado central: os cenarios P1 de
  acesso ja tem ferramenta (zerar tempo, redefinir senha so-admin, reativar empresa, exportar ZIP);
  faltam as ferramentas do canal (fila/detalhe com nota interna separada, templates por cenario,
  SLA simples com pausa em aguardando-cliente, acoes rapidas a partir do chamado, tarefa interna,
  historico por empresa). Limites duros registrados: plataforma nunca le conteudo operacional do
  cliente, nunca reseta usuario comum, senha temporaria nunca vai pelo chat, sem promessa de prazo
  de funcionalidade, sem impersonacao. Implementacao delegada em modo PREVIEW LOCAL (sem bump,
  sem sign, sem commit/push/deploy): publicacao so apos avaliacao do titular.

- **Adendo 31/12/2026 - ajustes do titular na avaliacao do preview (pre-requisitos de publicacao):**
  ao avaliar o preview da Fase 2, o titular pediu: (1) fila do Painel organizada por situacao -
  Abertos, Pendentes, Em atendimento, Finalizados; (2) **pasta Arquivados**: ao finalizar, o
  chamado e arquivado automaticamente e sai da fila operacional, ficando consultavel no arquivo;
  (3) **numero de protocolo unico por solicitacao** (proposta FAC-<ano>-<sequencial global>),
  gerado na abertura, visivel ao cliente e a equipe, com consulta/busca por protocolo e historico
  de chamados (inclusive arquivados) visivel ao cliente no Facil. Junto da correcao ja apontada
  (metadados de notificacao a operadores fora da aba E-mails do tenant). Nada publica antes
  desses ajustes + nova avaliacao do titular.

- **Adendo 31/12/2026 - publicacao da Fase 2 aprovada pelo titular:** apos avaliar o preview
  ajustado (situacoes Abertos/Pendentes/Em atendimento/Finalizados, pasta Arquivados,
  protocolo unico FAC-<ano>-<seq>, outbox de operadores filtrado), o titular escolheu
  "Publicar Fase 2". Release alvo: Facil 0.34.0 (migrations 0041/0042, tag v0.34.0) +
  Painel 1.4.0, com backup do D1 antes das migrations remotas e verificacao em producao;
  rollback conhecido = Facil ef2612aa (0.33.1) + Painel f4f03b98 (1.3.0). A validacao final
  e do titular em producao (admin da CorpServices abre chamado pela aba Suporte Facil;
  equipe responde no Painel) junto do login da Fase 1 ainda pendente.

- **Encerramento 31/12/2026 - Fase 2 publicada (Facil 0.34.0 + Painel 1.4.0):** apos avaliacao
  do preview ajustado, o titular aprovou a publicacao. Release: Facil commit/tag 3e45026/
  0.34.0 (deploy d94592fb, tree assinado 911e675d...) e Painel commit local  37a312
  (deploy 4300e230, health 1.4.0); backup do D1 pre-migration em
  D:\backups\facil-pre-0.34.0-20261231\ (308.227 bytes, SHA-256 43fc2237...fdd2);
  migrations 0041/0042 aplicadas no remoto com indice unico parcial de protocolo e
  rchived_at; zero linhas platform criadas pelo deploy. Ajuste tecnico incluido no commit:
  uildCode/parseConsumptionRange em America/Sao_Paulo (virada UTC->BRT). Producao
  reconferida pelo primario (versoes, tree, sondas anonimas 401, ls-remote). Rollback:
  Facil ef2612aa + Painel 4f03b98 (schema aditivo compativel). Pendente: validacao real
  do titular (login no Painel pos-Fase 1 + primeiro chamado real de admin da CorpServices).

- **Adendo 01/01/2027 - ajustes pos-teste aprovados para publicar:** o titular escolheu
  "Publicar ajustes" apos avaliar o preview (tempo real no Painel, anexo enviado pelo
  Painel, cancelar/encerrar do cliente com justificativa apos o atendimento, e-mails por
  movimentacao). Release alvo: Facil 0.35.0 (migration 0043, tag v0.35.0) + Painel 1.5.0,
  com backup do D1 pre-migration. Envio da plataforma: cmp_platform nao tem chaves
  mail.* em producao; o publish inclui override por variaveis/segredo do Worker do
  Facil para os kinds platform_* (titular cadastra a senha de app do Gmail no dashboard,
  sem expor em chat/git), com os nomes exatos reportados pelo dev; ate la, os avisos
  ficam pendentes na fila (invisiveis ao tenant) e o restante da Fase 2 funciona normal.

- **Adendo 01/01/2027 - ajustes pos-teste publicados:** Facil 0.35.0 ( 49f55a, tag
  v0.35.0, deploy 86386f46, tree 66cf035c...) + Painel 1.5.0 (cdf1ed local,
  deploy 586fdd2); migration 0043 aplicada com backup previo em
  D:\backups\facil-pre-0.35.0-20270101\ (330.923 bytes, SHA-256 140c059d...).
  Envio da plataforma por override env PLATFORM_MAIL_* no Worker do Facil (precedencia:
  mail.* completo de cmp_platform vence; senao env) - titular cadastra os valores
  no dashboard Cloudflare (senha de app so como segredo do Worker). Producao reconferida
  pelo primario (versao/tree, health 1.5.0, sondas 401, ls-remote). Rollback: Facil
  d94592fb (0.34.0) + Painel 4300e230 (1.4.0).

- **Adendo 01/01/2027 - correcao do chat do Painel aprovada para publicar:** apos avaliar o
  preview (conversa em bolhas no padrao do Facil com composer fixo, anexo abrindo via BFF
  /api/panel/support/... em vez do path do Facil no dominio errado, refetch imediato ao
  focar/voltar a aba alem do polling, e conteudo dos e-mails platform_* enxuto com 1 link),
  o titular escolheu "Publicar correcao". Release alvo: Facil 0.35.1 (so conteudo dos
  e-mails + testes; sem migration, 0043 ja esta em producao) + Painel 1.6.0 (chat
  SupportChat, URL BFF de anexo, polling robusto). Rollback: Facil 86386f46 (0.35.0) +
  Painel 586fdd2 (1.5.0).

- **Adendo 01/01/2027 - correcao do chat publicada (0.35.1/1.6.0):** apos avaliacao do
  preview, o titular aprovou publicar. Facil df2e489/tag 0.35.1 (deploy 93841215,
  tree 336a4f8c..., 296 arquivos; sem migration nova, topo do D1 = 0043) + Painel
  4e6284 local (deploy 77be6db, health 1.6.0). Causas corrigidas: URL de anexo do
  payload do Facil usada na origem do Painel (404) -> BFF unico; conversa em articles com
  composer no fluxo -> bolhas padrao Facil com composer fixo; polling so por
  visibilitychange -> refetch em focus + loop estavel + no-store. Rollback: Facil
  86386f46 (0.35.0) + Painel 586fdd2 (1.5.0). Pendente: teste ao vivo do titular
  (mensagem sem F5 ao voltar a aba + anexo abrindo) e o dominio gratis eu.org em paralelo.

- **Adendo 01/01/2027 - e-mails da plataforma: manter o Gmail por enquanto:** apos avaliar
  as alternativas gratuitas (dominio gratis eu.org com aprovacao manual longa; FreeDNS +
  Brevo free instantaneos), o titular decidiu **manter como esta por enquanto**: o Gmail
  otimizado ja configurado no Worker acil (conteudo enxuto publicado na 0.35.1) segue
  como canal dos avisos platform_*; nenhuma conta nova e criada e nenhuma variavel e
  trocada agora. Os runbooks (docs/email-freedns-brevo-gratis.md e
  docs/email-dominio-gratuito-eu-org.md) ficam registrados para retomada somente por
  ordem nova do titular. Risco residual aceito por enquanto: parte dos avisos pode cair
  em spam ate um dominio autenticado entrar.

- **Adendo 01/01/2027 - modelo do dev mantido:** comparados os modelos disponiveis no
  provedor OpenCode/Zen (incl. opencode/deepseek-v4.1-flash-free a US$ 0, equivalente
  ao atual), o titular escolheu **manter o modelo pago atual**
  (opencode-go/deepseek-v4.1-flash#high em gents/dev.md) para a rodada de ajustes
  do Painel. O free do Zen fica como reserva se houver limite/qualidade aceitaveis.
- **Ajustes do Painel pedidos pelo titular (preview antes de publicar):** login nunca
  pre-preenche o e-mail (app nao persiste; travar com teste de contexto limpo); remover a
  busca do menu lateral (Ctrl+K segue so no teclado) e o bloco e-mail/Titular/Sair do
  rodape da sidebar, com usuario no **canto superior direito** (avatar/nome/papel +
  menu, padrao do sistema); remover o botao Atualizar sem funcao clara; e criar a pagina
  **Configuracoes** do Painel (minha conta/senha/autenticador, timeout de sessao,
  allowlist e remetente de recuperacao, e-mail da plataforma) para ajustar pela
  interface, sem banco/SQL nem edicao de arquivos.

- **Adendo 01/01/2027 - ajustes do Painel aprovados para publicar:** apos avaliar o preview
  (login abre vazio - placeholder fixo com o e-mail do titular removido; sidebar sem busca
  e sem bloco de usuario no rodape; menu do usuario no canto superior direito; sem botao
  Atualizar; pagina Configuracoes em 3 secoes com segredos write-only), o titular escolheu
  "Publicar ajustes". Release alvo: Facil 0.36.0 (endpoints mail-settings/me-change-password,
  sem migration) + Painel 1.7.0. Rollback: Facil 93841215 (0.35.1) + Painel 77be6db (1.6.0).

- **Adendo 01/01/2027 - ajustes do Painel publicados (0.36.0/1.7.0):** apos avaliacao do
  preview, o titular aprovou publicar. Facil 2801e05/tag 0.35.0 NAO - tag correta
  0.36.0 (deploy 66797b80, tree abe4f90..., 300 arquivos; sem migration, topo
  do D1 = 0043) + Painel d722a3a local (deploy c6bc7f66, health 1.7.0). Conteudo:
  login sem placeholder de e-mail do titular (era fixo no codigo) e sem persistencia;
  sidebar sem busca/rodape de usuario; menu do usuario no topo direito; sem botoes
  Atualizar redundantes; pagina Configuracoes (conta/senha/autenticador, timeout de
  sessao e allowlist/remetente via KV do Painel, e-mail da plataforma via endpoints
  mail-settings/me/change-password no Facil, segredos write-only). Nenhum dado real
  alterado no deploy (settings em defaults/env). Producao reconferida pelo primario.
  Rollback: Facil 93841215 (0.35.1) + Painel 77be6db (1.6.0).

- **Adendo 02/01/2027 - pacote junto aprovado para publicar:** o titular escolheu
  "Publicar pacote junto" apos conferir o preview (ficha tecnica por categoria no
  Patrimonio + correcao das iniciais do avatar no Painel). Release alvo: Facil 0.37.0
  (migration 0044 remota com backup previo, tag v0.37.0) + Painel 1.7.1 (so avatar).
  Rollback: Facil 66797b80 (0.36.0) + Painel c6bc7f66 (1.7.0).
