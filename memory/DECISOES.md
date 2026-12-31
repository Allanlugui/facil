# Decisões Arquiteturais: Facil

## D-01 — Caminhos canônicos em `D:\DEV`; `F:\DEV\memory` não existe (16/10/2026) — VALIDADO

- **Contexto:** o protocolo de inicialização afirma que a memória global fica em `F:\DEV\memory` e
  alerta que `D:\dev\memory` "não deve ser considerado correto automaticamente".
- **Verificação:** `Test-Path 'F:\DEV\memory'` → `False`. A máquina possui apenas as unidades `C:`,
  `D:` e `E:`. `Test-Path 'D:\DEV\memory'` → `True`. `D:\dev\memory` e `D:\DEV\memory` resolvem para
  o **mesmo** diretório (o Windows é case-insensitive). O `D:\DEV\criar-projeto.bat` define
  `set "GLOBAL_ROOT=D:\dev\memory"`, confirmando o caminho realmente configurado.
- **Decisão:** a raiz canônica do ecossistema é `D:\DEV`. A memória global reside em `D:\DEV\memory`
  e o conhecimento global deste projeto em `D:\DEV\memory\Facil\`. A referência a `F:\DEV\memory` no
  prompt de inicialização é **stale** e foi descartada.
- **Auditoria complementar:** a referência `F:` **não existe em nenhum artefato do ambiente** —
  `criar-projeto.bat`, os dois `.txt` de protocolo (`Primeiro prompt...`, `PROMPT DE RETOMADA
  UNIVERSAL`), `~/.config/opencode/*` e `~/.agents/` usam `D:\dev\memory` ou não citam caminho algum.
  Ou seja: a infraestrutura está consistente; o `F:` veio apenas no texto do prompt desta sessão.
- **Impacto:** nenhum arquivo global foi criado, movido ou alterado para "compensar" o caminho
  incorreto; nenhum artefato de protocolo foi editado; nenhum cérebro paralelo foi criado.
- **Causa raiz da referência:** em 14/10/2026 a unidade `F:\` foi migrada para `D:\` (ROBOCOPY;
  logs em `%TEMP%\opencode\migracao-f-d-*.log`). O `F:` do prompt é texto **pré-migração**, não uma
  configuração atual. Após a migração, o caminho válido é `D:\DEV\memory`.

## D-02 — `Facil` é o projeto canônico desta iniciativa (16/10/2026) — VALIDADO

- **Contexto:** existem dois diretórios descrevendo o mesmo produto (Plataforma Unificada de Gestão
  de Facilities):
  - `D:\DEV\Opencode\facilities-management` — bootstrap de **22:01:51**, abortado em `[2/5]` pelo bug
    do `.bat` (parênteses não escapados), concluído manualmente depois;
  - `D:\DEV\Opencode\Facil` — bootstrap de **22:36:22**, executado de `[1/5]` a `[5/5]` com sucesso,
    **depois** de o usuário corrigir o `.bat` (arquivo reescrito às 22:17:53, com `^(` e `^)` nas
    linhas 284 e 287).
- **Decisão:** `Facil` é o projeto canônico — é o diretório declarado oficialmente pelo usuário, o
  único com bootstrap íntegro e o único no `working directory` da sessão ativa.
  `facilities-management` é um **predecessor superado**, mantido intacto (nada apagado ou movido).
- **Migração de conhecimento:** o conhecimento de valor do predecessor foi absorvido neste projeto
  (D-01 acima, P-01 em `PROBLEMAS.md`, P-03, A-03 em `APRENDIZADOS.md`). Nenhum arquivo do
  predecessor foi copiado em massa.
- **Pendência:** o destino do predecessor (arquivar ou remover) depende de decisão do usuário (P-03).

## D-03 — Estratégia de deploy decidida somente após o PROMPT MESTRE (16/10/2026) — PLANEJADO

- **Contexto:** projeto novo; regra global = Cloudflare Workers + Workers Builds; nada existe (sem
  Git, sem `wrangler.toml`, sem integração Cloudflare, sem URL).
- **Decisão:** não criar infraestrutura de deploy antes de conhecer os requisitos. A stack (runtime,
  framework, banco, autenticação, tarefas em segundo plano) será decidida na FASE 1 e, apenas se for
  compatível, o deploy seguirá Cloudflare Workers + Workers Builds. Cloudflare Pages não substitui
  Workers sem justificativa técnica documentada. Nada será publicado sem validação e autorização
  explícita.
- **Impacto:** detalhamento em `DEPLOY.md`.

## D-04 — Stack: Workers + Hono + D1 + React (SPA Vite) (17/10/2026) — VALIDADO

- **Contexto:** PROMPT MESTRE exige aplicação web pt-BR, banco relacional, autorização no backend,
  operação em campo (mobile) e custo zero de serviços pagos.
- **Decisão:** Cloudflare Workers + Hono 4 (API) + D1/SQLite (banco) + React 19 + Vite 7 +
  Tailwind v4 + React Router 7 + Zod 4 (cliente), com testes em vitest 5 + `@cloudflare/vitest-plugin`
  (D1 isolado por spec).
- **Evidência:** 107/107 testes; typecheck limpo (worker e cliente); build; `wrangler deploy --dry-run`;
  smoke 11/11; verificação visual desktop/mobile.
- **Motivo:** um único runtime para API e assets (Workers), SQL relacional com integridade por trigger,
  deploy no padrão global do ecossistema sem serviço pago novo.

## D-05 — Rejeições documentadas: Next.js/OpenNext e Supabase (17/10/2026) — VALIDADO

- **Next.js via OpenNext:** adiciona camada de adaptação e peso ao passo de build sem requisito do
  produto; a SPA com Vite cobre o caso (o produto é um painel operacional autenticado, sem SEO).
- **Supabase (ou outro BaaS pago):** o PROMPT MESTRE proíbe novo serviço pago sem autorização e o
  projeto exige regras de negócio transacionais (motor de estoque) — mantidas no Worker + D1.
- **Divergências do `padroes-codigo.md`** (Next.js, ORM, multi-tenant) ficam registradas aqui em vez de
  silenciadas; as regras globais continuam sendo a referência geral.

## D-06 — Modelo de dados operacional (17/10/2026) — VALIDADO

- **Quantidades** em milésimos inteiros (`*_milli`); a API traduz para decimal no limite HTTP.
- **Dinheiro** em centavos inteiros (`*_cents`); nunca ponto flutuante.
- **Datas** TEXT ISO-8601 **UTC geradas pelo backend**; conversão para `America/Sao_Paulo` só na
  apresentação (helper `format.ts` lê `company.timezone`).
- **`db.batch()` é a primitiva de atomicidade** (D1 não tem transação interativa): gravação de
  movimento + saldo + auditoria acontece em um único batch.
- **Saldo é derivado:** `stock` é materialização; `movements` é a fonte de verdade; correção só por
  reversão (histórico nunca é editado/apagado).
- **Integridade no banco:** triggers impedem saldo negativo quando `stock.allow_negative=false`; o app
  faz pré-checagem apenas para mensagem amigável e delega a decisão ao banco.

## D-07 — Autenticação e autorização (17/10/2026) — VALIDADO

- **Senhas:** PBKDF2-SHA256 via WebCrypto, 100 000 iterações, salt 16 bytes, 256 bits, base64 em
  colunas separadas (`password_hash`, `password_salt`, `password_iterations`).
- **Sessão:** token opaco aleatório (não JWT) persistido em D1, entregue em cookie `HttpOnly` +
  `SameSite=Lax`; logout e troca de senha revogam sessões; throttle de login (10 falhas/15 min).
- **Autorização:** matriz `role_permissions` aplicada por rota no servidor (`requirePermission`);
  `default deny`; ninguém concede privilégio que não possui; telas escondem ações por UX, mas o
  servidor decide de novo (403 real testado).
- **"Assinatura eletrônica"** = autoria autenticada + trilha de auditoria (nunca apresentada como
  ICP-Brasil).

## D-08 — Idempotência contra envio duplicado (17/10/2026) — VALIDADO

- Toda submissão crítica aceita `request_key` único (UNIQUE no banco). Duplicata → falha de UNIQUE →
  rollback; se **todas** as chaves já existem, o servidor responde com `idempotentReplay: true` e o
  resultado anterior, em vez de duplicar o efeito.
- O cliente gera chaves `ui-<fluxo>-<uuid>` por tentativa de diálogo (cons, ticket-mat, wo-mat,
  receipt, movimento).

## D-09 — Arquitetura do cliente (17/10/2026) — VALIDADO

- SPA React Router com `createBrowserRouter`; **code-splitting por rota** (`React.lazy` + Suspense):
  login/setup não baixam o sistema inteiro (bundle principal 362 kB / 114 kB gzip).
- Guardas (`RequireSession`, `RequireAnonymous`, `PermissionGate`, `AppShell`) são **UX**: escondem
  telas impossíveis e melhoram a navegação; a autoridade continua no servidor.
- Um único design system (`lib/ui.tsx`): Button, Field/Input/Select/Textarea, Card, Stat, Table,
  Tabs, Dialog, Badge, Dot, Alert, Toast, EmptyState, LoadingBlock, ErrorBlock, PageHeader.

## D-10 — Deploy permanece PLANEJADO (17/10/2026) — NÃO VALIDADO

- `wrangler.jsonc` está pronto (name `facil`, assets `dist/client` com `run_worker_first: ["/api/*"]`,
  binding D1 `DB`, `migrations_dir`), validado por `wrangler deploy --dry-run`.
- **Nada foi publicado:** não há repositório Git, conta Cloudflare, `database_id` real nem
  autorização explícita. Publicar exige: git init + commit, `wrangler d1 create facil-db`,
  substituir o placeholder, aplicar migrations remotas e conectar Workers Builds.

## D-11 — Seeds: demo e reset de fábrica (17/10/2026) — VALIDADO

- `seeds/demo.sql` insere apenas dados-mestres (estrutura, catálogo, fornecedores, 6 usuários demo com
  senha pública `Demo@Facil2026`), é idempotente (`INSERT OR IGNORE`) e **não** lança saldo/movimento —
  entradas devem passar pelo motor real (compras/recebimento/ajuste) para manter movimento, saldo e
  auditoria coerentes.
- `seeds/reset.sql` apaga dados operacionais em ordem de FK e preserva referência das migrations
  (Ums, tipos, categorias, permissões, perfis de sistema, settings) e zera `counters`.
- Ambos testados no D1 local: reset → smoke (setup real) → seed → contagens conferidas.

## D-12 — Predecessor arquivado por decisão do usuário (17/10/2026) — VALIDADO

- **Contexto:** P-03 (dois diretórios do mesmo produto). O usuário decidiu **arquivar**.
- **Ação executada:** `D:\DEV\Opencode\facilities-management` → `D:\DEV\Opencode\_arquivo-facilities-management`
  (rename; conteúdo e timestamp de criação preservados — 16/10/2026 22:01:51). Nada foi apagado.
- **Pendência cosmética:** o registro `facilities-management` no Serena ainda aponta para o caminho
  antigo (ferramenta `remove_project` não exposta nesta sessão); remover pelo dashboard quando
  conveniente.

## D-13 — Guard de rotas cliente↔worker no pipeline (17/10/2026) — VALIDADO

- **Contexto:** P-07 (cliente chamava `/api/inventory`; o worker monta `/api/inventories`) escapou de
  107 testes verdes e da varredura visual porque os testes de API chamam os caminhos corretos por
  construção e a varredura media só layout (overflow).
- **Decisão:** `scripts/check-api-paths.mjs` (`npm run check:api`, encadeado dentro de
  `npm run check`) cruza todo literal `/api/...` do cliente com os mounts + `router.*` do worker;
  qualquer divergência falha com exit 1. Teste negativo comprovou a detecção.
- **Convenções associadas:** página nova exige fluxo real pela UI (abrir → agir → conferir efeito),
  e a varredura visual passou a checar mensagem de erro visível além de overflow (A-09/A-10).

## D-14 — Central de Suporte: canais público/interno, token e fila (17/10/2026) — VALIDADO

- **Contexto:** pedido do usuário (17/10/2026): redefinição de senha acessível da tela de login
  (nome, setor, matrícula + justificativa), resposta do administrador com fila; página de suporte
  estilo blog (dicas de segurança, informativos, FAQ) para logados; não logados usam a página
  pública + formulário de ajuda; cada mensagem também vira e-mail.
- **Decisão:** dois canais sobre o mesmo modelo (`support_requests` + `support_messages`): público
  sem sessão (`/suporte`, `/suporte/acompanhar/:token`) e interno (`/ajuda`). O **token é a
  credencial** do solicitante anônimo — só o hash fica no banco; o token em claro é devolvido uma
  única vez na criação. Fila FIFO com posição **discreta** (badge só enquanto `queued`). Permissão
  nova `support.manage` concedida **apenas ao perfil admin** (suporte = administrador/TI).
- **Anti-abuso pré-captcha:** no máximo 3 pedidos abertos por e-mail e 80 mensagens por pedido;
  pedidos resolvidos bloqueiam novas mensagens (abrir novo pedido).
- **E-mails:** pedido, mensagem e mudança de status entram em `email_outbox` (fila com entrega
  idempotente e adaptadores Resend/Brevo); sem provedor configurado ficam `pending`, visíveis e
  reenviáveis na aba E-mails. Staff→solicitante não inclui o link de acompanhamento (só há hash).
- **Notificações internas:** para quem tem `support.manage` em pedido/mensagem nova e para o
  solicitante logado quando o staff responde (links para rotas válidas — lição P-14).
- **Evidência:** migration `0008_support.sql`; `tests/10-support.spec.ts` (7 testes); fluxo real no
  Playwright (anônimo → pedido → acompanhamento → resposta do staff → mudança de status → e-mails
  pendentes); pipeline verde (118/118); capturas `ux-shots/v4-*.png`. **Nada publicado.**

## D-15 — Captcha fica para a camada final, após validar o processo (17/10/2026) — VALIDADO

- **Contexto:** decisão explícita do usuário nesta sessão: o captcha só entra **depois** de o
  processo de suporte/redefinição de senha estar 100% validado — é a última camada de segurança e
  valerá também para os logins.
- **Decisão:** não implementar captcha agora. Enquanto isso, a proteção é contenção no servidor
  (limite de pedidos abertos por e-mail, limite de mensagens por pedido, nada exposto sem token).
- **Impacto:** reavaliar quando o usuário validar o fluxo em uso real; a implementação futura entra
  como camada isolada (sem tocar no modelo de dados).

## D-16 — Envio de e-mail por outbox + adaptador; provedor segue pendente (F-13) (17/10/2026) — VALIDADO (outbox) / SUPERADO em D-20 e D-21

- **Decisão:** e-mails nunca são enviados "soltos" pelas rotas — tudo passa por `email_outbox`
  (pending/sent/failed) com entrega idempotente (`deliverOutbox`) e adaptadores já implementados
  para Resend e Brevo; configuração em Configurações (`mail.enabled`, `mail.provider`,
  `mail.api_key`, `mail.from`). Sem provedor configurado nada quebra: os e-mails ficam registrados
  e reenviáveis.
- **Pendência do usuário (F-13):** ~~escolher provedor/domínio~~ **RESOLVIDO em 18/10/2026:** o
  provedor escolhido foi o Gmail da própria conta (`relay` em D-20 e, na ativação real, `gmail`
  por senha de app em D-21). O desenho da outbox deste registro permanece o vigente.

## D-17 — Temas (5 presets) e reorganização de Configurações (F-18) (18/10/2026) — VALIDADO

- **Contexto:** pedido do usuário (18/10/2026): o grupo "Gestão" da barra lateral confundia —
  Catálogo, Estrutura, Relatórios, Auditoria e Usuários passam a viver dentro de Configurações,
  agrupados por área; e o sistema ganha **5 temas** com padrão definido pelo admin e escolha
  individual no perfil.
- **Navegação:** a barra lateral fica com "Operação" + "Configurações"; **nenhuma URL muda**
  (`/catalogo`, `/estrutura`, `/relatorios`, `/auditoria`, `/usuarios` continuam válidas — só saem
  do menu lateral). Configurações ganha menu por seção (`/configuracoes/<secao>`: inicio, aparencia,
  geral, estoque, consumo, compras, suporte, anexos, categorias, administracao); o acesso continua
  por permissão (`anyOf` das permissões de destino).
- **Modelo de tema:** `settings['ui.theme']` = padrão do sistema (admin, seção "Aparência");
  `users.theme` = escolha pessoal (**NULL = seguir o sistema** — opção "Tema do sistema" no perfil).
  Lista fixa em `src/shared/themes.ts`: `classico, corporativo, escuro, violeta, ambar`.
- **Implementação:** cada tema é um bloco `[data-theme=...]` de variáveis CSS em `styles.css`
  (paleta, fonte, cantos/raio, superfícies — `--color-surface`/`--color-overlay` substituem
  `bg-white`/overlays fixos); fontes via CDN do Google Fonts com fallback de sistema; o traço dos
  ícones muda por regra escopada em `svg.theme-icon` (classe aplicada pelo helper `icon()`), para
  não achatar ícones com traço deliberado (ex.: Spinner). Pré-pintura via `localStorage
  ['facil.theme']` evita "piscar" o tema errado no carregamento; o efeito da sessão sempre reaplica
  o valor efetivo vindo do servidor. Vale para o sistema inteiro, incluindo login e páginas públicas.
- **Evidência:** migration `0009_themes.sql` (`users.theme` + seed `ui.theme = 'classico'`);
  `PATCH /api/auth/preferences` (auditoria módulo `profile`, ação `theme_update`, antes/depois;
  `theme: null` limpa o override); `tests/11-preferences.spec.ts` (3 testes); verificação visual
  desktop 1440×900 e mobile 390×844 (login, sistema, prévias dos 5 temas, escuro e corporativo
  aplicados ao vivo, seções, somente-leitura); pipeline verde **121/121**.

## D-18 — Anexos grandes do suporte em Cloudflare R2 (F-19) (18/10/2026) — VALIDADO

- **Decisão do usuário:** armazenar os anexos das conversas de suporte (screenshot/PDF/documento,
  inclusive grandes) em **Cloudflare R2** (free tier aceito), com **metadados em D1**
  (`attachments`); anexos antigos gravados como BLOB no D1 continuam legíveis e baixáveis.
- **Requisitos:** solicitante e administrador enviam arquivos pelo chat; padrão de **20 MB por
  arquivo, configurável** (`attachments.max_bytes` no catálogo de Configurações — o limite antigo de
  400 KB existia por causa do D1); uploads **anônimos por token** seguem regras mais restritas
  (tamanho/tipo). Sem serviço pago novo; binding R2 funciona simulado no `wrangler dev`; nada é
  publicado sem autorização (D-10).
- **Implementação (migration `0012_support_attachments.sql`):** a tabela `attachments` foi
  reconstruída (SQLite não afrouxa `NOT NULL` por `ALTER`) para: `content BLOB` opcional,
  `uploaded_by` opcional (solicitante anônimo não tem conta; `author_name` preserva quem enviou),
  colunas novas `storage` (`d1`/`r2`) e `r2_key`, com `CHECK (content IS NOT NULL OR r2_key IS NOT
  NULL)`. Linhas antigas continuam `storage='d1'` com o BLOB no banco.
- **Regras do upload:** sessão (staff ou solicitante logado) — até 10 arquivos por mensagem, teto de
  `attachments.max_bytes` por arquivo e por mensagem (padrão 20 MB; catálogo permite 10 KB a 50 MB);
  token (sem sessão) — até 3 arquivos e teto de **5 MB** por arquivo/mensagem, tipos reduzidos a
  imagem/PDF/texto. Teto de 40 anexos por pedido (anti-abuso). O binário sobe para o R2 **antes** do
  batch do D1; se o batch falhar, os objetos recém-gravados são removidos (sem órfãos).
- **Leitura:** `GET /api/support/attachments/:id` (sessão, exige acesso ao pedido) e
  `GET /api/support/track/:token/attachments/:id` (token) fazem streaming do R2 (ou do BLOB legado);
  a remoção (`DELETE /api/support/attachments/:id`, só staff) apaga o objeto e a linha com auditoria
  `support.attachment.delete`. As rotas genéricas de anexo **recusam** `support_message` (passam a
  negar também qualquer tipo fora do mapa — antes o tipo desconhecido pulava a checagem de
  permissão na leitura).
- **Evidência:** `tests/14-support-attachments.spec.ts` (6 testes: fluxo dos dois lados, regras do
  anônimo, acesso/remoção, teto configurável, legado D1); verificação real no navegador (pedido
  SUP-2026-000003: solicitante anexou print por token, staff respondeu com PDF, remoção auditada,
  bucket local com 1 blob restante); capturas `ux-shots/f19-*.png`; pipeline verde **134/134**
  (14 arquivos), `check:api` 50×113, `wrangler deploy --dry-run` OK.

## D-19 — `typecheck` deixa de ser no-op; guard real dos dois projetos (18/10/2026) — VALIDADO

- **Contexto:** o `tsconfig.json` raiz é solution-style (`files: []` + references); `tsc --noEmit`
  não checava arquivo algum. Rodando os projetos diretamente apareceram 3 erros latentes do módulo
  de suporte (tabela de artigos usando `PublicArticle` sem `published`; token possivelmente
  `undefined` em `support-public.tsx`).
- **Decisão:** `npm run typecheck` passa a rodar `tsc -p tsconfig.worker.json --noEmit` e
  `tsc -p tsconfig.client.json --noEmit`; os erros latentes foram corrigidos (`published: boolean`
  na interface `PublicArticle`, que a API sempre devolve; `match?.[1] ?? value` no link de
  acompanhamento).
- **Pendência opcional:** `tests/**` fica fora de ambos os projetos (hoje coberto pelo eslint);
  um `tsconfig.tests.json` pode entrar depois.

## D-20 — Envio para qualquer e-mail via relay no Gmail, custo zero (F-13) (18/10/2026) — VALIDADO

- **Decisão do usuário:** sem provedor pago e sem domínio próprio. O Resend grátis sem domínio só
  entrega no e-mail do dono da conta, então a saída zero-custo escolhida foi usar a **própria conta
  Gmail como remetente real** através de um **Web App do Google Apps Script** (relay HTTPS que chama
  `MailApp`). Guia passo a passo + código do script: `docs/email-relay-gmail.md`.
- **Implementação:** novo provedor `relay` na fila `email_outbox` (que já era o caminho único de
  envio). Configurações novas na seção "Suporte e e-mail": `mail.relay_url` (só HTTPS — validado na
  gravação) e `mail.relay_secret`; ambos aceitam vazio (canal desligado), como `mail.api_key`.
  O adaptador faz POST JSON `{ secret, to, subject, text, name }` e **só marca `sent` com HTTP 2xx
  + `{"ok": true}`** — qualquer outra resposta vira `failed` com o motivo (nunca registra envio não
  confirmado; ex.: página de login HTML do Google = falha, não sucesso silencioso).
- **Limites declarados:** Gmail comum ~100 destinatários/dia (Workspace ~1.500/dia); o remetente
  exibido é `company.name` + a conta Google. Resend/Brevo continuam disponíveis (trocar
  `mail.provider`) para quando houver domínio próprio, sem mudança de código.
- **Evidência:** migration `0010_mail_relay.sql` (2 chaves novas); `src/worker/mailer.ts`;
  catálogo/validação em `routes/settings.ts` (`assertHttpsUrl`); rótulos e avisos no cliente
  (`settings.tsx`, `support.tsx`); `tests/12-mail-relay.spec.ts` (3 testes: payload/entrega,
  envio imediato com relay configurado, falhas + recuperação no reenvio). Verificação real no
  navegador: configuração pela UI, aviso "Enviando via relay", reenvio disparando chamada de saída
  real ao Google → `Relay respondeu 404` registrado na coluna Erro; configurações restauradas ao
  padrão. Pipeline verde **124/124** (12 arquivos).

## D-21 — Segunda via de envio zero-custo: `gmail` por SMTP com senha de app (F-13) (18/10/2026) — VALIDADO

- **Contexto/decisão:** o usuário ativou uma **senha de app** da própria conta Gmail e pediu para
  usar essa via em vez do Apps Script. O Worker passa a falar **SMTP direto** com
  `smtp.gmail.com:465` (TLS implícito via `cloudflare:sockets`), autenticado com `mail.from` +
  `mail.gmail_app_password` — sem script do lado do Google. O provedor `relay` (D-20) permanece
  como alternativa; trocar `mail.provider` muda a via sem tocar no restante do sistema.
- **Implementação:** `src/worker/smtp.ts` (cliente SMTP mínimo: EHLO, AUTH PLAIN com fallback 334,
  MAIL FROM/RCPT TO/DATA/QUIT; mensagem RFC 5322 com cabeçalhos acentuados em `=?UTF-8?B?…?=` e
  corpo base64; timeout de 20 s; erro com o motivo do servidor — ex.: `535 Username and Password
  not accepted`); adaptador `gmail` em `mailer.ts`; chave nova `mail.gmail_app_password`
  (migration `0011_gmail_smtp`; aceita vazio = canal desligado; espaços colados são ignorados).
  Guia: `docs/email-gmail-senha-app.md` (criar senha de app; ~500 destinatários/dia no Gmail comum).
- **Semântica de `sent`:** igual à do relay — `sent` = servidor SMTP aceitou a mensagem (250 no fim
  do DATA). **Devoluções (bounce) acontecem depois e chegam na caixa do remetente**: o Gmail aceita
  até domínios inexistentes (observado com `admin@facil.local`) e devolve o aviso ao remetente. Em
  uso real, usuários internos precisam de **e-mail de verdade** para não gerar devoluções.
- **Evidência:** sonda local (Node, temporária) autenticou 235 antes da implementação;
  `tests/13-smtp.spec.ts` (4 testes de diálogo com socket simulado: sucesso completo, AUTH 535,
  queda do servidor, fallback 334); `08-settings.spec.ts` atualizado (nova chave; gmail
  aceito/limpo). Pipeline verde **128/128** (13 arquivos). Verificação real: configuração pela UI →
  4 e-mails **entregues de verdade** para `lima.atecnica@gmail.com` (1 de teste + os 3 do pedido
  real SUP-2026-000002); status "Enviado" confirmado no banco (`sent_at` preenchido, sem erro).
  Capturas `ux-shots/f13b-gmail-config.png` e `ux-shots/f13b-gmail-outbox.png`.
- **Segurança:** a senha de app fica na tabela `settings` em texto (mesma superfície de
  `mail.api_key`) e foi informada pelo usuário via chat — rotacionável a qualquer momento em
  `myaccount.google.com` → Senhas de app (basta atualizar `mail.gmail_app_password`).

## D-22 — Checklist de execução na OS: permissão, fotos e rastro (F-09) (18/10/2026) — VALIDADO

- **Contexto:** pedido original do usuário — o técnico cria o próprio checklist na OS designada a
  ele, marca as atividades conforme executa e anexa fotos das etapas; o gestor de facilities também
  cria itens. Era o item F-09 do `PLANO-COMPLEMENTOS.md`.
- **Quem edita:** `workorders.execute` (técnico, gestor e admin). **Nenhuma permissão nova** foi
  criada: o checklist é parte da execução da OS. Quem só tem `workorders.view` vê, não edita — o
  servidor responde 403 (ocultar botão não é controle de acesso). OS **cancelada** recusa item novo;
  a OS **concluída não congela** o checklist, para permitir marcar etapas feitas antes de fechar.
- **Fotos:** reaproveitam o módulo de anexos existente com
  `entity_type = 'work_order_checklist_item'` (D1, teto `attachments.max_bytes`) em vez de
  armazenamento próprio ou R2 — o volume é pequeno e a leitura segue a regra da OS. Remover a etapa
  apaga as fotos dela no mesmo lote (sem órfão); remover apenas a foto continua exigindo ser quem
  enviou (ou admin), como no resto do sistema.
- **Rastro:** cada item criado/concluído/reaberto/removido grava evento na linha do tempo da OS
  (`work_order_events.type = 'checklist'`) e auditoria `work_order.checklist_*` com antes/depois; o
  detalhe da OS já devolve as fotos por item (uma requisição só, sem N+1).
- **Aviso:** adicionar item na OS de outra pessoa notifica o responsável; o próprio técnico não é
  notificado das próprias ações.
- **Alternativas descartadas:** tabela de anexos própria (duplicaria download/permissão/remoção);
  R2 para as fotos (complexidade sem ganho — fotos de celular comprimidas cabem no teto do D1).
- **Evidência:** migration `0013_work_order_checklist.sql` (tabela + tipo de evento `checklist`);
  `POST/PATCH/DELETE /api/workorders/:id/checklist` em `workorders.ts`; card no detalhe da OS;
  `06-workorders.spec.ts` +7 testes; pipeline verde **141/141**; uso real no navegador (técnico
  Diego Rocha e gestora Ana Souza); capturas `ux-shots/checklist-*.png`.
- **Obrigatório (decisão do usuário, 18/10/2026):** se o checklist for criado pelo **gerente de
  facilities** (somente esse papel), o preenchimento é obrigatório — a `POST /:id/close` **bloqueia a
  conclusão** enquanto houver item do gerente pendente (409 com a lista de rótulos no `details`).
  Etapas do próprio técnico ou de admin continuam **opcionais** e não bloqueiam. O cliente mostra
  badge "Obrigatório", aviso no card e o diálogo de conclusão desabilita o botão com a lista de
  pendências (UX adiantada; o servidor é a barreira). O detalhe da OS retorna `createdByManager`
  por item (papel do criador via JOIN com `roles`).

## D-23 — Interfaces por perfil: painel inicial e menu próprios (F-20, fase 1) (18/10/2026) — VALIDADO

- **Decisão do usuário (18/10/2026):** cada perfil de acesso deve ter sua própria interface.
  Escolhas registradas: (1) **painel inicial + menu por perfil** — sem identidade visual por perfil
  nesta fase (cores/selos ficam como opção futura); (2) **fase 1** = técnico de manutenção,
  gerente de facilities, solicitante e administrador; comprador, estoquista, limpeza e recepção
  entram na fase 2 reaproveitando os mesmos componentes.
- **Arquitetura:** nada de aplicativos separados nem endpoints por perfil. O painel inicial é um
  recorte do **mesmo** `GET /api/dashboard/summary`, com blocos adicionais estritamente escopados
  por permissão/identidade (herança direta do P-12): `tickets.mine` é sempre "em que eu participo"
  (nunca a fila global, mesmo com `view_all`), o recorte pessoal da OS exige `workorders.view` e
  filtra por `assignee_id`, a fila de aprovação exige `purchases.approve` e as ordens travadas por
  checklist só aparecem para gestão/admin (`roleCode` já existente na sessão — sem
  denormalização).
- **Cliente:** `dashboard.tsx` dividiu-se em `TechHome`, `RequesterHome` e `OverviewHome` (visão
  geral + extras de gestão + atalhos do admin); `layout.tsx` ganhou `navForRole` com seções
  renomeadas ("Meu dia", "Meus serviços") e ordem própria por perfil; `/chamados?novo=1` abre o
  formulário direto (atalho do solicitante) e limpa o parâmetro da URL.
- **Alternativas descartadas:** telas totalmente separadas por perfil (custo alto de construção e
  manutenção — avaliado com o usuário na decisão); denormalizar o papel do criador de item de
  checklist (já resolvido por JOIN em D-22 — o painel segue a mesma regra); um endpoint novo por
  perfil (duplicaria contagens e o escopo de segurança).
- **Evidência:** `dashboard.ts` (blocos novos + guardas), `dashboard.tsx` (3 visões), `layout.tsx`
  (`navForRole`), `tickets.tsx` (`?novo=1`); `09-reports.spec.ts` estendido (141/141 em 14
  arquivos); verificação visual real com os 4 perfis (capturas `ux-shots/perfil-*.png`); dados de
  teste removidos do D1 ao final.

## D-24 — Busca aproximada na seleção de produto e estoque só para os perfis responsáveis (F-11) (18/10/2026) — VALIDADO

- **Decisão do usuário (18/10/2026):** (1) todos os campos de seleção de produto passam a usar
  **busca com filtro enquanto digita** (aproximada — trecho do nome/SKU, sem acento, em qualquer
  ordem), porque o estoque terá centenas de itens e menu suspenso não escala; (2) o **controle de
  estoque** (menu, rota e API) fica visível só para **administração, gerente de facilities e
  estoquista**; os demais perfis têm apenas o que é necessário (consumo, ordens/chamados) — sem
  exibir informação além do necessário por perfil.
- **Busca em SQLite sem extensão:** nada de coluna denormalizada nem migração. A normalização (sem
  acentos, minúsculas) acontece dos dois lados do `LIKE`: em TS para o termo digitado e em SQL para
  a coluna, via cadeia de `replace()` gerada pelo **mesmo mapa de acentos** (`src/worker/search.ts`).
  Detalhe que importa: `lower()` do SQLite só dobra A-Z — o mapa cobre acentos maiúsculos e
  minúsculos explicitamente; e cada termo vira um `AND` independente (ordem das palavras não
  importa), com ordenação por `instr()` do primeiro termo. A alternativa (coluna `search_text`
  mantida por código) foi descartada: exigiria migração + backfill sem `unaccent` e qualquer
  caminho de escrita esquecido deixaria o produto "invisível" na busca — falha silenciosa pior que
  a expressão mais pesada (irrelevante para centenas de linhas).
- **Seleção única no cliente:** um componente (`ProductPicker`) substitui os 7 menus suspensos de
  produto (consumo, movimentações, material de OS e de chamado, itens de compra, filtros dos
  relatórios de movimentações e consumo), com `activeOnly` (movimentações/relatórios aceitam itens
  desativados; consumo/compra só ativos) e pré-preenchimento da unidade na compra. O `Esc` fecha a
  lista **antes** do diálogo (stopPropagation), Enter escolhe o destacado e a busca é debounced
  (250ms) com descarte de resposta obsoleta.
- **Escopo por permissão, nunca por botão escondido:** migration `0014_stock_profile_scope.sql`
  remove `stock.view`/`stock.replenish` de comprador, técnico, líder de limpeza, colaborador da
  limpeza e recepção; o menu e a rota `/estoque` somem sozinhos (guarda de permissão) e a API
  responde 403 para chamadas diretas. O técnico registra material pela OS
  (`workorders.material`, já existente) — o atalho do painel virou "Lançar material na ordem" —, o
  líder de limpeza mantém inventário e consumo, e a recepção mantém os chamados.
- **Alternativas descartadas:** esconder o item do menu sem mexer nas permissões (aparência, não
  segurança); manter `stock.view` para o comprador (não é responsável pelo módulo na definição do
  usuário; a fila de compras e o catálogo bastam); autocomplete só no cliente sobre a lista
  completa (não escala e perde o acesso desativado/ordenação).
- **Evidência:** `src/worker/search.ts`, `catalog.ts` (busca por termos + ordenação),
  `product-picker.tsx`, `0014_stock_profile_scope.sql`; +2 testes em `02-stock.spec.ts` e
  `01-auth.spec.ts` reforçado (143/143); verificação visual real (admin, comprador, técnico,
  mobile 390px) com capturas `ux-shots/produto-busca-*.png` e
  `ux-shots/perfil-tecnico-sem-estoque.png`.

## D-25 — Escopo aprovado: fechar toda a funcionalidade antes da identidade visual (18/10/2026) — VALIDADO

- **Decisão do usuário (18/10/2026):** "fechar tudo" — concluir o backlog funcional planejado
  (compras F-01..F-06; OS F-07/F-08/F-10; estrutura F-14; rápidas F-16 + F-20 fase 2) antes de
  iniciar a fase de identidade visual. Estimativa combinada: 5–7 sessões de trabalho.
- **Por quê:** a identidade visual mexe em todas as telas; fazê-la antes de fechar as telas
  pendentes obrigaria a refazer peças visuais. Fechar o funcional primeiro deixa a identidade
  como última camada, aplicada uma vez.
- **Regras mantidas:** imagens do usuário em `branding/` (o agente copia/renomeia/otimiza);
  pt-BR em toda a interface; nenhum serviço pago novo; **nada publicado** sem autorização (D-10).

## D-26 — Cotação com propostas de fornecedor, item a item (F-02) (18/10/2026) — DECIDIDO

- **Decisão do usuário (18/10/2026):** a cotação registra **propostas de fornecedores com valor
  por item** (mínimo 1 proposta), o gestor **compara e aprova**, e o pedido nasce da proposta
  aprovada. Não basta sinalizar itens para cotar e devolver com observações.
- **Consequências técnicas:** tabelas próprias de cotação/proposta e itens (fornecedor + preço
  unitário por item, moeda em centavos), telas de registro/comparação no detalhe da compra,
  transição para "cotação retornada / aguardando aprovação" e depois pedido (`/order` já existe).
- **Impacto nos complementos:** F-03 (fornecedor na trilha) e F-04 (relatório ampliado) passam a
  incluir a cotação; F-05 (linha do tempo) ganha eventos de proposta/aprovação.
- **Alternativa descartada:** apenas marcar itens para cotar e devolver com observações — não dá
  base de comparação nem histórico de preço, que é o motivo do pedido.

## D-27 — "Assinatura digital": manter a trilha de auditoria atual (F-15) (18/10/2026) — DECIDIDO

- **Decisão do usuário (18/10/2026):** manter a trilha atual — ator, data/hora, antes/depois por
  registro, linha do tempo por entidade e exportação CSV. **Sem** hash encadeado por registro.
- **Por quê:** cobre a necessidade real (quem fez o quê, quando e com qual estado) sem o custo de
  integridade criptográfica encadeada. Reavaliar apenas se alguma auditoria externa exigir.

## D-28 — Identidade visual: capas no topo dos painéis iniciais e no login (18/10/2026) — DECIDIDO

- **Decisão do usuário (18/10/2026):** usar imagens de capa **no topo dos painéis iniciais** (home
  de cada perfil) e **na tela de login** (papel de parede). Telas internas ficam limpas, sem capa.
- **Escopo da fase (D-25 + `PLANO-IDENTIDADE-VISUAL.md`):** logotipo, fundo, imagens de
  inicialização (splash), papel de parede do login, ícones, transições e animações — sempre
  preservando os 5 temas (F-18) e respeitando `prefers-reduced-motion`.
- **Pendência:** o usuário deposita as imagens em `branding/`; o plano mapeia cada slot (1–6).

## D-29 — F-20 fase 2 + F-16: painéis por perfil restantes e rótulo de local (18/10/2026) — VALIDADO

- **Painéis (F-20 fase 2):** dispatch por `roleCode` em `dashboard.tsx` — comprador (fila de
  aprovação/andamento/a receber + dois cartões de rotina: pedidos para registrar e pedidos a
  receber + alerta de produto com cadastro incompleto), estoquista (saldos, abaixo do mínimo,
  consumo e inventários + movimentações e itens críticos + ações), limpeza/liderança (consumo da
  equipe, chamados, inventários só para o líder + ações) e recepção (meus chamados, mesma base do
  solicitante). Blocos extraídos e reaproveitados (`RecentMovementsCard`, `LowStockCard`,
  `MineTicketsList`, `PurchaseListCard`) para não duplicar markup entre perfis.
- **Servidor:** `/api/dashboard/summary` ganhou `purchases.awaitingOrder` (gate
  `PURCHASES_ORDER`; aprovadas/em cotação/em compra) e `purchases.toReceive` (gate
  `PURCHASES_RECEIVE`; pedido realizado/parcialmente recebido), listas curtas (6) — o resumo não
  muda de rota nem de permissão de bloco.
- **Menu (F-20):** `BUYER_NAV`, `STOCK_NAV`, `CLEANING_NAV` e `RECEPTION_NAV` em `layout.tsx`,
  com títulos "Compras", "Estoque e suprimentos", "Limpeza" e "Recepção"; itens filtrados por
  permissão como sempre (limpeza só vê Inventário no perfil de liderança).
- **F-16:** helper único `locationLabel({ path, unitName })` em `src/shared/locations.ts` →
  `"${path} — ${unitName}"` (caminho do local não inclui a unidade; `unitName` vem do
  `mapLocation`). Aplicado em 17 seletores/filtros de 8 páginas + filtro compartilhado dos
  relatórios; `unitName` vazio/nulo mantém só o caminho.
- **Atalho de rotina:** `/compras?novo=1` abre o diálogo de solicitação e limpa o parâmetro,
  igual ao `/chamados?novo=1` — o botão de ação do painel leva direto ao formulário.
- **Evidência:** pipeline **146/146** em 15 arquivos (novo `15-locations.spec.ts` e teste de
  perfil fase 2 em `09-reports.spec.ts`), `check:api` 50×115; verificação visual dos 5 perfis
  (comprador, estoquista, limpeza, liderança e recepção, além da visão geral da gestão) com
  capturas `ux-shots/f20-2-*.png`, `ux-shots/f16-local-unidade.png` e mobile 390px.

## D-30 — Recepção também lança o consumo do posto; limpeza e recepção abrem chamados de manutenção (19/10/2026) — VALIDADO

- **Pedido do usuário (19/10/2026):** (a) "é muito importante que a líder de limpeza e a recepção
  consigam abrir chamados de manutenção"; (b) "a recepção consome itens do estoque também e a
  recepção precisa lançar os itens utilizados".
- **Chamados (a):** `role_clean_lead`, `role_clean` e `role_reception` **já possuíam**
  `tickets.create` — nenhuma mudança de código; o requisito virou teste de regressão (líder e
  equipe criam chamado pela API no cenário de painel por perfil) e verificação real
  (TCK-2026-000004 pela liderança; TCK-2026-000005 pela recepção).
- **Consumo (b):** migration `0015_reception_consumption.sql` — `role_reception` recebe
  `consumption.view` + `consumption.create` (mesmas condições da limpeza); o **controle de estoque
  segue restrito** a administração/gestão/estoquista (D-24/`0014`). A baixa de estoque no
  lançamento é opcional e não exige `stock.view` — a recepção lança o consumo com ou sem baixa.
- **Cliente:** `RECEPTION_NAV` ganhou o item "Consumo" (gate `CONSUMPTION_VIEW`);
  `MyTicketsHome` ganhou o parâmetro `showConsumption` — a recepção vê "Registrar consumo" e o
  indicador "Consumo (30 dias)" no painel; o solicitante permanece igual.
- **Evidência:** `09-reports.spec.ts` (perfil fase 2) cobre consumo da recepção (201 + resumo com
  `recordCount`/`qtyMilli`) e chamados de limpeza; verificação visual real com lançamento
  `CON-2026-000002` (Café 500g, 2 un — Recepção Térreo, "copa e balcão da recepção"; baixa do
  Almoxarifado Central: saldo 26 → 24 un, movimento `consumption` de 2 un) e capturas
  `ux-shots/d30-recepcao-*.png` (desktop + mobile 390px).

## D-31 — Compras com divisão direta/cotação, propostas por item e pedido vinculado (F-01/F-02) (19/10/2026) — VALIDADO

- **Contexto:** F-01/F-02 do `PLANO-COMPLEMENTOS.md`, com a decisão D-26 (cotação = propostas de
  fornecedor com valor por item), implementados sobre o fluxo existente
  (`draft → pending_approval → approved → ordered → …`).
- **Divisão item a item (F-01):** a análise do gestor marca cada item como `direct` (compra direta)
  ou `quote` (cotação) — coluna `purchase_request_items.purchase_mode` (migration
  `0016_purchase_quotes.sql`); aprovada com qualquer item em cotação, a solicitação segue para
  **`quoting`** ("Em cotação") em vez de `approved`; o detalhe mostra o selo "Compra direta" /
  "Cotação" por item; a decisão "Em cotação" sem payload também marca os itens como cotação.
- **Ciclo da cotação (F-02):** novas tabelas `purchase_quotes` (código COT-AAAA-NNNNNN; status
  registered/approved/rejected) e `purchase_quote_items` (valor por item; única por proposta+item);
  o comprador registra propostas (`POST /:id/quotes`; repetir o mesmo fornecedor **atualiza** a
  proposta em vez de duplicar) e devolve (`/quotes/return` → `quote_returned`); o gestor aprova
  (`/quotes/:quoteId/approve` → `quote_approved`; as demais propostas viram "Não escolhida") ou
  recusa (`/quotes/:quoteId/reject` → volta para `quoting`); proposta nova depois da devolução
  volta a solicitação para `quoting`.
- **Pedido (`/order`):** aceito em `approved`/`purchasing`/`quote_approved`; com proposta aprovada
  o pedido **exige o fornecedor da proposta** e **herda o preço cotado** por item quando o valor
  não é informado; ordenar durante `quoting`/`quote_returned` é bloqueado (409).
- **Notificações:** `purchase_quote_returned` (para quem aprova), `purchase_quote_approved`
  (solicitante + compradores) e `purchase_quote_rejected` (compradores).
- **Migration:** `0016` reconstrói `purchase_requests` (o CHECK do status é imutável no SQLite) com
  backup das três filhas e derrubada filha→mãe (cascade) — dados preservados, FK íntegras
  (`PRAGMA foreign_key_check` vazio); padrão reutilizável em `FACIL-DR11`.
- **Evidência:** `07-purchases.spec.ts` +2 cenários (fluxo completo com 2 propostas, fornecedor
  vinculado e herança de preço; recusa da proposta e fluxo 100% direto) — pipeline **148/148**
  (15 arquivos), `check:api` 50×119, typecheck/lint/build; verificação visual real (SC-2026-000004:
  análise com mix direto/cotação → propostas `COT-2026-000001`/`0002` → devolução → aprovação da
  Construforte → pedido com preço herdado R$ 11,80) e capturas `ux-shots/f02-*.png`.

## D-32 — Compras restantes: linha do tempo, uso direto no recebimento e relatório ampliado (F-03..F-06) (19/10/2026) — VALIDADO

- **Contexto:** últimos itens do Grupo 1 do `PLANO-COMPLEMENTOS.md` (F-03 a F-06), implementados
  sobre o ciclo F-01/F-02 (D-31). Fecham o módulo de compras sem tabela nova e sem serviço pago.
- **F-05 — Linha do tempo da solicitação:** derivada do `audit_log` (sem tabela nova): o detalhe
  (`GET /api/purchases/:id`) devolve `timeline` com os eventos `purchase_request.*`,
  `purchase_quote.*` e `purchase_receipt.confirm` da solicitação, das suas propostas e dos seus
  recebimentos (LIMIT 200, ordem cronológica); o `after_json` é decodificado para mostrar código
  (COT-/REC-), fornecedor, referência do pedido e nota. Rótulos em `PURCHASE_EVENT_LABEL`
  (`src/shared/types.ts`).
- **F-06 — Uso direto no recebimento (formato decidido):** checkbox "Uso direto" **por item** +
  **uma justificativa** para o lote (mínimo 5 caracteres, validado no servidor — 400 sem ela). O
  material **entra e sai no mesmo lote**: movimento de entrada (`purchase_receipt`) seguido de
  saída (`consumption`, `from = local do recebimento`) no livro-razão, com a justificativa na razão
  ("Uso direto no recebimento REC-…: …") e `requestKey` próprio (`…#u{índice}`) — reenvio continua
  idempotente. **Não cria registro de consumo** (`consumption_records`): a baixa vive no livro de
  movimentos (o relatório de Movimentações a mostra; o de Consumo lista os registros formais). O
  recebimento exibe o selo "Uso direto" e a contagem (`directUseCount`) no detalhe.
- **F-03 — Fornecedor do pedido visível:** o relatório de compras ganhou `ordersBySupplier`
  (pedidos do período por fornecedor: itens, quantidade e valor comprometido) e a exportação CSV
  ganhou as colunas Modo, Cotação aprovada, Referência do pedido, Valor total e Último recebimento.
- **F-04 — Relatório de compras ampliado:** `quotes` (total + por situação), `ordersBySupplier` e
  `requests` (ciclo por solicitação: situação, solicitante, itens, itens cotados, propostas,
  fornecedores, valor pedido, previsto/recebido, recebimentos; até 100; filtro `status` validado)
  na API e na tela ("Cotações no período", "Pedidos por fornecedor" e "Ciclo das solicitações" com
  seletor de situação).
- **P-19 (defeito encontrado e corrigido junto):** filtros de período que enviavam só a data
  (`YYYY-MM-DD`) comparavam como texto com os instantes ISO gravados — o filtro padrão "até hoje"
  **escondia todo o próprio dia**. Corrigido nas duas pontas: `normalizeRangeBound` no worker
  (`src/worker/util.ts`, data do calendário vale o dia inteiro no fuso da aplicação, usado por
  relatórios/consumo/movimentações) e `toIsoDayBound`/`dayRangeParams` no cliente
  (`src/client/lib/format.ts`, converte no fuso configurado antes de enviar).
- **Evidência:** `07-purchases.spec.ts` +2 cenários (linha do tempo do ciclo completo com propostas
  e recusa; uso direto com justificativa, entrada+saída, `directUseCount`, recusa sem motivo e
  reenvio idempotente) e `09-reports.spec.ts` +2 (cotações/pedidos por fornecedor/ciclo, filtro de
  situação, exportação com as colunas novas e recusa do filtro inválido; data do calendário
  incluindo o próprio dia) — pipeline **151/151** (15 arquivos), `check:api` 50×119,
  typecheck/lint/build; verificação real no navegador: linha do tempo da `SC-2026-000004`
  (criação → aprovação → 2 propostas → devolução → escolha → pedido → recebimento), recebimento
  `REC-2026-000004` com o café em uso direto (entrada + saída no mesmo lote, validação de
  justificativa visível na UI) e relatório mostrando o dia de hoje (2 solicitações, 2
  recebimentos, R$ 84.237,20) com filtro de situação; capturas `ux-shots/f05-1-timeline.png`,
  `ux-shots/f06-1-recebimento-uso-direto.png` e `ux-shots/f03-f04-relatorios-compras.png`.

## D-33 — Evidência por câmera na execução (F-07) e documento em chamado/OS restrito à gestão (F-08) (19/10/2026) — VALIDADO

- **Contexto:** itens F-07/F-08 do `PLANO-COMPLEMENTOS.md` (grupo Chamados/OS): "foto somente por
  câmera na execução" (o técnico registra a evidência na hora, sem escolher arquivo do aparelho) e
  "anexos auxiliares (PDF/planilha) somente para superiores".
- **F-07 — captura por câmera no checklist da OS:** novo componente `CameraCaptureDialog`
  (`src/client/lib/camera.tsx`): abre `navigator.mediaDevices.getUserMedia` (câmera traseira
  preferida), mostra o vídeo ao vivo, converte o quadro em JPEG pelo canvas e entrega o arquivo ao
  fluxo existente de anexos por etapa (`work_order_checklist_item`). O seletor de arquivo foi
  **removido** desse fluxo; sem suporte/permissão negada/ausente há orientação clara e nenhum
  caminho alternativo na interface (o navegador não garante criptograficamente a origem — a UI
  bloqueia o fluxo alternativo, como registra o plano). **Metadados:** horário da captura no nome do
  arquivo (`foto-<ISO>.jpg`) e, no registro do anexo, autor/hora + etapa de origem.
- **F-08 — documento restrito por permissão própria:** nova permissão `attachments.documents`
  ("Anexar documentos (PDF, planilha ou texto) a chamados e ordens de serviço", migration `0017`,
  concedida a `role_admin` e `role_manager`). O servidor (`POST /api/attachments`) recusa (403)
  **documento** (mime que não é `image/`) em `ticket`, `work_order` e `work_order_checklist_item`
  para quem não tem a permissão; **imagem continua livre** para quem enxerga a entidade — é a
  evidência de campo (câmera). No cliente, o card de anexos do chamado vira "Anexar foto"
  (aceita só imagem, com a dica de que documentos são anexados pela gestão) para quem não tem a
  permissão, e segue "Anexar arquivo" para a gestão. O catálogo ficou com **48 permissões**.
- **Evidência:** `05-tickets.spec.ts` +1 cenário (PDF do técnico → 403 com a mensagem; foto do
  técnico → 201; PDF da gestão → 201; contagem de anexos) e `01-auth.spec.ts` atualizado (48);
  pipeline **152/152** (15 arquivos), `check:api` 50×119, typecheck/lint/build; verificação real no
  navegador — como Diego Rocha (técnico), o checklist capturou a foto pela câmera simulada
  (`canvas.captureStream`) e o arquivo gravado foi conferido byte a byte (JPEG 640×480 com os
  pixels do quadro); o card de anexos mostrou "Anexar foto" (técnico) e "Anexar arquivo" (admin);
  capturas `ux-shots/f07-1-camera-dialog.png`, `f07-2-foto-capturada.png`,
  `f08-1-tecnico-anexo-foto.png` e `f08-2-admin-anexo-arquivo.png`.

## D-34 — OS filha: vínculo pai/filho definido na criação, árvore de gestão só para gestores (F-10) (19/10/2026) — VALIDADO

- **Contexto:** item F-10 do `PLANO-COMPLEMENTOS.md`: "abrir OS vinculada à OS pai
  (`parent_work_order_id`), árvore pai/filha na tela da OS; informações de gestão visíveis só a
  gestores".
- **Banco:** migration `0018_work_order_parent.sql` — `parent_work_order_id TEXT REFERENCES
  work_orders(id)` (auto-referência, nullable; SQLite/D1 aceita `ALTER TABLE ADD COLUMN` com
  `REFERENCES` sem default) + índice. O vínculo é **definido na criação e não muda depois** — como o
  id da OS filha é novo, não existe ciclo possível (não foi preciso checar ancestralidade).
- **Regra de criação** (`POST /api/workorders` com `parentWorkOrderId`): OS pai precisa existir
  (404) e não estar cancelada (409); concluída continua aceitando filha (trabalho de
  acompanhamento). O evento de criação registra `Ordem de serviço criada como filha de <código>.` e
  a auditoria guarda `parentWorkOrderId` no `after_json`.
- **Visibilidade (a "informação de gestão"):** o detalhe (`GET /api/workorders/:id`) devolve os
  resumos `parent`/`children` **apenas para `facilities_manager`/`admin`** — mesmo critério de
  `isManagerView` já usado no painel (`src/worker/routes/dashboard.ts`); os demais perfis recebem
  `parent: null`/`children: []` (o servidor nem consulta). No cliente, o card "OS relacionadas"
  (link para a OS pai, lista de filhas com situação/responsável e o botão **Abrir OS filha**) só
  aparece para a mesma visão de gestão. O técnico continua vendo a OS normalmente e a linha do tempo
  registra a origem, mas a árvore não aparece.
- **UI:** "Abrir OS filha" abre o próprio diálogo de OS já com o vínculo (título "Nova OS filha",
  aviso "Será criada como OS filha de …", local herdado da OS pai) e, ao criar, navega para a filha;
  o pai passa a listar a filha na mesma tela.
- **Evidência:** `06-workorders.spec.ts` +1 cenário (criação da filha, árvore simétrica, evento e
  auditoria com o vínculo, técnico sem árvore, pai inexistente → 404, pai cancelada → 409);
  pipeline **153/153** (15 arquivos), `check:api` 50×119, typecheck/lint/build; verificação real no
  navegador — OS-2026-000008 criada a partir da OS-2026-000007 pela tela (local herdado "Banheiro
  Térreo", evento de origem, pai listando a filha), técnico sem o card; capturas
  `ux-shots/f10-1-dialogo-os-filha.png`, `f10-2-os-filha-com-pai.png`,
  `f10-3-os-pai-com-filha.png` e `f10-4-tecnico-sem-arvore.png`.

## D-35 — Estrutura: árvore visual dos locais (padrão) e diálogo enxuto (F-14) (19/10/2026) — VALIDADO

- **Contexto:** item F-14 do `PLANO-COMPLEMENTOS.md`: "revisar usabilidade da gestão de estrutura
  (usuário achou confuso). Estudar simplificação (árvore visual, menos campos por tela) sem remover
  funções."
- **Árvore visual:** a aba **Locais** ganhou o seletor **Árvore | Tabela** (padrão: árvore). A árvore
  é montada no cliente a partir da lista da unidade (`parentId` + `path`), com recuo por nível,
  chevron de expandir/recolher, tipo/código (e unidade quando "todas as unidades"), contagem de
  sublocais, selo "Inativo" e as mesmas ações da tabela (**Editar**, **+ Sublocal**, **Desativar**).
  Locais cujo pai não está na lista filtrada viram raiz (nunca somem).
- **"+ Sublocal" no nó:** abre o diálogo de local já com **pai e unidade pré-selecionados** — antes
  o usuário escolhia o superior numa lista plana de caminhos.
- **Diálogo enxuto:** **Código** e **Observações** foram para dentro de um bloco recolhível
  **"Mais opções"** (aberto por padrão só na edição quando já há valor); a tela principal mostra
  Unidade, Tipo, Local superior e Nome.
- **Filtro removido com justificativa:** o seletor "Todos os pais" era auto-referente (suas opções
  vinham da própria lista já filtrada, que com `parentId` só devolve filhos diretos) e perdeu a
  função para a navegação visual; nenhuma função foi removida (filtro por unidade, tabela completa,
  edição, desativação e criação seguem).
- **Evidência:** verificação real no navegador — **Palco** criado como filho de **Auditório** e
  **Camarim** como filho de **Palco** pela própria tela (dois níveis, diálogo com o superior
  pré-selecionado); expandir/recolher esconde os descendentes; "Mais opções" abre Código/Observações;
  a Tabela continua igual. Sem mudança de API/banco (nenhum teste novo; pipeline segue **153/153**,
  `check:api` 50×119, typecheck/lint/build). Capturas `ux-shots/f14-1-arvore-nivel.png`,
  `f14-2-arvore-2-niveis.png` e `f14-3-dialogo-mais-opcoes.png`.
- **Pendente:** aceite do usuário da nova UX (o item pedia "estudar simplificação").

## D-36 — Identidade visual aplicada: logo, login, favicon, splash e capas no topo dos painéis (19/10/2026) — VALIDADO

- **Contexto:** D-25/D-28 — o funcional foi fechado (F-01..F-20) e o usuário depositou a marca em
  `branding/` (8 arquivos). Escopo combinado: **capas só no topo dos painéis iniciais (home de cada
  perfil) e no login**; telas internas limpas; nada publicado sem autorização.
- **O que chegou (e o que cada arquivo é de verdade):** `logo.png` e `logo-escuro.png` são **JPEG**
  (2752×1536, sem alpha) — o claro tem fundo branco, o escuro fundo cinza (#2c2c2c); `marca.png` é um
  JPEG quadrado (2048²) com o símbolo sobre cinza (#252525); `splash.png` é vertical (1536×2752);
  `capa.jpg` e `login-fundo.jpg` são 2752×1536; `logo.svg` é um SVG que **embute um raster 194×94
  RGBA** (logo escuro com transparência); `image.webp` é 485×463 (composto quadrado com foto + marca).
- **Processamento (ffmpeg — não há ImageMagick/Python na máquina):** chave de cor
  (`colorkey=0x2c2c2c:0.18:0.12`) para tirar o fundo do logo escuro; fotos convertidas em **WebP**
  (1920 px, q80), total ~310 KB; a **capa foi pré-cortada** em faixa (2752×520 a partir de y=410)
  **com a logo centralizada** — sem isso o `object-fit: cover` corta a logo em telas largas (o centro
  da foto passa a ser o corte útil); favicon/Apple touch saem da marca em 64/180 px **com fundo** (a
  versão transparente some em aba clara).
- **Assets finais em `src/client/public/branding/`:** `logo.webp` (1200×580, alpha) = **marca
  padrão** (círculo preto, "Corp" branco, ponto laranja + "Services"); `logo-dark.webp` = **variante
  invertida** (círculo branco, "Corp" preto) prevista para fundo escuro; `favicon.png`,
  `apple-touch-icon.png`, `login-bg.webp`, `cover.webp`, `cover-mobile.webp`, `splash.webp`. Os
  originais continuam intactos em `branding/` (fonte, nunca editados). **A extração do logo foi
  refeita no D-37** (a chave de cor deste item não serve para texto branco sobre shape escuro).
- **Integrações:** `index.html` (favicon, Apple touch e **tela de abertura** antes do primeiro JS);
  **login** com o papel de parede (`login-bg.webp`) + véu escuro + cartão branco com o logo;
  **menu lateral** com o logo no lugar do "F"; tela de carregamento das rotas com o logo; **capa no
  topo de todas as homes por perfil** (`cover.webp` no desktop, `cover-mobile.webp` no mobile via
  `<picture>`).
- **Regra de variante:** o logo acompanha o **tema efetivo** (`resolveTheme(user.theme, app.theme)`)
  — no Noturno (superfícies escuras) entra o logo de texto claro. A decisão mora num hook único
  (`useDarkSurface`), usado no menu, no login e no carregamento.
- **Evidência:** verificação real no navegador (login com papel de parede, home no desktop com a
  capa, home em 390 px com a capa mobile, tema Noturno com o logo claro); pipeline verde **153/153**
  (15 arquivos), `check:api` 50×119, typecheck/lint/build; capturas `ux-shots/vi-1-login.png`,
  `vi-2-home-cover.png` e `vi-3-home-mobile.png`.
- **Restante da fase:** ícones internos e motion (transições de página, abertura de diálogos,
  microinterações) ainda não tratados; aceite do usuário sobre o resultado visual.
- **Correção posterior:** o logo em si foi reconstruído no **D-37** (o material do D-36 sumia no
  tema Noturno e perdera o ponto laranja); as capturas acima foram refeitas com a marca final.

## D-37 — Logo reconstruída do original de alta resolução (fundo transparente real + variante invertida para o tema escuro) (19/10/2026) — VALIDADO

- **Problema encontrado na verificação:** o logo do tema Noturno **desaparecia**. A variante escura do
  D-36 vinha de `logo-escuro.png` (círculo **preto** sobre fundo cinza-escuro) → sobre a superfície
  escura do menu o círculo virava um borrão ilegível. Além disso, o logo claro era o `logo.svg` do
  usuário (raster 194×94, **sem o ponto laranja**), ou seja, a marca do menu e a do favicon
  (que tem o ponto) eram **diferentes**.
- **Decisão:** reconstruir **as duas variantes a partir do original de maior resolução**
  (`branding/logo.png`, 2752×1536, fundo branco), em vez de remendar arquivo por arquivo.
- **Como foi feito (sem ImageMagick/Python na máquina):** a geometria do círculo foi medida no
  original (topo y=108, base y=1392, centro x=706 → raio 642) e o processamento rodou **em canvas no
  navegador** (Playwright), pixel a pixel:
  - dentro do círculo → pixel intacto (círculo preto + "Corp" em branco + **ponto laranja**);
  - fora do círculo → branco vira **transparente**, cinza-escuro ("Services") é preservado, laranja
    é preservado; a borda recebeu alfa suave (rampa 150→200) para não ser serrilhado;
  - variante escura = **inversão** do RGB fora do laranja (círculo branco, "Corp" preto, "Services"
    cinza-claro, **ponto laranja intacto**).
  Saída: 1200×580 → `logo.webp` e `logo-dark.webp` (28 KB cada, `libwebp` q92, alfa preservado).
- **Código:** `src/client/lib/brand.tsx` passou a usar `/branding/logo.webp` (claro) e
  `/branding/logo-dark.webp` (escuro); o `logo.svg` saiu de `src/client/public/branding/` (o
  original do usuário continua em `branding/`). O hook `useDarkSurface` (mesmo tema efetivo de
  D-36) decide a variante no menu, no login e na tela de carregamento.
- **Evidência:** verificação real no navegador — login com a marca completa (círculo + "Corp" +
  ponto laranja + "Services"), home com a capa, home em 390 px, e **tema Noturno com o logo
  invertido legível** (antes invisível). Pipeline verde **153/153** (15 arquivos), `check:api`
  50×119, typecheck/lint/build. Capturas `ux-shots/vi-1-login.png`, `vi-2-home-cover.png`,
  `vi-3-home-mobile.png`, `vi-4-sidebar-escuro.png` e `vi-5-logo-escuro-detalhe.png`.
- **Lição (reutilizável):** marca com fundo chapado e **texto branco sobre shape escuro** não pode
  ser extraída por chave de cor (a chave leva junto as letras). A extração correta é
  **geométrica** (máscara do shape) ou vetorial — nunca `colorkey` no miolo.

## D-38 — Logo sem a bolinha laranja: o mestre vetorial não tem o ponto (19/10/2026) — VALIDADO

- **Problema apontado pelo usuário:** "você adicionou uma bolinha laranja que não existe na logo
  original". Conferido **pixel a pixel**: o mestre `branding/logo.svg` (que embute um raster 194×94
  RGBA) **não tem nenhum pixel laranja** — é o círculo preto + "Corp" branco + "Services" cinza.
  O ponto laranja existia só nos **exports/mockups** (`logo.png`, `logo-escuro.png`, `marca.png`,
  todos JPEG) e na arte da capa (`capa.jpg`) — e foi ele que entrou no logo do sistema.
- **Correção (processamento em canvas, no navegador):** logo reconstruído a partir de
  `branding/logo.png` (2752×1536) com a **geometria do círculo medida** (centro 706,750; raio 642):
  o disco do ponto (bbox x 1008..1335, y 1066..1392) foi **reconstruído** — dentro do círculo →
  preto, fora → transparente — o que apaga também o **anel fantasma** deixado pelo ringing do JPEG
  (pintar só os pixels laranja não bastava). Variante escura = **inversão do RGB** (círculo branco,
  "Corp" preto). Favicon e Apple touch refeitos a partir da variante invertida sobre `#252525`
  (o favicon transparente sumia em aba clara).
- **Capa:** o disco do ponto foi preenchido com amostragem do fundo local (fora do círculo) e preto
  (dentro do círculo); o resultado some no tamanho de exibição. **Tela de abertura:** deixou de usar
  a arte vertical do usuário (que tinha a bolinha embutida) e passou a ser **HTML** — logo + spinner +
  "Carregando...", com `prefers-reduced-motion` respeitado.
- **Princípio:** antes de extrair uma marca, **comparar com o mestre vetorial** (o SVG). O original
  do usuário nunca é editado; todo processamento vai para `src/client/public/branding/`.
  Assets finais: `logo.webp`, `logo-dark.webp`, `favicon.png`, `apple-touch-icon.png`,
  `login-bg.webp`, `cover.webp`, `cover-mobile.webp` (7 arquivos, ~300 KB).
- **Evidência:** verificação real no navegador (login, home desktop, home no tema Noturno) —
  nenhuma bolinha laranja em menu, login, capa ou favicon; capturas `ux-shots/vi-1-login.png`,
  `vi-3-home-mobile.png`, `vi-6-home-desktop.png` e `vi-7-home-noturno.png` (as capturas antigas
  que mostravam o ponto foram descartadas).

## D-39 — Publicação 0.1.0: GitHub privado, Cloudflare Workers/D1 e assinatura sem dados pessoais (20/10/2026) — VALIDADO

- **Identidade e privacidade:** o autor é **Allan Luiz Silveira Lima**; **CPF e e-mail não são
  gravados no projeto nem exibidos no sistema** (LGPD). A prova de autoria é a chave **Ed25519**
  (fingerprint `65:BE:89:…:98:50`), o manifesto SHA-256 de 152 arquivos e a data/hora de cada
  release. O nome aparece no `/build-info.json`, nos cabeçalhos `X-Facil-*`, no rodapé do login e
  em `<meta name="author">`; o Git registra o nome completo como autor.
- **Repositório:** privado `Allanlugui/facil`, branch `main`, commit `4c878a8`; `.gitattributes`
  força **LF** para o SHA-256 do manifesto bater em qualquer SO (Windows incluído).
- **Infra:** Worker `facil` + D1 `facil-db` (`10365b4d-7ed0-4e8e-8aba-65ebf354cb25`, ENAM) com as
  migrations 0001–0018 e **0 usuários**. URL `https://facil.cf-pilot-disposable.workers.dev`;
  sem domínio próprio → sem Cloudflare Access (o login do app protege o acesso).
- **R2:** o bucket não existe (erro 10042 — R2 exige ativação no painel). Para não bloquear o
  deploy, o binding ficou **comentado** em `wrangler.jsonc`, `attachmentsBucket()` responde
  **503 `R2_UNAVAILABLE`** e os testes usam `r2Buckets: ["ATTACHMENTS"]` no Miniflare. Ativar:
  painel → R2 → criar `facil-attachments` → descomentar → `npm run types` → `npm run deploy`.
- **Release:** `npm run release` (sign + typecheck + lint + check:api + 153 testes + build) verde;
  `npm run verify` confere 152 arquivos. `wrangler deploy` publica Worker + assets; `/api/health`
  expõe o bloco `release` (versão, autor, empresa, data, tree hash, fingerprint).
- **Setup pendente de propósito:** `POST /api/auth/setup` não foi executado para não criar login com
  e-mail pessoal sem consentimento; a tela `/setup` está disponível uma única vez (`needsSetup: true`).
- **Evidência:** `/api/health` 200 + cabeçalhos, `/build-info.json`, `/` 200 com `<meta author>`,
  `/setup` renderizado (captura `ux-shots/deploy-login.png`), D1 remoto `users=0`,
  `d1_migrations=18`.

## D-40 — Fase visual concluída: ícones consistentes e movimento curto (20/10/2026) — VALIDADO

- **Ícones:** o conjunto interno já era único (`ui.tsx`, traço 1.6, viewBox 24, 20 px, classe
  `theme-icon` que respeita o tema). Faltavam três pontos: `←` e `✕` literais (suporte e anexos) e
  `▸/▾` na árvore de estrutura. Entraram `ArrowLeftIcon`, `CloseIcon` e `ChevronIcon` (com
  `rotate-90` animado); não sobrou glifo de ícone nas telas.
- **Movimento:** tokens em `styles.css` (`--motion-fast 120ms`, `--motion-base 180ms`,
  `--motion-slow 260ms`, `cubic-bezier(0.22, 1, 0.36, 1)`), keyframes de fade, diálogo, gaveta,
  popover e toast. Diálogo entra com elevação + escala (260 ms) e véu em fade (180 ms); gaveta
  desliza (260 ms); menus de usuário/notificações em pop (120 ms); toast entra/sai (180/120 ms) com
  remoção após a saída; botões, abas e linhas com `transition-colors` 150 ms.
  `prefers-reduced-motion` zera animações e transições.
- **Validação real (Playwright, 1440×900 e 390×844):** `getComputedStyle` confirmou
  `facil-pop-in` 0,12 s, `facil-dialog-in` 0,26 s + `facil-fade-in` 0,18 s, `facil-drawer-in`
  0,26 s, `facil-toast-in` 0,18 s e remoção após 4,5 s; com `reducedMotion: reduce` a duração cai
  para 0,00001 s. Capturas `ux-shots/motion-1-menu.png` … `motion-4-toast.png`.
- **Bug encontrado no caminho:** o hash demo do `seeds/demo.sql` tinha o último caractere em
  minúscula (`…X0a=`), então a senha documentada `Demo@Facil2026` **não funcionava em banco novo**;
  corrigido para `…X0A=` (6 usuários) e revalidado por login real (200).
- **Sem mudança de API/banco** (exceto o seed). `typecheck`, `lint`, 153 testes e build verdes;
  release assinado e publicado — tree `6dae4bc38fcf3eb5629dd749651af0b577240b5dbaaf7a02dfd36702dbdb2713`,
  152 arquivos, 19/10/2026 23:28:49 −03:00. O par `AGENTS.md`/`structure.tsx` foi normalizado para
  LF antes da assinatura (CRLF quebrava o verify em clone novo) e um `.ics` que caiu em `branding/`
  foi movido para fora do repo.

## D-41 — Chat do suporte: mensagem otimista e painel de conversa (20/10/2026) — VALIDADO

- **Problema:** os dois fluxos (acompanhamento público por token e atendimento interno) só
  mostravam a mensagem depois de `POST /messages` + `GET` completo (`state.reload()`), com o
  composer travado durante o envio. Em conexão lenta parecia que a mensagem "sumia".
- **Solução (otimista):** `useOptimisticChat` (novo `src/client/lib/chat.tsx`) insere a mensagem
  localmente com id temporário e `sending: true` **antes** do POST. A resposta `{ id }` troca o id
  temporário pelo definitivo; quando a leitura seguinte contém esse id, a cópia local é descartada
  (dedupe por id, sem bolha duplicada). Em erro, a bolha provisória sai e o texto/anexos continuam
  no composer para nova tentativa.
- **Painel (`ChatThread`):** área rolável própria (`clamp(320px,52vh,480px)`), mensagens ancoradas
  no fim, separadores de dia (Hoje/Ontem/data), avatar com iniciais, agrupamento de mensagens do
  mesmo autor em até 5 min, horário `HH:mm`, estado "enviando" com spinner, anexos como miniatura
  (imagem) ou cartão com extensão/tamanho. Rolagem automática só quando o leitor está no fim (ou
  ao enviar); `prefers-reduced-motion` usa salto instantâneo.
- **Composer:** anexo com contador de limites, `Enter` envia e `Shift+Enter` quebra linha no desktop
  (no toque, `Enter` quebra linha), contador de caracteres a partir de 1800 e erro mantendo o texto.
- **Tempo real possível sem WebSocket:** acompanhamento público e atendimento interno releem a
  conversa a cada 20 s; o otimista cobre o intervalo do envio. `useAsync.reload()` continua `void`.
- **Validação real (Playwright):** com `fetch` desacelerado em 1,5 s, a bolha apareceu com
  "enviando" e o textarea ainda preenchido; depois do POST o texto limpou, o estado virou horário e
  **não houve duplicata** (2 mensagens → 3). Testado nos dois fluxos (público e staff) e em
  390×844. Capturas `ux-shots/chat-1-enviando.png` … `chat-7-mobile.png`.
- **Release:** 153 arquivos (entrou `chat.tsx`), tree
  `074474e0ef5e499bdc83b85fda4d197eb960ccca26ad4581e5e28442ea4f5b5c`, assinado
  2026-10-19T23:59:22−03:00, Worker version `e490f47e-ba20-4ff6-bcad-da2f9def888e`;
  typecheck, lint, 153 testes e build verdes. Sem mudança de API/banco.
- **Correção após o primeiro aceite (20/10/2026):** na grade do atendimento o card do chat esticava
  até a altura da coluna lateral (e-mails), deixando uma área branca grande abaixo do composer.
  `self-start` no `section` resolve (o card passa a ter a altura do conteúdo); medido no navegador:
  `blankBelowComposer = 1 px`. Re-assinado: tree
  `343524605e9828df48466a59cf1a808122ed1b442ac1e5b14d4c441747794b4e`, 00:09:48 −03:00, Worker
  version `e94bbf0b-b4d2-4c76-b015-15a2b29cd685`; captura `ux-shots/chat-8-sem-espaco-vazio.png`.
- **Segunda correção (20/10/2026):** a lista “E-mails do pedido” crescia sem limite na coluna
  lateral (um e-mail por destinatário/mensagem). Ganhou teto de `16rem` com rolagem própria,
  contador no cabeçalho e ordem do mais recente primeiro; medido: 11 itens, lista 256 px visível /
  718 px de conteúdo. Novo tree
  `e9f9c44c14e1b3d709605bb126511ee03ae3626694446c3195a05ae5f55131aa`, 00:15:08 −03:00, Worker
  version `76aa6993-47a7-40a4-ab7e-12c5037b1715`; captura `ux-shots/chat-9-emails-limitados.png`.

## D-42 — Auditoria de autorização e segurança (20/10/2026) — CONCLUÍDA

- **Escopo:** revisão rota a rota do Worker, matriz de permissões, escopo por local, anexos,
  configurações secretas, uploads, limites de entrada e cabeçalhos; consulta somente leitura ao D1
  de produção.
- **Resultado:** **12 achados corrigidos** — auto-remoção de escopo, edição de admin/autoridade
  superior, relatórios, OS (escopo/responsável/`done`/cancelamento), PATCH e ações de chamado,
  compras, inventário, anexos por entidade, estoque por local, consumo/movimentação/local. Nenhum
  crítico/alto aberto.
- **Endurecimento:** SVG/HTML bloqueados, disposição segura, 1 MB de JSON, limites multipart,
  segredos mascarados/redigidos com limpeza explícita, CSP/HSTS/COOP/frame-options/`no-store`,
  Origin guard, limite de senha e throttle de 10 pedidos públicos/hora/IP.
- **Evidência:** `tests/16-security.spec.ts`, `tests/17-authorization.spec.ts`, pipeline
  **162/162 em 17 arquivos**, `npm audit` 0, `docs/SEGURANCA-AUDITORIA-2026-10-20.md`.
- **Dados históricos:** 0 `settings.update`, 0 anexos e chaves `mail.*` vazias no D1 de produção;
  sem segredo histórico em auditoria e sem SVG armazenado.

## D-43 — Versionamento contínuo e fechamento da etapa 1 (20/10/2026) — ATIVO

- **Política:** SemVer adaptado; patch para correção/segurança/interface/documentação assinada,
  minor para funcionalidade ou mudança relevante, major no 1.0. Toda alteração em arquivo assinado
  sobe a versão; release publicada não é reescrita. Detalhes em `docs/VERSIONAMENTO.md`.
- **Fluxo:** editar → atualizar `CHANGELOG.md` → `npm version patch` → `npm run deploy` (assina,
  valida, compila, publica) → verificar `/api/health` e cabeçalhos → `npm run verify` → commit, tag
  e push.
- **Fechamento:** release **0.1.2** (160 arquivos, tree
  `7e4433f6448566ae5bf6f0df97d03ec0d0fe14fbbc839e9f332745609d1ae13c`, 01:31:40 −03:00, Worker
  `14b4a87b-ec15-4b70-8175-f55ef6943a6f`). A 0.1.1 foi release intermediária, substituída pela
  0.1.2 e não tagueada; tags `v0.1.0` e `v0.1.2`.
- **Marca:** login e metadados de assinatura passaram a exibir **CorpServices Group** (sem espaço),
  alinhados ao nome configurado pelo titular.

## D-44 — Fluxo corporativo de compras v2 convive com o fluxo legado (20/10/2026) — VALIDADO

- **Decisão:** a versão 2 é usada por novas solicitações; solicitações antigas permanecem em
  `workflow_version = 1` e continuam funcionando no fluxo anterior. Não houve migração destrutiva.
- **Etapas v2:** solicitante → gestor do setor → direção (necessidade/orçamento) → compras →
  comprador cota → superior adjudica item a item → comprador emite pedido por fornecedor →
  recebimento vinculado ao pedido.
- **Caminho alternativo:** gestor pode enviar direto a compras; a triagem pode devolver à direção
  (cotação) ou autorizar compra direta sem cotação. O destino padrão é **cotação**; compra direta é
  escolha explícita.
- **Evidência:** `tests/18-purchase-workflow.spec.ts`, migration `0019_purchase_workflow.sql`,
  `docs/COMPRAS.md`, `npm run check` 168/168.

## D-45 — Permissões separadas e novos papéis de compras (20/10/2026) — VALIDADO

- **Permissões:** `purchases.view_all` (visão global), `purchases.authorize` (direção),
  `purchases.award` (adjudicação), `purchases.direct` (compra direta); `purchases.order` e
  `purchases.receive` deixaram de ser exclusivas do gestor.
- **Papéis:** `operations_director` e `purchasing_manager`; matriz de 48 → 52 permissões.
- **Regra:** o solicitante não decide a própria compra; a direção não pode ser a mesma pessoa que
  aprovou como gestor (salvo administrador com `settings.manage`).
- **Efeito:** a UI consulta `/api/auth/me` no foco e a cada minuto; o servidor reavalia a permissão
  em cada requisição.

## D-46 — Centro de custo, orçamento e adjudicação item a item (20/10/2026) — VALIDADO

- **Dados:** `purchase_requests` ganhou centro de custo, conta contábil, observações e situação
  orçamentária/financeira; `purchase_request_items` ganhou modo de compra, quantidade aprovada,
  pedida e recebida.
- **Adjudicação:** `purchase_awards` liga item → proposta → fornecedor, com quantidade e preço;
  uma solicitação pode gerar vários `purchase_orders` (um por fornecedor).
- **Pedido:** usa o preço da proposta adjudicada e recusa preço divergente; grava centro de custo e
  conta contábil da solicitação no próprio pedido.
- **Recebimento:** `purchase_receipts` e `purchase_receipt_items` vinculam pedido e item, atualizam
  quantidades e geram movimentação de estoque sem entrada dupla.

## D-47 — Integrações por outbox transacional e intake idempotente (20/10/2026) — VALIDADO

- **Outbox:** `integration_outbox` é gravado no mesmo `batch` D1 da operação, com
  `idempotency_key` única; eventos `purchase_request.created`, `.submitted`, `.ordered` e
  `purchase_order.created`/`goods_receipt.posted` ficam pendentes para um integrador.
- **Inspeção:** `/api/integrations/outbox` e `ack` permitem listar e confirmar eventos; não há
  chamada síncrona a NetSuite/ServiceNow no caminho crítico.
- **Intake:** `POST /api/intake/tickets` exige `TICKET_INTAKE_KEY`, usa `externalRef` idempotente por
  fonte, limita 30 chamadas/10 min por IP e cria/usa o usuário técnico `user_intake`.
- **Segurança:** a chave não fica no repositório; sem segredo configurado, o endpoint responde
  `503 INTAKE_DISABLED`.

## D-48 — Release 0.2.0 e limite de escopo comercial (20/10/2026) — VALIDADO

- **Versão:** `0.2.0` (minor por funcionalidade nova), assinada com Ed25519; toda alteração futura
  eleva a versão. Chave privada fora do repositório, em `%USERPROFILE%\.facil-signing\`.
- **Publicação:** tree `c19025940127c05cbb4bf172a706868a306e983694df7a5d183034a6a4e121f7`,
  20/10/2026 21:47:54 −03:00, Worker `ab266118-20a8-4fc5-a0bd-c245a79c9462`.
- **Custo:** nenhum serviço pago novo; D1 e Worker no plano atual, anexos R2 desativados, sem domínio
  customizado/Access e sem CI dedicada.
- **Documentação:** propósito, função, contexto e proposta no relatório externo
  `C:\Users\jalla\OneDrive\Desktop\Facil - Relatorio Executivo 0.2.0.md`; handoff no `README.md` e
  em `docs/COMPRAS.md`/`docs/INTEGRACOES.md`, sem afirmar construção por IA.

## D-49 — Item fora do catálogo com descrição livre e cadastro no recebimento (20/10/2026) — VALIDADO

- **Contexto:** compras foram abertas a mais usuários e o catálogo não cobre todos os produtos. A
  solicitação não pode ser bloqueada só porque o item ainda não existe.
- **Decisão:** aceitar item de compra com `product_id = NULL` e `description` obrigatória (mínimo 3
  caracteres na interface), mantendo quantidade e unidade. O formulário ganhou o modo explícito
  **Item fora do catálogo**, o atalho na busca sem resultado e o aviso de que o cadastro será feito
  durante o processo ou no recebimento.
- **Fluxo:** cotação, adjudicação e pedido usam a descrição; o recebimento mantém o cadastro rápido
  do produto (nome informado) e o vínculo ao item, sem entrada de estoque sem produto.
- **Rastreabilidade:** o detalhe marca o item com o selo **Fora do catálogo**; a trilha de auditoria
  e o outbox continuam iguais.
- **Validação:** teste v2 de criação/leitura com descrição apenas; `npm run check` **169/169**;
  verificação visual desktop/mobile. Release **0.3.0**, tree
  `8757a04ed013ff3425f69837af402007b1a9c1f27a0c07154dde64dfc85a9c10`, Worker
  `cf468e3f-7a2f-4b06-96c2-948e6b38243e`.

## D-50 — Compras v3 por setor com autorização de Compras (21/10/2026) — VALIDADO

- **Contexto:** o fluxo v2 não modela organizações em que o gestor do setor envia direto para
  Compras e o responsável de Compras autoriza antes da cotação, com o estoque recebendo.
- **Decisão:** criar o fluxo **v3** (`workflow_version = 3`, `flow_revision = 3`) convivendo com
  v1/v2. Etapas reaproveitadas: `manager`, `purchasing`, `buyer`, `award`, `receipt`, `completed`.
- **Setores:** `departments` (+ `is_purchasing`), `department_managers` e `users.department_id`.
  Um gestor pode responder por vários setores; a equipe de Compras vê a fila inteira.
- **Permissões:** `purchases.approve_department` (gestor/admin) e `purchases.receive` para o perfil
  de estoque; `purchases.authorize` para o gestor de Compras.
- **Modos:** `quote` (≥2 propostas), `budget` (1 proposta, fornecedor único) e `direct` (sem
  cotação, autorizado pelo responsável de Compras). `purchase_mode` oficial fica na solicitação;
  o item mantém o CHECK legado (`direct`/`quote`).
- **Aprovação:** aprovar a proposta cria a adjudicação de todos os itens e envia ao comprador.
- **Recebimento:** nota fiscal obrigatória (número, série, data, total) + local de entrega.
- **Pendência:** assinatura da release 0.4.0, migration `0020` no D1 remoto e deploy.

## D-51 — Formas de pagamento influenciam a aprovação (21/10/2026) — VALIDADO

- **Decisão:** `payment_methods` com `requires_authorization` e `requires_quote`.
- `requires_quote = 1` bloqueia compra direta; `requires_authorization = 1` obriga autorização do
  responsável de Compras. A regra vale para cotação e orçamento e é aplicada na API e na UI.

## D-52 — Chat de suporte em tempo real com Durable Object e fallback (21/10/2026) — VALIDADO

- **Decisão:** Durable Object `SupportRoom` (binding `SUPPORT_ROOM`, migration
  `new_sqlite_classes`) transmite mensagem, digitação e presença por WebSocket; o **D1 continua a
  fonte da verdade** das mensagens.
- **Autenticação:** o Worker valida sessão (interno) ou token (público) antes de encaminhar ao DO.
- **Degradação:** polling de 60s permanece como fallback; digitação no máximo a cada 2s; o cliente
  ignora o próprio evento por `clientId`; reconexão com backoff até 30s.
- **Sem custo novo:** Durable Objects SQLite são gratuitos no plano; nenhum serviço pago adicionado.

## D-53 — E-mail e notificação em outbox no mesmo lote D1 (21/10/2026) — VALIDADO

- **Decisão:** `email_outbox` gravado na mesma transação da operação e entregue após o commit.
  Notificações internas e e-mails são direcionados apenas a quem precisa agir.
- **Erros de permissão:** mensagem nomeia o responsável (“Solicite a [nome], responsável por
  [ação]”), em vez de 403 genérico.

## D-54 — Exclusão controlada com arquivamento para histórico (22/10/2026) — VALIDADO

- **Decisão:** a exclusão de cadastros mestres passa por um motor único no servidor
  (`src/worker/control.ts`). Sem referências históricas → `DELETE` físico; com
  referências → **arquivamento** (`deleted_at`, `deleted_by`, `is_active = 0`). O
  histórico nunca sofre cascata e continua exibindo o nome original com `(excluído)`.
- **Impacto:** recalculado no servidor a cada confirmação (nunca aceito do cliente).
  Saldo de estoque e registros filhos ativos bloqueiam a ação; o motivo é opcional e
  fica na auditoria. Administradores ativos são notificados, exceto o autor.
- **`deleted_by` sem FK:** `TEXT` puro para não impedir reset/recriação de usuário.
- **Administradores:** o perfil Administrador é atribuível pela UI; o servidor impede
  remover/rebaixar o último admin e excluir a própria conta.

## D-55 — Devolução ao solicitante sem novo status de compra (22/10/2026) — VALIDADO

- **Decisão:** a devolução usa `returned_at`/`returned_by`/`returned_reason` e mantém
  `status = pending_approval` e `approval_stage = purchasing`; a API deriva
  `returned: true` e `displayStatus: "returned"`. Evita rebuild do CHECK de `status`.
- **Reenvio:** o solicitante ajusta cabeçalho e itens (`PUT /:id/items`, restrito a
  rascunho ou devolvida), os campos `returned_*` são limpos e a solicitação volta
  direto à fila do gestor quando a triagem já foi concluída.
- **Filas:** devolvidas saem de `triage`/`purchasing` e entram em `queues.returned`
  (`stage=returned`), no painel e na tela de compras.

## D-56 — R2 em produção e destino do WIP órfão do Patrimônio (23/10/2026) — VALIDADO

- **Contexto (R2):** a Fase 1 do plano de melhorias pedia o bucket R2 para os anexos do
  suporte, até então em 503 `R2_UNAVAILABLE` porque o binding estava comentado. O bucket
  `facil-attachments` foi criado via `wrangler r2 bucket create`, o binding `ATTACHMENTS`
  foi descomentado no `wrangler.jsonc` e os tipos regenerados.
- **Contexto (Patrimônio):** a árvore de trabalho continha WIP não commitado e sem
  registro em memória de uma sessão anterior — `migrations/0023_assets.sql` (tabelas
  `asset_categories`/`assets`/`asset_movements`, categorias padrão, permissões
  `assets.view/manage/move`), `src/shared/assets.ts` (constantes compartilhadas) e o grupo
  Patrimônio em `src/shared/permissions.ts`. O primeiro deploy da 0.7.1 já carregava esse
  conteúdo (o manifesto assina a árvore de trabalho), enquanto o D1 remoto ainda não tinha a
  migration — o catálogo de permissões em produção exibia o grupo Patrimônio sem as
  permissões existirem no banco.
- **Decisão:** fechar a 0.7.1 **com** a fundação do Patrimônio em vez de reescrever a
  release publicada: a migration 0023 (aditiva, exercitada pela suíte 187/187 no Miniflare)
  foi aplicada no D1 remoto, o teste de contagem de permissões do admin foi corrigido de 53
  para 56 e o CHANGELOG/VERSIONAMENTO documentam a fundação como parte da release. Assim o
  conteúdo publicado = commit = tag, sem reescrita de número de versão. O restante do
  módulo (rotas, telas, aba no `/controle`, testes) fica como item futuro do TODO.
- **Alternativas descartadas:** (a) reescrever a 0.7.1 publicada sem o WIP — viola "release
  publicada nunca é reescrita" e deixaria conteúdo no ar sem commit; (b) stash do WIP —
  perderia trabalho legítimo e deixaria a release publicada inconsistente com o commit.
- **Impacto:** produção com R2 ativo verificado ponta a ponta (`SUP-2026-000003`, anexo
  com round-trip idêntico); D1 remoto na migration 0023; nenhuma rota/tela referencia as
  tabelas de Patrimônio (fundação inerte). Resíduo: o pedido de teste ficou na fila do
  suporte como descartável.

## D-57 — Patrimônio sem exclusão de ativos e categorias no fluxo diário (24/10/2026) — VALIDADO

- **Contexto:** a fundação do Patrimônio (migration 0023) existia desde a 0.7.1, mas
  sem API, telas, integração com o `/controle` ou testes. O módulo precisava decidir
  o que acontece com um ativo que sai de operação e onde as categorias são mantidas.
- **Decisão (ativos):** ativos **nunca são excluídos**. `retired` (baixado) e
  `disposed` (descartado) são estados terminais, exigem `assets.manage`, bloqueiam
  novas movimentações e preservam o histórico; a tela mostra um aviso e mantém a
  consulta disponível. A alternativa de exclusão física foi descartada porque
  apagaria a rastreabilidade de aquisição, responsável e movimentações.
- **Decisão (categorias):** criação e edição ficam em `/patrimonio` (uso diário,
  junto do cadastro de ativos); a exclusão com prévia de impacto fica na aba
  **Categorias de patrimônio** da Central de Controle (`asset_category`). Categoria
  com ativos é arquivada, não apagada. A alternativa de manter todo o CRUD apenas
  no `/controle` foi descartada por afastar o cadastro do fluxo de patrimônio.
- **Decisão (atomicidade):** toda operação (transferência, atribuição, situação,
  condição, manutenção, inventário) grava `asset_movements` e auditoria no mesmo
  lote D1, com autor, motivo e resumo; não existe movimentação sem rastro.
- **Decisão (datas):** datas sem hora são gravadas ao meio-dia UTC. `new
  Date("2026-10-01")` é meia-noite UTC e, exibido em UTC-3, mostrava o dia
  anterior no histórico. O meio-dia mantém o dia correto na maior parte dos fusos.
- **Impacto:** release 0.8.0 com API `/api/assets`, telas, anexos de ativo, aba no
  `/controle`, 10 testes novos (204/204 em 24 arquivos) e sem migration nova. A
  verificação Playwright local cobriu desktop e mobile; em produção a versão 0.8.0
  foi confirmada e `/api/assets` responde 401 sem sessão.

## D-59 — Módulo LGPD: consentimento para tratamento de dados (Art. 8º, Lei 13.709/2018) (24/10/2026) — VALIDADO

- **Contexto:** sequência direta do D-58 (base legal). O segundo requisito de Alta prioridade do mapeamento LGPD é o consentimento (Art. 8º): manifestação de vontade por escrito ou outro meio, cláusula destacada quando escrito, ônus da prova do controlador, finalidades determinadas e revogação a qualquer momento.
- **Decisão:** implementar consentimento como segundo requisito do Art. 7º/8º — depende da base legal e das operações de tratamento (já implementadas no D-58), de baixo esforço (cadastro + prova de manifestação) e desacoplado dos requisitos restantes (direitos do titular, registro de operações, segurança, encarregado, incidente).
- **Banco:** migration `0025_consents.sql` — tabelas `data_subjects` (titulares: código, nome, e-mail, documento, função, ativo/inativo) e `consents` (vincula titular + operação + base legal 'consentimento', com meio, versão do texto, cláusula destacada, IP, user-agent, status ativo/revogado/expirado, data da revogação, motivo). Consentimentos nunca são apagados: revogados ficam com status + data + responsável para servir como prova (ônus do controlador). Não permite consentimento ativo duplicado para o mesmo titular + operação. Regras do Art. 8º: consentimento por escrito exige cláusula destacada.
- **Worker:** `src/worker/consents.ts` — CRUD de titulares e consentimentos, listagem com paginação/filtro, obtenção por código, criação com validações (titular ativo, operação ativa, base legal = consentimento, sem duplicata ativa, cláusula destacada se escrito), atualização (somente ativos), revogação (status revoked + data + responsável + motivo). Grava trilha no `audit_log` (module `consent`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/consents.ts` — `GET/POST /api/consent/subjects`, `PATCH /api/consent/subjects/:id`, `GET/POST /api/consent/`, `PATCH /api/consent/:id`, `POST /api/consent/:id/revoke`, `GET /api/consent/subjects/:subjectId/consents`. Validação com Zod, `requirePermission`.
- **Cliente:** `src/client/pages/consents.tsx` — duas abas (titulares de dados, consentimentos), cadastro/edição de titulares, cadastro/edição de consentimento com seleção de titular/operação/base legal, meio, versão do texto, cláusula destacada, IP e user-agent, revogação de consentimento, roteiro por permissão (`consent.view`/`consent.manage`).
- **Integração:** montado em `src/worker/index.ts` (`app.route("/api/consent", consentRoutes)`) e `src/client/app/router.tsx` (`/consent`, guarda `PERMISSIONS.CONSENT_VIEW`). Novas permissões em `src/shared/permissions.ts` (grupo "LGPD - Consentimento"); tipos em `src/shared/types.ts`.
- **Evidência:** `npm run check` (typecheck, lint, check:api 64×165) verdes; build do cliente OK (`consents-Cn6bDG0c.js`, 8,78 kB). Testes de unidade do D1 falham por erro pré-existing de FOREIGN KEY no setup do D1 de teste (não relacionado a esta migration). Não publicado: release pendente da decisão do titular.

## D-58 — Módulo LGPD: bases legais e operações de tratamento (Arts. 7º e 37, Lei 13.709/2018) (24/10/2026) — VALIDADO

- **Contexto:** empresa de contabilidade usa o Facil e precisa enquadrar critérios legais. O módulo `juridico-brasileiro` (acervo externo `ctresb/leis`, commit `15eb09b...`, índice SQLite+FTS5 em `D:\JURBR`) localizou a Lei 13.709/2018 (LGPD) e resoluções do CFC, mas não a Lei 8.934/1994. Implementação feita no Facil para registro próprio de bases legais e operações de tratamento.
- **Decisão:** implementar primeiro o registro de base legal (Art. 7º) — é fundacional (consentimento, exclusão, direitos do titular e registro de operações dependem dele), de baixo esforço (cadastro/metadados) e desacoplado dos demais requisitos de Alta prioridade (consentimento, direitos do titular, registro de operações, segurança, encarregado, incidente).
- **Banco:** migration `0024_legal_basis.sql` — tabelas `legal_bases` (código, nome, referência ao artigo, ativo/inativo) e `data_processing_operations` (vinculada a exatamente uma base legal, com finalidade, categorias de dados/titulares, prazo de guarda, controlador, contato do DPO, ativo/inativo). Bases nunca são apagadas: desativadas e preservadas para auditoria. Permissões `legal.view` e `legal.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/legal.ts` — listagem/paginação/filtro, obtenção, criação e atualização de bases legais e operações. Valida: base legal existe e está ativa antes de criar/alterar operação; código único. Grava trilha no `audit_log` (module `legal`, ação antes/depois) no mesmo lote D1.
- **Rotas:** `src/worker/routes/legal.ts` — `GET /api/legal/bases/catalog`, `POST /api/legal/bases`, `PATCH /api/legal/bases/:id`, `GET/POST /api/legal/operations`, `PATCH /api/legal/operations/:id`. Validação com Zod, `requirePermission`.
- **Índices (0030):** migration `0030_data_processing_operations.sql` — só índices idempotentes (`IF NOT EXISTS`) sobre `data_processing_operations` (por `legal_base_id`, `is_active`, `created_at`, `code` único); a tabela nasceu na `0024`.
- **Cliente:** `src/client/pages/legal.tsx` — duas abas (bases legais, operações de tratamento), cadastro/edição em diálogo, seleção de base legal, chips de categorias de dados/titulares, estatísticas, roteiro por permissão (`legal.view`/`legal.manage`).
- **Integração:** montado em `src/worker/index.ts` (`app.route("/api/legal", legalRoutes)`) e `src/client/app/router.tsx` (`/legal`, guarda `PERMISSIONS.LEGAL_VIEW`). Novas permissões em `src/shared/permissions.ts` (grupo "LGPD - Base legal"); tipos em `src/shared/types.ts`.
- **Evidência:** `npm run check` (typecheck, lint, check:api 50×119) verdes; build do cliente OK; `legal-C9Uh8yny.js` gerado (9,64 kB). Testes de unidade do D1 falham por erro pré-existing de FOREIGN KEY no setup do D1 de teste (não relacionado a esta migration). Não publicado: release pendente da decisão do titular.

## D-60 — Módulo LGPD: encarregado (DPO) para tratamento de dados (Art. 41, Lei 13.709/2018) (24/10/2026) — VALIDADO

- **Contexto:** terceiro requisito de Alta prioridade do mapeamento LGPD (após base legal D-58 e consentimento D-59). O encarregado (DPO) é exigido pelo Art. 41: o controlador deverá indicar encarregado, divulgar identidade e contato publicamente, e o encarregado aceita reclamações, recebe comunicações da autoridade nacional, orienta funcionários e executa demais atribuições. É pré-requisito para a comunicação de incidente (Art. 48).
- **Decisão:** implementar encarregado como terceiro requisito do LGPD — depende apenas da infraestrutura de usuários (já existente), de baixo esforço (cadastro com ativo/inativo, só um ativo por vez) e desacoplado dos requisitos restantes (direitos do titular, registro de operações, segurança, incidente).
- **Banco:** migration `0026_dpo.sql` — tabela `data_protection_officers` (código, nome, e-mail, telefone, departamento, data de início, data de término, ativo/inativo, quem criou/deativou, motivo). Só um encarregado ativo por vez: ao criar um novo, o anterior é desativado automaticamente com auditoria. Nunca é apagado: desativado com data e motivo. Permissões `dpo.view` e `dpo.manage` concedidas a admin, gerente, diretor e DPO (view).
- **Worker:** `src/worker/dpo.ts` — listagem, obtenção, obtenção do ativo, obtenção por código, criação, atualização e desativação. Valida: código e e-mail únicos; só um ativo por vez (desativa o anterior automaticamente); não permite desativar já inativo. Grava trilha no `audit_log` (module `dpo`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/dpo.ts` — `GET/POST /api/dpo/`, `GET /api/dpo/active`, `PATCH /api/dpo/:id`, `POST /api/dpo/:id/deactivate`. Validação com Zod, `requirePermission`.
- **Cliente:** `src/client/pages/dpo.tsx` — listagem de encarregados, exibição do ativo vigente, cadastro/edição em diálogo, desativação, roteiro por permissão (`dpo.view`/`dpo.manage`).
- **Integração:** montado em `src/worker/index.ts` (`app.route("/api/dpo", dpoRoutes)`) e `src/client/app/router.tsx` (`/dpo`, guarda `PERMISSIONS.DPO_VIEW`). Novas permissões em `src/shared/permissions.ts` (grupo "LGPD - Encarregado (DPO)"); tipos em `src/shared/types.ts`.
- **Evidência:** `npm run check` (typecheck, lint, check:api 66×169) verdes; build do cliente OK (`dpo-ImjDclGS.js`, 4,38 kB). Testes de unidade do D1 falham por erro pré-existing de FOREIGN KEY no setup do D1 de teste (não relacionado a esta migration). Não publicado: release pendente da decisão do titular.

## D-61 — Módulo LGPD: direitos do titular (Arts. 18 e 19, Lei 13.709/2018) (24/10/2026) — VALIDADO

- **Contexto:** quarto requisito de Alta prioridade do mapeamento LGPD (após base legal D-58, consentimento D-59 e encarregado D-60). Os Arts. 18 e 19 garantem ao titular o direito de acesso, correção, eliminação, portabilidade, revogação de consentimento, informação de compartilhamento, consequências da negativa e confirmação de tratamento, com resposta em até 15 dias.
- **Decisão:** implementar direitos do titular como quarto requisito do LGPD — depende dos titulares (D-59) e operações de tratamento (D-58), de médio esforço (cadastro de solicitação com status e prazo), desacoplado dos requisitos restantes (segurança Art. 46/49 e incidente Art. 48).
- **Banco:** migration `0027_data_subject_requests.sql` — tabela `data_subject_requests` (código, titular vinculado, tipo de direito: acesso/correção/eliminação/portabilidade/revogação/informação/consequências/outro, status: recebido/em_andamento/respondido/rejeitado, data da solicitação, prazo de 15 dias, data da resposta, resumo e detalhes da resposta, responsável, criador). Nunca é apagada: apenas atualizada de status/resposta, preservando auditoria para provar o cumprimento do prazo legal. Permissões `dsr.view` e `dsr.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/data_subject_requests.ts` — CRUD de solicitações, listagem com filtro, obtenção por código, criação com validação (titular ativo, prazo de 15 dias calculado automaticamente), atualização de status/resposta. Grava trilha no `audit_log` (module `dsr`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/dsr.ts` — `GET/POST /api/dsr/`, `GET /api/dsr/subjects/:subjectId`, `PATCH /api/dsr/:id`. Validação com Zod, `requirePermission`.
- **Cliente:** `src/client/pages/data-subject-requests.tsx` — listagem de solicitações com filtro, cadastro/edição em diálogo, seleção de titular/tipo de direito/data/status/resumo/detalhes/responsável, exibição do prazo de 15 dias, roteiro por permissão (`dsr.view`/`dsr.manage`).
- **Integração:** montado em `src/worker/index.ts` (`app.route("/api/dsr", dsrRoutes)`) e `src/client/app/router.tsx` (`/dsr`, guarda `PERMISSIONS.DSR_VIEW`). Novas permissões em `src/shared/permissions.ts` (grupo "LGPD - Direitos do titular"); tipos em `src/shared/types.ts`.
- **Evidência:** `npm run check` (typecheck, lint, check:api 67×172) verdes; build do cliente OK (`data-subject-requests-Dsbg8PK6.js`, 5,89 kB). Testes de unidade do D1 falham por erro pré-existing de FOREIGN KEY no setup do D1 de teste (não relacionado a esta migration). Não publicado: release pendente da decisão do titular.

## D-62 — Módulo LGPD: medidas de segurança (Arts. 46 e 49, Lei 13.709/2018) (24/10/2026) — VALIDADO

- **Contexto:** quinto requisito de Alta prioridade do mapeamento LGPD (após base legal D-58, consentimento D-59, encarregado D-60 e direitos do titular D-61). O Art. 46 exige medidas de segurança técnicas e administrativas aptas a proteger dados pessoais de acessos não autorizados e situações acidentais/ilícitas, desde a concepção até a execução; o Art. 49 exige sistemas estruturados conforme requisitos de segurança, boas práticas e governança.
- **Decisão:** implementar como **inventário de medidas de segurança** — a evidência concreta de conformidade não é uma única funcionalidade, mas o registro organizado de cada medida (técnica/administrativa), com categoria, status de implementação, responsável, periodicidade de revisão e evidência. De baixo-médio esforço (cadastro + revisões) e desacoplado do incidente (Art. 48).
- **Banco:** migration `0028_security_measures.sql` — tabela `security_measures` (código, nome, descrição, tipo técnico/administrativa, categoria: criptografia/controle de acesso/backup/logs/treinamento/resposta a incidentes/governança/rede/outro, status de implementação: implementada/parcial/planejada/não implementada, responsável, periodicidade de revisão, última e próxima revisão, evidência, ativo/inativo, desativada com data/responsável/motivo). Nunca é apagada: desativada com rastro. Permissões `sec.view` e `sec.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/security_measures.ts` — listagem com filtro (tipo, categoria, status, ativo, busca), obtenção por id/código, ativas, criação (código e e-mail únicos), atualização e desativação. Grava trilha no `audit_log` (module `sec`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/sec.ts` — `GET/POST /api/sec/`, `GET /api/sec/active`, `PATCH /api/sec/:id`, `POST /api/sec/:id/deactivate`. Validação com Zod (enums de tipo/categoria/status), `requirePermission`.
- **Cliente:** `src/client/pages/security-measures.tsx` — listagem com badges de situação, contagem de medidas ativas, cadastro/edição em diálogo com todos os campos, desativação, roteiro por permissão (`sec.view`/`sec.manage`).
- **Integração:** montado em `src/worker/index.ts` (`app.route("/api/sec", secRoutes)`) e `src/client/app/router.tsx` (`/seguranca`, guarda `PERMISSIONS.SEC_VIEW`). Novas permissões em `src/shared/permissions.ts` (grupo "LGPD - Medidas de segurança"); tipos em `src/shared/types.ts`.
- **Evidência:** `npm run check` (typecheck, lint, check:api 68×176) verdes; build do cliente OK. Não publicado: release pendente da decisão do titular.

## D-63 — Módulo LGPD: incidentes de segurança (Art. 48, Lei 13.709/2018) (24/10/2026) — VALIDADO

- **Contexto:** sexto e último requisito de Alta prioridade do mapeamento LGPD (após base legal D-58, consentimento D-59, encarregado D-60, direitos do titular D-61 e medidas de segurança D-62). O Art. 48 exige que o controlador comunique à autoridade nacional (ANPD) e ao titular incidentes de segurança que possam acarretar risco/dano relevante, mencionando no mínimo: natureza dos dados afetados (I), titulares envolvidos (II), medidas de segurança utilizadas (III), riscos (IV), motivo da demora (V) e medidas de reversão/mitigação (VI).
- **Decisão:** implementar incidentes como registro estruturado com **os seis elementos da comunicação obrigatória como campos explícitos**, garantindo que nenhum item do §1º do Art. 48 seja esquecido. Depende do encarregado/DPO (D-60), de médio esforço e desacoplado.
- **Banco:** migration `0029_security_incidents.sql` — tabela `security_incidents` (código, título, descrição/natureza, gravidade baixa/média/alta/crítica, data de detecção, dados afetados, titulares envolvidos, medidas de segurança, riscos, motivo da demora, medidas mitigadoras, status detectado/em_análise/comunicando/comunicado/resolvido, comunicação à ANPD, comunicação aos titulares, meio da comunicação, responsável, resolução). Nunca é apagado: resolvido é imutável como prova. Permissões `incident.view` e `incident.manage` concedidas a admin, gerente, diretor e DPO.
- **Worker:** `src/worker/security_incidents.ts` — listagem com filtro (status, gravidade, busca), obtenção por id/código, criação (contador sequencial INC-AAAA-NNNNNN), atualização (incidente resolvido não volta a outro status). Grava trilha no `audit_log` (module `incident`) no mesmo lote D1.
- **Rotas:** `src/worker/routes/incident.ts` — `GET/POST /api/incident/`, `PATCH /api/incident/:id`. Validação com Zod (enums de gravidade/status), `requirePermission`.
- **Cliente:** `src/client/pages/security-incidents.tsx` — listagem com badges de gravidade/status e indicador de notificação à ANPD, cadastro/edição em diálogo amplo com os seis elementos do Art. 48 §1º rotulados artigo por artigo, campos de comunicação/resolução visíveis só na edição, roteiro por permissão (`incident.view`/`incident.manage`).
- **Integração:** montado em `src/worker/index.ts` (`app.route("/api/incident", incidentRoutes)`) e `src/client/app/router.tsx` (`/incidentes`, guarda `PERMISSIONS.INCIDENT_VIEW`). Novas permissões em `src/shared/permissions.ts` (grupo "LGPD - Incidentes de segurança"); tipos em `src/shared/types.ts`.
- **Evidência:** `npm run check` (typecheck, lint, check:api 69×178) verdes; build do cliente OK. Não publicado: release pendente da decisão do titular.

## D-64 — Motion de verdade: entrada do login + transição de rotas (28/11/2026) — VALIDADO

- **Contexto:** o sistema tinha micro-motion em overlays (D-40: diálogo, gaveta, pop, toast, 120–260 ms), mas páginas montavam estáticas — o login surgia de uma vez sobre o papel de parede e a troca de rotas era um corte seco. Pedido do titular: motion de verdade, começando pelo login.
- **Gate (skill animate):** login é ocasional (poucas vezes/dia) → animação padrão + orçamento de delight na entrada, OK. Propósito: evitar a mudança brusca + indicação de estado (o alerta de erro re-dispara o pop-in por key). Navegação entre rotas é dezenal/dia → quase imperceptível (200 ms). Ícones: só entrada com stagger, nada contínuo.
- **Decisão:** só CSS, sem biblioteca nova (ferramenta mais barata; padroes-codigo §20). Só opacity + transform. Curva existente --ease-out-soft mantida (estender tokens, não forkar). Cartão 420 ms (tier modal), itens 300 ms com stagger de 70 ms via --reveal-i, logo 450 ms (scale .92→1), rota 200 ms. Field ganhou style opcional (aditivo, sem quebra) para o stagger.
- **Acessibilidade:** bloco prefers-reduced-motion estendido com animation-delay zerado — sem isso o stagger deixaria a tela em branco pelo atraso mesmo com a animação zerada.
- **Transição de rota:** invólucro com key por pathname sobre o Outlet no AppShell; mesma pathname (só query) não re-anima. Remonta o que a troca de rota já remontaria — sem custo extra.
- **Evidência:** npm run check verde (typecheck, lint, check:api 69×178, 204/204 em 24 arquivos); vite build OK; capturas Playwright do login (desktop, mobile 390 px, reduced-motion, erro, dashboard pós-login) em ux-shots/0.10.0-*.png, sem overflow. Release 0.10.0 publicada: assinatura Ed25519 (215 arquivos, tree 6da63985, 27/11/2026 23:26:25 -03:00), verify OK, Worker cd9abfc8, produção conferida nos dois endpoints. Sem migration.
- **Higiene:** bloco original chegou com escapes/controles (append via shell interpretou crases) e o arquivo misturava latin-1/UTF-8; normalizado para UTF-8 puro em 28/11. Memória operacional não exige versão.

## D-65 — Versão visível no rodapé do login e do sistema (28/11/2026) — VALIDADO

- **Contexto:** a versão só existia na API (`/build-info.json`, `/api/health`); quem abre o sistema não tinha como saber em qual release está.
- **Decisão:** hook `useAppVersion` (`src/client/lib/version.tsx`) lê o `/build-info.json` público do build em execução — versão do deploy real, nunca literal descolado do `package.json`. Promise em cache no módulo (um fetch por sessão); falha silenciosa (sem versão, sem tag). Exibido como `· vX.Y.Z` no rodapé do login e no rodapé do `AppShell`.
- **Evidência:** typecheck + lint + check:api verdes; 204/204; captura do rodapé em `ux-shots/0.10.1-*.png` (login mostra `· v0.10.0` no build local, `· v0.10.1` em produção). Release **0.10.1** publicada: assinatura Ed25519 (216 arquivos, tree `37d20469…`, 27/11/2026 23:46:15 −03:00), `verify` OK, Worker `f7d0649b-bfb9-4ec8-836c-6c418642f9a9`, produção conferida nos dois endpoints. Sem migration.

## D-67 — Cascata de entrada no conteúdo de todas as rotas (28/11/2026) — VALIDADO

- **Contexto:** pedido do titular — o motion do login (D-64) era o único gesto
  de entrada do produto; o restante do sistema montava estático após a transição
  de rota. Pedido: o mesmo gesto (itens surgindo aos poucos) no sistema todo,
  mais discreto que o login, perceptível sem exagero.
- **Decisão:** só CSS, sem tocar nas 30 páginas: classe `facil-reveal-group` no
  invólucro da rota (`layout.tsx`, já remontado por pathname) + regras em
  `styles.css` que animam filhos diretos e filhos de `space-y-2..5` e `grid`
  (8 px de subida, 260 ms, 45 ms por degrau com teto no 8º item ≈ 575 ms no
  total). `prefers-reduced-motion` global já zera tudo. Telas públicas fora do
  `AppShell` (login, suporte público) mantêm o próprio motion.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.10.3** publicada (commit `a29ada9`, tag `v0.10.3`,
  tree `5981f490…`, Worker `df210f83`). Sem mudança de API/banco.

## D-66 — Responsividade mobile: empilhar no mobile, lado a lado no desktop (28/11/2026) — VALIDADO

- **Contexto:** relato do usuário (P-26) — campos saltam para fora da viewport no
  mobile. Auditoria achou 25 pontos reais em 9 arquivos, concentrados nos módulos
  LGPD 0.9.0 (sem varredura mobile na release) + 4 tabelas de compras com
  `overflow-hidden` + header do support + footers do structure.
- **Decisão:** padrão mobile-first em todo header/form/tabela novo:
  `flex-col sm:flex-row`, `grid-cols-1 sm:grid-cols-2`, tabs sempre com
  `overflow-x-auto`, footers sempre com `flex-wrap`, tabelas artesanais sempre com
  wrapper `overflow-x-auto` + `min-w-[...]` (igual ao `.table-scroll` do Table).
  `Dialog wide` mantido — já é bottom-sheet `w-full` no mobile.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.10.2** publicada (commit `a321f57`, tag `v0.10.2`).
  Sem mudança de API/banco.

## D-68 — PWA instalável Fase 1: manifest, sem service worker (30/11/2026) — VALIDADO

- **Contexto:** pedido do titular — melhoria no "aplicativo mobile". O Facil é
  web responsivo sem manifest: nenhum celular oferece instalação na home.
- **Decisão:** Fase 1 só com estático, sem tocar no Worker: `manifest.webmanifest`
  (standalone, pt-BR, theme `#0f766e`, ícones 180 + 256 já existentes) em
  `src/client/public/` + link/metas em `src/client/index.html`
  (`mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`,
  `apple-mobile-web-app-title`). CSP já liberava `manifest-src 'self'`.
- **Limite honesto:** sem ícone 512 não há prompt automático no Android
  (pendente Fase 2, junto com service worker/offline e bottom nav); iOS
  "Adicionar à Tela de Início" funciona via `apple-touch-icon`.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.12.1** publicada (commit `aeb9947`, tag `v0.12.1`,
  tree `5ec2ba2c…`, Worker `8e49ec2c`, produção em 0.12.1 nos dois endpoints).
  Sem mudança de API/banco.

## D-69 — Remove aba "Administração" duplicada em Configurações (30/11/2026) — VALIDADO

- **Contexto:** relato do titular — as abas "Visão geral" e "Administração"
  mostravam as mesmas informações. Causa: `AdministrationSection`
  (`settings.tsx`) só retornava `<OverviewSection />`, conteúdo idêntico.
- **Decisão:** aba removida do `navItems`; `section === "administracao"` agora
  renderiza `<Navigate to="/configuracoes" replace />` (favoritos e links
  profundos preservados). Componente morto apagado, `canAny` removido do
  `SettingsPage` (só o `OverviewSection` usa).
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.12.2** publicada (commit `b16e920`, tag `v0.12.2`,
  tree `01df903c…`, Worker `b1f08557`, produção em 0.12.2). Sem mudança de
  API/banco.

## D-71 — Configurações: sem abas, sem "Voltar ao painel" (30/11/2026) — VALIDADO

- **Contexto:** relato do titular — a barra de abas (Visão geral, Aparência,
  Geral...) duplicava os cards da visão geral, e o "Voltar ao painel" no
  cabeçalho era redundante com o menu lateral.
- **Decisão:** abas removidas (navegação só pelos cards; URLs das seções
  intactas; cada seção mantém "Voltar às configurações"); `backTo="/"` removido
  do `PageHeader` de Configurações. Commit isolado `c534e76` (só `settings.tsx`,
  arquivo intocado pelo kit) para reaplicação sobre a 0.12.2 se o kit for
  revertido (`git checkout pre-uikit` + `cherry-pick c534e76`).
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.13.2** publicada (release commit `1f4f3cd`, tag
  `v0.13.2`, tree `6559e93d…`, Worker `d65b1a9f`, produção em 0.13.2).
  Sem mudança de API/banco.

## D-70 — Kit corporate aplicado: ícones + tokens + skeleton (30/11/2026) — VALIDADO

- **Contexto:** pedido do titular — aplicar o ui-kit próprio (`D:\DEV\Opencode\ui-kit`,
  436 itens: 49 ícones, 4 temas, blocos, loading, motion, sons). Auditoria prévia:
  13 ícones do Facil têm equivalente 1:1 no kit; 16 são customs sem equivalente
  (gauge, ticket, wrench, chart, shield, palette, paperclip, boia, sliders...);
  2 pares divergem em sentido (chevron-right vs chevron-down; help boia vs
  help-circle) e foram preservados; Corporativo do Facil era azul, kit é teal/navy.
- **Decisão (Fase A+B, sons fora):** (A) 13 paths trocados pelos oficiais do kit,
  customs mantidos, `className` em todos os 29; (B) tokens corporate-finance no
  tema Corporativo (brand teal, slate padrão, radius 4/8/12/16, traço 2) +
  `Skeleton` (CSS shimmer + componente) nos 6 painéis e na guarda. Sons
  recusados (app corporativo; acessibilidade/ambiente). Serifada do kit e blocos
  HTML→React ficam como pendentes.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.13.0** publicada (commit `db00739`, tag `v0.13.0`,
  tree `9c3dfc86…`, Worker `4f17c8c2`, produção em 0.13.0). Rede de segurança:
  tag `pre-uikit` no estado 0.12.2. Sem mudança de API/banco.

## D-72 — Menu lateral no kit corporate (30/11/2026) — VALIDADO

- **Contexto:** pedido do titular após aprovar a Fase A+B — trocar também os
  ícones do menu lateral pela biblioteca corporate.
- **Decisão:** 9 itens com paths oficiais do kit (home, pasta, arquivo, lista,
  cadeado, envelope, engrenagem ×2, ajuda). Boia do Suporte sai (vira
  ajuda-padrão; restaurável sob pedido). Gauge fica só no card Estrutura.
  `HomeIcon` novo para os painéis; `DashboardIcon` preservado.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.14.0** publicada (commit `6019235`, tag `v0.14.0`,
  tree `8c028c36…`, Worker `77589fee`, produção em 0.14.0). Sem mudança de
  API/banco.

## D-73 — Auditoria total dos ícones com Lucide oficial (30/11/2026) — VALIDADO

- **Contexto:** titular pediu revisão de TODOS os ícones (não só Estoque/
  Consumo) com referência externa antes de escolher. Pesquisa no Lucide oficial
  (ISC, mesma licença do kit).
- **Decisão:** 12 paths oficiais adotados — menu: galpão (`warehouse`),
  pacote com baixa (`package-minus`), templo (`landmark`), bilhete (`ticket`),
  chave (`wrench`); Configurações/cartões: pacote (`package`), rede (`network`),
  etiquetas (`tags`), paleta, clipe, gráfico-coluna, escudo-check, sair, refresh.
  Novos: `PackageIcon`, `StructureIcon`, `TagsIcon`. Gauge removido (sem uso).
  Incidente: script trocou clipe/avião entre si — detectado em revisão e
  corrigido antes do release.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.14.1** publicada (commit `3c1728f`, tag `v0.14.1`,
  tree `7458325a…`, Worker `c5f6286f`, produção em 0.14.1). Sem mudança de
  API/banco.

## D-74 — PWA Fase 2: instalável + offline básico (30/11/2026) — VALIDADO

- **Contexto:** fechar o ciclo mobile — prompt de instalação no Android exigia
  ícone 512, e não havia shell offline.
- **Decisão:** ícones 192/512/maskable gerados do `apple-touch-icon` via ffmpeg
  (fundo branco, símbolo centralizado com margem de segurança); `sw.js` mínimo
  (`facil-shell-v1`: navegação rede-primeiro + fallback; resto cache-primeiro;
  `/api/*`, build-info e o SW fora); manifest completo; registro com falha
  silenciosa. Offline total NÃO prometido: sem rede a API falha e as telas
  mostram os estados de erro existentes.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.15.0** publicada (commit `7c2f983`, tag `v0.15.0`,
  tree `4c7a985e…`, Worker `2bb1f278`, produção em 0.15.0; manifest + `sw.js`
  conferidos servidos). Sem mudança de API/banco.

## D-75 — Progresso no envio de anexos (01/12/2026) — VALIDADO

- **Contexto:** pedido do titular — upload sem feedback (só spinner), arquivos
  de até 20 MB no escuro.
- **Decisão:** `apiUploadProgress` via XHR com percentual (fetch não expõe
  progresso); `apiUpload` delega (zero mudança para os demais); `ProgressBar`
  acessível (`role="progressbar"`); barra nos 5 pontos — cards de anexos
  (chamado/OS), foto do checklist (botão + barra no item) e composer do chat
  (hook repassa `onProgress`, sem mudar assinatura obrigatória).
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.15.2** publicada (commit `6fd7867`, tag `v0.15.2`,
  tree `04b3bdd6…`, Worker `a52082fb`, produção em 0.15.2). Sem mudança de
  API/banco.

## D-76 — Skeleton em tudo (01/12/2026) — VALIDADO

- **Contexto:** titular aprovou o skeleton e recusou o wizard; pediu a troca nos
  pontos restantes.
- **Decisão:** `LoadingBlock` redesenhado (shimmer + rótulo) em vez de ~60
  edições; spinner mantido só em botões (feedback de ação).
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**,
  `verify` OK, release **0.15.3** publicada (commit `a3d651e`, tag `v0.15.3`,
  tree `6ac7b8c8…`, Worker `5b60c9b9`, produção em 0.15.3). Sem mudança de
  API/banco.

## D-77 — Logo do menu: marca ↔ símbolo e cabeçalho preenchido (01/12/2026) — VALIDADO

- **Contexto:** o titular pediu a marca completa no menu aberto e um símbolo no
  recolhido; depois apontou o espaço vazio à direita da marca no cabeçalho.
- **Decisão:** dois recortes quadrados da própria marca (`logo-mark.webp` claro e
  `logo-mark-dark.webp` escuro) em vez de recortar o logo horizontal por CSS;
  `Brand` recebe `collapsed`. O slot mede **196×67** aberto (12 + 196 + 8 + 28 +
  12 = 256px) e **32×32** recolhido; cabeçalho fixo em **88px** para o menu não
  pular; gaveta mobile usa a mesma marca grande. A troca segue a coreografia da
  barra (150ms labels → 350ms barra → 500ms símbolo) e `prefers-reduced-motion`
  zera os delays.
- **Evidência:** typecheck + lint + check:api 69×178 + build verdes; **204/204**;
  assinatura de 224 arquivos, tree `fd54bb5c…`, `verify` OK. Releases **0.15.4**
  (commit `6aa9d80`, tag `v0.15.4`, Worker `2369d17e`) e **0.15.5** (commit
  `71d9a9d`, tag `v0.15.5`, Worker `bd2171c9`), produção em 0.15.5 confirmada
  em `/build-info.json`. Validação Playwright em 1280×800 e 390×844, temas claro
  e Noturno, sem overflow no cabeçalho. Sem mudança de API/banco.

## D-78 — Câmera da execução liberada (03/12/2026) — VALIDADO

- **Contexto:** as fotos antes/durante/depois da OS existiam no checklist, mas o
  app nunca pedia a câmera — a permissão chegava negada por padrão.
- **Causa raiz:** `Permissions-Policy: camera=()` no Worker (`src/worker/index.ts`)
  e nos `_headers` bloqueava `getUserMedia` para qualquer origem, inclusive a
  própria; o navegador nem exibia o prompt.
- **Decisão:** `camera=(self)` nas duas camadas (microfone e localização seguem
  bloqueados) + cobertura no teste de segurança. O diálogo `CameraCaptureDialog`
  continua pedindo a câmera ao abrir e agora orienta: permissão negada (cadeado
  na barra de endereço), câmera em uso (`NotReadableError`) e HTTP simples
  (captura exige HTTPS).
- **Evidência:** fluxo completo validado no Playwright local (abrir diálogo →
  capturar JPEG → upload → anexo na etapa) e estados concedido/negado em
  390×844; typecheck + lint + check:api 69×178 + build verdes; **204/204**;
  assinatura de 224 arquivos, tree `e62da63a…`, `verify` OK; release **0.15.6**
  (commit `b9f5339`, tag `v0.15.6`, Worker `71a20990`), produção em 0.15.6
  confirmada em `/build-info.json` e `Permissions-Policy: camera=(self)` no
  HTML e na API. Confirmado em aparelho real pelo titular (03/12/2026). Sem
  mudança de API/banco.

## D-79 — Impressão, duplicação e Central de Documentos: plano em etapas (19/12/2026) — FASE 0 CONCLUÍDA

- **Contexto:** o titular pediu (1) impressão profissional com PDFs salvos,
  (2) duplicação inteligente de chamados/OS e (3) Central de Documentos
  (consulta, depois administração), com backup antes de migrações, exclusão
  consciente e permissões reais no backend. Roteiro em 4 entregas (A–D),
  sem implementar tudo de uma vez.
- **Auditoria (Fase 0):** `attachments` guarda metadados + binário no D1
  (`storage='d1'`) ou chave R2 (`storage='r2'`, só suporte); hotlink/download
  genérico exige permissão do módulo **e** visibilidade da entidade
  (`assertEntityAccess`); delete hoje é físico, só dono ou `settings.manage`,
  com auditoria `attachment.delete`. Limites: `attachments.max_bytes`
  (padrão 20 MB) e allowlist de MIME em `src/worker/files.ts` (SVG/HTML fora).
  **Não há** biblioteca de PDF nem `@media print` no projeto. Settings já tem
  `company.name`/`company.timezone` (seção Geral) e seção Anexos — identidade
  institucional nova entra como chaves `company.*` na mesma estrutura, sem
  cadastro paralelo. Auditoria append-only em `audit_log`
  (`entity_type`/`entity_id`) cobre geração/renomeação/exclusão futuras.
- **Decisão de desenho (a validar na Etapa A):** PDF gerado no servidor a
  partir de HTML próprio do Facil (não screenshot), com escape de todo texto
  do usuário; binário salvo como anexo (`entity_type` ticket/work_order,
  `application/pdf`) — reaproveita R2 futuro e a Central sem armazenamento
  novo; comentários internos **nunca** entram no PDF do chamado. Duplicação:
  campos operacionais copiáveis definidos por módulo; checklist renasce
  desmarcado; origem registrada em auditoria (`ticket.duplicate`/
  `work_order.duplicate` com `after.sourceId`), sem tocar o original.
  Central (C): catálogo somente-leitura sobre `attachments` existente
  (sem cópias), permissões novas `documents.view/download/...` validadas no
  backend; (D) soft-delete (`deleted_at`) antes de qualquer exclusão física.
- **Estado:** diagnóstico entregue ao titular em 19/12/2026; nenhuma
  alteração estrutural feita nesta fase. Próxima etapa recomendada: A
  (impressão/PDF de OS e chamado), com backup lógico do D1 antes da
  migration de settings/permissões, se houver.

## D-80 — Centralizar Estoque/Consumo/Inventário na navegação (20/12/2026) — AUDITORIA CONCLUÍDA, AGUARDANDO APROVAÇÃO

- **Contexto:** o titular quer um único item "Estoque" no menu lateral, com
  Posição, Movimentações, Consumo e Inventário como áreas internas — sem
  reconstruir módulos, sem mudar rotas/permissões/banco.
- **Auditoria:** o menu lateral é `layout.tsx` com 7 listas por perfil
  (`OPERATION/TECH/REQUESTER/BUYER/STOCK/CLEANING/RECEPTION`); hoje
  Estoque/Consumo/Inventário aparecem como itens independentes com
  permissão própria por item. Rotas são irmãs com `PermissionGate` próprio
  (`/estoque` STOCK_VIEW, `/consumo` CONSUMPTION_VIEW, `/inventario[/:id]`
  INVENTORY_VIEW) e o backend já exige a mesma permissão por módulo — nada a
  fundir no servidor. `StockPage` já tem abas internas por `?tab=`
  (`position`/`movements`, componente `Tabs` compartilhado) — é o padrão a
  estender. Links internos apontam para as rotas atuais (dashboard por
  perfil, detalhe/relatórios de inventário); notificações do worker **não**
  linkam para os três módulos (verificado).
- **Pegadinha de permissão:** limpeza e recepção têm `consumption.view` mas
  **não** `stock.view` (0014); o item único "Estoque" precisa aparecer para
  quem tem qualquer uma das três permissões e pousar na primeira área
  permitida (consumo), senão o gate de `/estoque` barra quem só consome.
- **Estratégia de menor risco (proposta):** rotas e backend intocados;
  `StockSubNav` compartilhado (NavLinks no visual do `Tabs` atual) no topo de
  Estoque/Consumo/Inventário(+detalhe), itens filtrados por permissão;
  sidebar com item único `Estoque` (any-of + estado ativo para as três
  rotas); pouso de quem não tem `stock.view` redireciona para a primeira
  área permitida. Arquivos: `layout.tsx`, `router.tsx`, `lib/stock-nav.tsx`
  (novo), `pages/stock.tsx`, `pages/consumption.tsx`, `pages/inventory.tsx`.
- **Estado:** diagnóstico apresentado ao titular em 20/12/2026; implementação
  aguarda aprovação (Etapa 3 do roteiro). Sem migration.

## D-81 — Transformação SaaS multi-tenant: backup feito, plano aprovado como roteiro (26/12/2026) — PLANEJADO

- **Contexto:** titular decidiu transformar o Facil em SaaS vendável (centenas de empresas),
  com limpeza do banco para recomeçar do zero, isolamento total de dados por cliente,
  conformidade LGPD e identidade visual personalizável por empresa (logo, plano de fundo,
  capa, página de login) em Configurações › Geral — web e app mobile.
- **Diagnóstico:** sistema hoje é single-tenant (grep `tenant|company_id` em `src/` = 0);
  `settings` global com chaves `company.*` (0031) e branding estático em `branding/`.
- **Backup geral executado** em `D:\backups\facil-saas-20261226\` (D1 remoto/local, bundles
  git web+mobile, árvores de trabalho, APKs, manifesto com SHA-256; contém keystore — confidencial).
- **Decisão:** executar por fases F1–F8 de `memory/PLANO-SAAS.md` com testes cross-tenant como
  gate; tenant sempre derivado da sessão no servidor; **nenhum wipe de banco antes de restore
  testado + confirmação explícita de escopo**. Estado: PLANEJADO (código não alterado).
- **Escopo da limpeza (titular, 26/12/2026):** somente **depois do isolamento (F2)** estar
  validado — nenhum banco (local ou remoto) será limpo antes disso.
- **Modelo de dados SaaS (titular, 26/12/2026):** confirmado o modelo **compartilhado**
  (um D1, `company_id` em todas as tabelas de empresa, escopo derivado da sessão no servidor).
  Alternativa de tabela separada por empresa foi avaliada e rejeitada pelo custo/risco
  (migração replicada em N conjuntos, nomes dinâmicos, milhares de tabelas); a segurança de
  exclusão de uma companhia será garantida por prévia de impacto + exportação prévia +
  confirmação + auditoria, com `DELETE` filtrado por `company_id`.
- **Marca CorpServices é de tenant, não do produto (titular, 28/12/2026):** a CorpServices é
  **cliente** do sistema — sua marca (círculo “Corp”, fundo/capa atuais em `branding/`) fica
  vinculada **somente** à empresa `corpservices` (branding por tenant da F4) e **nunca** aparece
  para outros clientes. O padrão global de todos os tenants sem branding cadastrado é a nova
  identidade do produto Facil (arquivos do titular em `D:\identidade-facil`).
- **Substituição da identidade padrão (titular, 28/12/2026):** os arquivos estáticos processados
  atuais (`src/client/public/branding/*.webp/png` — marca CorpServices) serão **substituídos**
  pelos derivados da nova identidade Facil, **mantendo os mesmos nomes** (`logo.webp`,
  `logo-dark.webp`, `logo-mark*.webp`, `favicon.png`, `apple-touch-icon.png`, `icon-192/512*.png`,
  `login-bg.webp`, `cover*.webp`) para `BRANDING_DEFAULTS` e o fallback da F4 continuarem servindo
  a marca nova sem mudança de contrato. Os originais CorpServices em `branding/` **não são
  apagados**: ficam como fonte do tenant `corpservices`, que só os exibe se cadastrá-los em
  Configurações › Identidade Visual da própria empresa. Splash do web (`#boot-splash` no
  `index.html`, hoje com `logo-dark.webp` + spinner laranja) passa a usar a animação SVG nova
  do titular (a versão antiga em `D:\identidade-facil\facil-logo-animada.svg` será substituída
  pelo titular antes da aplicação — não usar o arquivo atual).
- **Logo personalizável da empresa contratante onde o cliente aparece; Facil nos demais lugares
  (titular, 28/12/2026):** cada empresa do SaaS pode cadastrar a **própria logotipo** em
  Configurações › Identidade Visual; quando cadastrada, ela substitui a marca nos pontos visíveis
  do cliente — logotipo do menu lateral (claro/escuro e símbolo recolhido), login e capa do
  dashboard. A marca **Facil** permanece como identidade do produto nos demais pontos: favicon/
  ícones PWA, loader/splash, ícone do app mobile, rodapé/versão e créditos. Sem logo cadastrada,
  vale o padrão global (marca Facil). O campo de favicon por empresa sai da personalização
  (fica o do produto), conforme a decisão de identidade em duas camadas já registrada.
- **Identidade visual do produto Facil (titular, 28/12/2026):** criar identidade **própria do
  produto** (não mais a marca CorpServices como padrão): símbolo geométrico **“F”** construído de
  trilhos/chaves (leitura facilities/operacional), wordmark “Facil” + descritor discreto
  “Gestão de Facilities”; paleta **teal petróleo + slate** (`#0f766e` primária do produto, slate
  800/900 de apoio, superfícies claras) com **laranja apenas como acento raro** (ex.: alerta),
  nunca como cor da marca — o ponto laranja do logo Corp sai do padrão. Entregáveis:
  logo completo claro/escuro, símbolo isolado (menu recolhido/PWA/app), favicon + apple-touch +
  ícones 192/512 maskable, splash simples, capa/fundo padrão do produto e tokens documentados
  (cores/fontes próximas às já usadas, sem webfont pesada). A marca CorpServices vira apenas o
  tenant-piloto `corpservices` (seu branding por empresa é delas); os defaults globais passam a
  ser a marca Facil substituindo os processados em `src/client/public/branding/` e o ícone do app
  mobile. Desenho em `docs/IDENTIDADE-FACIL.md`; execução como fase própria após aprovação visual.
- **Identidade visual em duas camadas (titular, 28/12/2026):** o **Facil** passa a ter identidade
  visual própria e fixa como produto — logotipo do produto, favicon, nome do app e demais assets
  estáticos (`BRANDING_DEFAULTS` em `src/shared/branding.ts`) servem como padrão para **todos** os
  clientes e não são removidos. Por empresa (SaaS), o cliente personaliza somente: logotipo que
  aparece no menu dele, papel de parede da página de login, capa/template do cabeçalho do
  dashboard, nome de exibição, cor primária e tema. Todo o restante das configurações segue como
  identidade visual do Facil. Ajuste fino pendente: remover `favicon` do upload por empresa na
  seção de Identidade Visual (dentro da F6, sem redesenho).
- **Retenção/eliminação (titular, 26/12/2026):** cancelamento de assinatura **não** apaga dados
  de imediato — ciclo `active → suspended → janela de exportação → eliminação auditada →
  expiração dos backups por rotação datada`, com matriz de retenção por tipo de dado a validar
  com advogado/contador (planejamento, não parecer jurídico). Proteção contra vazamento
  entre empresas é tratada como defesa em profundidade na F2 (sessão→tenant, middleware de
  escopo, 404 anti-enumeração, R2 prefixado, filas tenant-aware e testes com 2 empresas).

## D-82 — SaaS/F1: schema multi-tenant aditivo executado (0.23.0, 26/12/2026)

- **Execução:** migration `0035_saas_tenants_foundation.sql` (aditiva, reversível
  conceitualmente por rollback de release; nenhum dado apagado). `companies` criada com a
  empresa padrão `cmp_corpservices` (slug `corpservices`); nome/CNPJ herdados das settings
  `company.*` existentes (fallback `CorpServices`). `company_id` nullable + backfill +
  índice `idx_<tabela>_company_id` em 42 tabelas de dados por empresa (inclui `users`,
  `roles`, `counters`, LGPD, suporte, catálogos editáveis por empresa e outboxes).
- **Settings:** reconstruída com PK composta `(company_id, key)`, preservando todas as
  linhas/valores; `key` mantida para os leitores legados (todos leem só por `key`).
  `company_id` entra **nullable** (mesma regra aditiva), mas com `DEFAULT
  'cmp_corpservices'`: a PK exige NOT NULL efetivo e os INSERTs legados (setup, PATCH de
  chave nova) passam a gravar na empresa padrão sem tocar rotas. Triggers de estoque de
  `0006` derrubados e recriados com o mesmo SQL após a reconstrução (evitar referência à
  tabela intermediária; escopo por empresa da subquery é F2).
- **Classificação (todas as tabelas de 0001..0034):** `permissions` = catalogo global da
  plataforma (sem coluna); 18 tabelas derivadas via FK sem coluna (`sessions`,
  `role_permissions`, `user_location_scopes`, `department_managers`, `consumption_items`,
  `inventory_items`/`counts`, `ticket_comments`, `work_order_events`/`checklist_items`,
  `support_messages`, itens de compras/recebimento, `asset_movements`, `notifications`) —
  escopo vem do pai sempre presente. Tabelas legadas remotas fora das migrations
  (`consents_full`, `consents_test`, 0 linhas) intocadas.
- **Único ajuste fora da migration:** `ON CONFLICT(company_id, key)` no upsert de
  `settings` do setup (`src/worker/routes/auth.ts`), exigido pela PK composta.
- **Não feito (fases seguintes):** NOT NULL em `company_id`, UNIQUEs compostos por
  empresa, isolamento de rotas/escopo de sessão (F2), usuários/sessões por tenant (F3),
  branding (F4). Contagens remotas pré=pós, 0 linhas fora da empresa padrão nas 43
  tabelas alteradas.

## D-83 — SaaS/F2: isolamento multi-tenant por sessão executado (0.24.0, 27/12/2026)

- **Execução:** migration `0036_tenant_scoping.sql` aditiva (12 comandos): `counters` com PK
  `(company_id, name)` preservando os contadores; `idx_attachments_request_key` único em
  `(company_id, entity_type, entity_id, request_key)` parcial; triggers de estoque lendo
  `stock.allow_negative` da empresa da linha (`settings.company_id = NEW.company_id`).
- **Isolamento:** `src/worker/tenant.ts` (`DEFAULT_COMPANY_ID`, `tenantId`, `companyOfContext`,
  `tenantInsertStatement`, `tenantUpdateStatement`) e `AuthUser.companyId` (de `users.company_id`);
  toda rota/helper escopa leitura/escrita por `company_id` da sessão; detalhe/update/delete de
  outra empresa → 404; filhas filtradas via JOIN/EXISTS com o pai; fluxos públicos resolvem a
  empresa pela linha/token ou caem em `cmp_corpservices`; anexos R2 novos com chave
  `t/{company_id}/...`; settings, `/api/auth/me`, dashboard, relatórios, contadores, auditoria e
  outboxes por empresa; `outbox-consumer.ts` permanece global (exceção documentada).
- **Testes:** nova suíte `tests/30-tenant-isolation.spec.ts` (8 cenários: listas, detalhe 404,
  criações gravam `company_id`, update/delete 404, anexos D1/R2, settings/me, dashboard/relatórios,
  contadores e triggers por empresa) + ajustes em `14-support-attachments` e
  `29-saas-foundation`; suíte completa 32 arquivos / **237/237** testes verdes.
- **Limites aceitos:** UNIQUEs globais existentes permanecem (ex.: `tickets.code`, `units.code`,
  `products.sku`, `users.email`) — colisão de código/SKU entre empresas pode retornar 500 até a
  F3; `company_id` ainda nullable; dados de negócio intocados (nenhum wipe).
- **Publicação:** backup remoto pré-0036 em `D:\backups\facil-saas-20261227\facil-remote-pre-0036.sql` (57.659.631 bytes, SHA-256 `DEB91835…A711`) + contagens 62 tabelas pré=pós
  (0 diffs); migration local/remota aplicada (`d1_migrations` id 36); sign 244 arquivos tree
  `bc2200d5…`; `verify` OK; deploy Worker `9a1b8b16-bfd5-4cff-a171-933d362281ec`; `/build-info.json`
  0.24.0; `/api/health` ok; smoke anônimo `/api/tickets` 401; tag `v0.24.0`. Próxima: **F3**
  (auth/provisão por tenant).

## D-84 — SaaS/F3: endurecimento multi-tenant, provisão e super-admin de plataforma (0.25.0, 28/12/2026)

- **Migration `0037_tenant_hardening.sql`** (481 comandos no remoto, idêntica local): `company_id`
  NOT NULL nas 43 tabelas de tenant (42 da F1 + `settings`, cujo DEFAULT `cmp_corpservices`
  mantém INSERTs legados); UNIQUEs reconstruídos por empresa (código de chamado/OS, SKU, siglas,
  nomes, e-mails de suporte etc.); globais justificados preservados (`companies.slug`,
  `permissions.code`, `users.email`, `support_requests.token_hash`); `_bk_*` removidas; índices
  `idx_<tabela>_company_id` recriados; triggers de estoque recriados lendo a empresa da linha.
  Nenhum dado de negócio apagado ou mesclado.
- **Super-admin de plataforma:** `users.is_platform_admin` (0/1), empresa `cmp_platform`
  (slug `platform` reservado) e perfil `role_platform_admin`; conta criada fora de banda por
  `scripts/create-platform-admin.mjs` (sem credencial fixa em migration). `requireAuth` nega a
  conta de plataforma em toda rota de tenant (403 auditado como `tenant_access_denied`);
  `requirePlatformAdmin` exige `is_platform_admin=1` + `cmp_platform` + `platform_admin`, cobre
  `/api/platform/*` e audita negativas (`platform_access_denied`). A conta de plataforma não lê
  nem escreve dados de empresa cliente.
- **Provisão (`src/worker/provisioning.ts`, `POST /api/platform/companies`):** um `db.batch`
  transacional cria empresa pelo slug (idempotente: repetição devolve a existente com
  `created:false`, sem nova senha), clona `settings` sem segredos/identidade do titular, clona
  perfis/permissões com IDs novos, clona dados de referência (categorias, UOMs, tipos de local,
  bases legais, formas de pagamento), cria unidade `MATRIZ` + almoxarifado `ALM-01` e o primeiro
  admin com senha temporária e `must_change_password=1`; audita `company.provision` com o
  `company_id` da nova empresa.
- **Auditoria de joins auxiliares:** joins de usuário/local/categoria/produto/UOM/fornecedor
  correlacionados ao `company_id` do registro pai em ativos, documentos, chamados, OS, LGPD,
  relatórios, compras, consumo, inventário, estoque e biblioteca de documentos; joins sem risco
  (sessões, perfis, permissões, árvores já escopadas, itens filtrados pelo pai no WHERE)
  documentados como justificados.
- **Testes:** nova suíte `31-platform-provisioning.spec.ts` (5 cenários: bloqueio de plataforma em
  rotas de tenant + auditoria; negativa de usuário comum em `/api/platform`; provisão completa,
  idempotente e isolada com troca obrigatória de senha; rejeição de slug reservado/timezone/e-mail
  duplicado; `NOT NULL` e ausência de `_bk_*`) + ajustes em `02`, `18`, `29`, `30` (removido
  `setCounter`; mesmo código de chamado/OS/SKU em duas empresas sem colisão). Suíte completa
  33 arquivos / **243/243** verdes; lint/typecheck/check:api/build verdes.
- **Publicação:** backup pré-0037 em `D:\backups\facil-saas-20261228-pre-0037\` (remoto 57.659.977
  bytes SHA-256 `D8F790DB…468D`, local sqlite, bundle git; restore não testado); migration remota
  pré=pós (companies 1→2, roles 14→15, settings 22→25, users 13, tickets 6, OS 7, products 10,
  audit_log 711, `_bk_*` 0); sign 249 arquivos tree `ff9e7e3e…`; deploy Worker
  `51e35749-b649-4528-81a9-a91d3289bed2`; `/build-info.json` 0.25.0; `/api/health` ok; anônimo
  `/api/tickets` 401 e `/api/platform/companies` 401; commit `67454a0`, tag `v0.25.0` enviada.
- **Próxima:** **F4** (branding por empresa + login por slug). Wipe/L2–L3 só depois da F7 e com
  gates cumpridos (restore testado + confirmação do titular). F5 mobile (D:\f) intocado; F8
  billing fora; `users.email` segue único global.

## D-85 - SaaS/F4: identidade visual por empresa e login por slug (0.26.0, 28/12/2026)

- **Armazenamento:** chaves `brand.display_name`, `brand.primary_color`, `brand.logo_light`,
  `brand.logo_dark`, `brand.favicon`, `brand.login_background` e `brand.home_cover` no `settings`
  existente (por `company_id`), sem tabela nova; migration `0038_branding_settings.sql` aditiva
  semeia só chaves vazias para `cmp_corpservices` e `cmp_platform`. Chave vazia/ausente = padrão
  estático atual (`/branding/*`); `company.*` (PDFs) e `ui.theme` (aparência) permanecem separados.
- **Upload (servidor):** `POST /api/settings/branding/:slot` e `DELETE .../:slot` exigem
  `settings.manage` do tenant; formato detectado pela assinatura binária (PNG/JPG/WebP; favicon
  aceita ICO/PNG), teto por slot (1 MB logos, 256 KB favicon, 5 MB fundo/capa), nome gerado pelo
  servidor `t/{company_id}/branding/{slot}-{hash}.{ext}`; HTML/SVG e extensão/MIME mentindo são
  rejeitados; R2 + settings + auditoria (`settings.branding.upload`/`delete`) na mesma operação,
  objeto antigo removido e rollback do R2 se o banco falhar.
- **Leitura:** `/api/settings` e `/api/auth/me` devolvem `branding` resolvido (URLs versionadas
  `/branding-asset/{company_id}/{slot}-{hash}.{ext}` ou padrão); `/branding-asset/...` é rota
  pública fora de `/api/*` (cache imutável) com padrão de nome obrigatório; `homeCoverMobile`
  acompanha a capa customizada. Cliente consome marca da sessão com fallback byte a byte
  (`brand.tsx`, `session.tsx`, `login.tsx`, `dashboard.tsx`; CSS vars de cor + favicon).
- **Endpoint público:** `GET /api/branding/public?slug=` devolve só apresentação (allowlist: slug,
  nome, cor e URLs de imagem), sem settings/PII; slug inválido ou inexistente responde o mesmo 404
  (`Empresa não encontrada.`); limite de 60 req/min por isolate/IP. Login web resolve empresa por
  `?empresa=<slug>`.
- **UI:** Configurações › Geral › Identidade Visual (`src/client/pages/settings-branding.tsx`) —
  nome (≤80), cor `#rrggbb` e os 5 slots com pré-visualização, envio e remoção; catálogo de
  settings recebeu as chaves `brand.*` na seção `identidade` (não aparecem no editor genérico).
- **Testes:** nova suíte `32-branding.spec.ts` (8 cenários) + ajustes de contagem em `08` (24
  chaves) e `29` (22→24); 34 arquivos / **251/251** verdes; lint/typecheck/check:api 77×194/build
  verdes; sign 255 arquivos tree `8e70ebfa…`; `verify` OK.
- **Publicação:** backup pré-0038 em `D:\backups\facil-saas-20261228-pre-0038\` (remoto 57.668.312
  bytes SHA-256 `B2D1D51E…F1351`, local sqlite 1.798.144 bytes, bundle git 40.436.860 bytes;
  restore não testado); migration local e remota aplicadas (remoto pré migrations 37/settings 25/
  brand_rows 0 → pós migrations 38/settings 39/brand_rows 14/companies 2); deploy Worker
  `f392a43f-7abe-4bf0-a4f4-876079dc7113`; `/build-info.json` 0.26.0; `/api/health` ok; anônimo
  `/api/tickets` 401 e `/api/settings` 401; público por slug OK, slug inexistente 404 uniforme,
  asset com nome forjado/traversal 404; commit `23fdc9a`, tag `v0.26.0` enviada.
- **Escopo mobile:** `D:\f` não foi alterado nesta release — servidor/web apenas; `AppMeta` do app
  segue `{companyName, timezone, theme}` e a marca por empresa no app fica para a **F5**. Wipe/L2–L3
  seguem após F7/gates; `users.email` segue único global; F8 billing fora.

## D-86 - SaaS/F6: ciclo de vida da empresa — suspensão e exportação LGPD (0.28.0, 30/12/2026)

- **Escopo:** rotinas de plataforma do desligamento, sem migration e sem apagar dados:
  `PATCH /api/platform/companies/:id/status` (`active`/`suspended`) e
  `GET /api/platform/companies/:id/export` (ZIP somente-leitura), em
  `src/worker/routes/platform.ts`. A empresa de plataforma (`cmp_platform`) não pode ser
  suspensa nem exportada (400); empresa inexistente 404; tenant comum 403 auditado
  (`platform_access_denied`); anônimo 401.
- **Suspensão:** grava `companies.status='suspended'`, apaga as sessões da empresa
  (`DELETE FROM sessions` por `company_id`) e audita `company.suspend`/`company.resume`
  na empresa de plataforma. `src/worker/auth.ts` (`resolveUser`) bloqueia sessão de empresa
  suspensa (exceto conta de plataforma). `src/worker/routes/auth.ts` (login) checa o status
  DEPOIS de validar a senha (senha errada segue 401), responde 403 `FORBIDDEN` com mensagem
  de empresa suspensa e audita `auth/login_company_suspended`. Nenhum dado é apagado ou
  alterado; reativar devolve o acesso (sessões antigas continuam inválidas).
- **Exportação:** `src/worker/company-export.ts` (`exportCompanyArchive`) monta ZIP *stored*
  com `manifest.json` (produto, data, empresa, `tableCounts`, anexos, R2 e exclusões),
  `data/<tabela>.json` das **43 tabelas com `company_id`** e das **16 tabelas-filhas**
  (subconsulta pelo pai, nunca JOIN solto), binários de anexos D1/R2 em
  `attachments/<id>-<nome>` e demais objetos R2 do tenant (`t/{company_id}/`) em
  `r2/<chave>`. Exclui `sessions`, tabelas globais (`permissions`, `companies`,
  `d1_migrations`), `attachments.content` e os hashes de senha de `users`; `settings` com
  chave `secret` do catálogo saem com `value: ""` e `redacted: true`. Cada chamada grava
  `company.export` (slug, tabelas, anexos, r2, bytes) na empresa de plataforma. Única
  exceção documentada à regra D-84 (plataforma não lê dados de tenant).
- **ZIP compartilhado:** `buildZip`/`crc32` extraídos de `document-library.ts` para
  `src/worker/zip.ts` (mesmo formato; `document-library.ts` só importa o helper).
- **Favicon:** sai da personalização por empresa (`src/shared/branding.ts`,
  `src/worker/branding.ts`, `src/worker/routes/branding.ts`, `src/client/lib/brand.tsx`,
  `src/client/lib/session.tsx`, `src/client/pages/login.tsx`,
  `src/client/pages/settings-branding.tsx`); o favicon é sempre o do produto Facil.
  Valor antigo `brand.favicon` em `settings` é ignorado (chave órfã inofensiva, sem
  migration); ICO não é mais aceito em slot algum.
- **Documentação:** `docs/RETENCAO-LGPD.md` (matriz de retenção com prazos **a validar com
  advogado/contador**, ciclo `active -> suspended -> exportação -> eliminação -> rotação de
  backups`, exclusões da exportação, exceção do export pela plataforma; snapshot JURBR
  2026-10-21 sem vigência certificada, sem parecer jurídico) e `docs/RIPD-MODELO.md`
  (estrutura-modelo sem dados). Eliminação definitiva (wipe) fica para a F7.
- **Testes:** nova suíte `tests/33-company-lifecycle.spec.ts` (suspensão/reativação e
  exportação/isolamento entre duas empresas, contagens contra o banco, anexos D1/R2,
  redação de segredo, ausência de hashes de senha, auditoria); `tests/30-tenant-isolation`
  limpa os módulos LGPD da empresa B; `tests/32-branding` ajustado para favicon fora da
  personalização. `npm run check`: **35 arquivos / 254 testes verdes**.
- **Publicação:** `npm run deploy` (sign 263 arquivos, tree `f54a4035608488f7e9269eeccf544a67b8f7721e8fa1f2428998226c9e43175d`,
  Worker `b2d451c2-33b9-4c38-8198-5b9b5b80064e`); `/build-info.json` 0.28.0; `/api/health` ok;
  anônimo `/api/tickets` 401 e `/api/platform/companies` 401; D1 remoto somente-leitura:
  companies 2, users 13, tickets 9, settings 39, audit_log 987, migrations 38 (sem migration
  nova; nenhum dado apagado); commit `27871e9`, tag `v0.28.0`.
- **APK 0.4.17:** artefato EAS baixado e auditado (package `com.corpservices.facil`,
  versionName 0.4.17, versionCode 26, apenas arm64-v8a, assinado v2 com a keystore definitiva
  `8E:1A...85:BD`) e publicado em `downloads/facil-tecnico.apk` no bucket `facil-attachments`
  (31.565.227 bytes, SHA-256
  `FFA5656E86CD82B0AEA9FF590D8CF71CF9B67F4286FBC0DCF227C503D1D3061B`, idêntico ao objeto
  público conferido por download).
- **Fora desta release:** F7 (wipe), F5 (mobile branding), F8 (billing), revisão jurídica
  independente dos prazos, DPA assinado, exportação iniciada pelo próprio cliente.

## D-87 - SaaS/F7: corte definitivo em produção executado (30/12/2026) - EXECUTADO

- **Backup final:** `D:\backups\facil-f7-20261230\` — `d1-remoto-pre-f7.sql` (129.817.195
  bytes, SHA-256 `7BE7F4C2503E2B76AED751230BA5C5EA67481AC6F637030D566DDCE79366B86F`), 19
  objetos do R2 `facil-attachments` baixados em `r2/<key>` (inventário em
  `r2-inventory-pre.json`, hashes em `r2-download-manifest.json`), `MANIFEST.txt` com
  contagens pré-wipe das 67 tabelas. `downloads/facil-tecnico.apk` não foi baixado nem
  apagado (mantido vivo, APK 0.4.18, 31.567.051 bytes).
- **Conta real de plataforma:** criada por `scripts/create-platform-admin.mjs --remote`
  (script original falhou no `spawnSync npx.cmd` no Windows; cópia temporária executando o
  `wrangler.js` via `process.execPath` fez a criação, sem alterar o repo). `cmp_platform`,
  `allanestq@gmail.com` ("Allan Lima (Plataforma)"), `usr_b601121b-7be4-400e-b93f-e57960df6cf5`,
  perfil `role_platform_admin`, `is_platform_admin=1`, `must_change_password=1`. Senha
  temporária gravada apenas em `D:\backups\facil-f7-20261230\platform-admin-temp-password.txt`
  (uso único; nunca registrada em memória/log).
- **Keep-list do wipe (D1 remoto):** `companies` 2 (`cmp_corpservices`, `cmp_platform`);
  `permissions` 69; `roles` 15; `role_permissions` 312; `settings` 39 (`brand.*` zeradas em
  ambas as empresas; `company.*`/`mail.*` da CorpServices mantidas; `cmp_platform` com
  `company.name`/`company.timezone`); `users` 3 — 2 admins CorpServices (`jallanluiz@gmail.com`
  id `127bae6c-f3ec-474a-85f7-6442bb747868` e `admsis@corpservices.com.br` id
  `862592f9-48c5-4b48-9ba8-6684e459bdf4`, ambos `role_admin`, `unit_id`/`department_id` NULL)
  + conta de plataforma; `d1_migrations` 38. Apagados: todas as tabelas operacionais/LGPD
  (43 `COMPANY_TABLES` + 16 `CHILD_TABLES` de `company-export.ts`), `sessions`, `audit_log`,
  `counters`, `notifications`, `email_outbox`, `integration_outbox` e as 5 tabelas avulsas
  de teste em produção (`consents_full`, `consents_test`, `data_subjects_test`,
  `legal_bases_test`, `test_table`).
- **`user_intake`:** apagada com segurança — criada sob demanda no primeiro intake por
  `INSERT OR IGNORE` em `src/worker/routes/intake.ts` (linhas 72-88).
- **Reseed mínimo CorpServices:** não existe seed isolado exportado em `provisioning.ts`
  (só `provisionCompany`/`findCompanyBySlug`/`listCompanies`); os dados de referência foram
  copiados para tabelas temporárias `_f7_*`, restaurados das mesmas linhas e as temporárias
  removidas: 1 unidade `MATRIZ` (`54633973-4c13-4ed3-b779-6d6eb51149d5`, "Corpservices Group
  - Matriz"), 1 local `ALM-01` "Almoxarifado Central" (`0aba1d29-46f2-4541-8246-23855aed24d0`,
  tipo `almoxarifado`, path "Almoxarifado Central"), `legal_bases` 10, `location_types` 11,
  `uoms` 12, `ticket_categories` 8, `product_categories` 9 (hierarquia preservada),
  `asset_categories` 9, `payment_methods` 6. `cmp_platform` sem dados operacionais. Sem
  função exportada de seed isolada, o reseed foi SQL direto documentado (`f7-02-restore.sql`).
- **R2:** 19 objetos apagados por chave via `wrangler r2 object delete --remote`
  (`r2-delete-log.json`, 0 falhas); bucket confirmado com 1 objeto apenas
  (`downloads/facil-tecnico.apk`, 31.567.051 bytes).
- **Verificação pós-wipe (somente leitura):** 67 tabelas, 15 não-zero (companies 2, users 3,
  permissions 69, roles 15, role_permissions 312, settings 39, estrutura reseminada;
  `d1_migrations` 38 fora da contagem das 67); `platform_admins=1`, admins CorpServices=2;
  `orphan updated_by=0`; `/api/health` 200 release 0.28.0; `/build-info.json` 0.28.0;
  anônimo `/api/tickets` 401 e `/api/platform/companies` 401; GET público
  `/downloads/facil-tecnico.apk` 200 `Content-Length` 31567051 e SHA-256
  `46BC2BBFB88E349797065BD95345F05E177180C4C23D961E7A2B53266B630436` (local = remoto);
  `git status` web sem arquivos rastreados alterados (`ux-shots/` intocado). Sem migration,
  sem deploy, zero mudança de código de produto.
- **Não validado:** login real em produção dos usuários mantidos e da conta de plataforma
  (senha temporária não usada nesta sessão); restore do backup de 30/12 (só o backup de
  26/12 teve restore testado); prazos legais com advogado/contador.
- **Desvios da keep-list:** nenhum item da keep-list foi perdido; `consents_full`,
  `consents_test`, `data_subjects_test`, `legal_bases_test` e `test_table` (tabelas avulsas
  de teste em produção, fora das migrations) foram apagadas por não integrarem o produto.

## D-88 - Painel Plataforma: sistema web desktop separado (30/12/2026) - DESENHO APROVADO, NÃO CONSTRUÍDO

- **Definição (adendo do titular, 30/12/2026):** o painel de administração da plataforma
  (D-87/F7 e seção 8 do plano SaaS) NÃO é aplicativo mobile. É um **sistema web para
  desktop**, projeto e deploy próprios, fora do site Facil, com layout desktop-first (telas
  largas, tabelas de empresas, teclado/mouse), acessado apenas pelo navegador no PC. PWA
  instalável é opcional como atalho. APK, app nativo e qualquer relação com o repo mobile
  `D:\f` estão FORA.
- **Acesso:** Cloudflare Access (código por e-mail) + login de plataforma.
- **Escopo por versão:** v1 — empresas, suspender, exportar, saúde; v2 — métricas Cloudflare;
  anti-bot por último (decisão do titular).
- **Ordem na fila pós-F7:** somente depois de (1) F5 restante (cache/fila do app por
  empresa+usuário + commit da árvore mobile) e (2) eliminação de empresa (endpoint de
  plataforma com prévia de impacto + confirmação + auditoria). Registrar em `TODO.md` como
  fase nova; não construir nesta sessão.

## D-89 — Eliminação definitiva de empresa cliente (0.29.0, 30/12/2026) - EXECUTADO

- **Contexto:** item 2 da fila pós-F7; fecha o ciclo LGPD `active → suspended →
  exportação → eliminação` (PLANO-SAAS §8.2/§8.4; `docs/RETENCAO-LGPD.md` §5.2). Sem
  migration (schema 0038/38 migrations mantidas) e sem tocar em dados de produção.
- **Portão de segurança (o que foi decidido):** eliminação **somente por ação explícita
  do super-admin** (`requirePlatformAdmin`), nunca automática e nunca por job/expiração.
  Duas rotas: `GET /api/platform/companies/:id/deletion-preview` (somente-leitura) e
  `DELETE /api/platform/companies/:id`. Guardas em ordem, sem apagar nada antes de todas
  passarem: empresa existe (404) e não é `cmp_platform` (400); `companies.status =
  'suspended'` (409 — exige suspender antes; empresa ativa nunca é eliminada direto);
  `confirmSlug` = slug da empresa e `confirmPhrase` = `ELIMINAR` (400); `expectedTotalRows`
  recalculado no servidor e igual ao enviado (409 com `currentTotalRows` — protege contra
  mudança entre prévia e ato, inclusive corrida). A prévia devolve `tableCounts` (43
  tabelas com `company_id` + 16 filhas + `sessions`), `totalRows`, `attachmentCount`,
  `r2ObjectCount` (prefixo `t/{id}/` + `r2_key` de anexos da empresa, sem duplicar) e
  `generatedAt`, sem baixar binários.
- **Fonte única das tabelas:** `company-export.ts` passou a exportar `COMPANY_TABLES`,
  `CHILD_TABLES` e `listAllR2Keys`; a eliminação usa as MESMAS listas (exportação e
  eliminação não podem divergir). `src/worker/company-delete.ts` guarda a ordem de
  exclusão e uma checagem em carga (`assertDeletionPlan`) que exige cobertura exata das
  listas e 1 bind por filtro de filha.
- **Ordem de exclusão no D1 (um único `db.batch` atômico):** 16 filhas primeiro
  (`inventory_counts` antes de `inventory_items`; `purchase_receipt_items` antes de
  `purchase_order_items`/`purchase_quote_items`/`purchase_request_items`) → `sessions` via
  `users` → 43 tabelas com `company_id` das folhas para as raízes (`attachments`/`audit_log`/
  outboxes antes de `users`; `assets` antes de categorias/locais/departamentos/fornecedores;
  compras `receipts → awards → orders → quotes → requests`; `movements`/`stock`/
  `consumption_records`/`inventories` antes de `products`/`locations`/`users`; `work_orders`
  e `ticket_intake_events` antes de `tickets`; `settings` antes de `users`; `users` antes
  de `roles`/`departments`; `products` antes de `uoms`/`suppliers`/`product_categories`;
  `locations` antes de `units`/`location_types`) → `companies`. Nenhuma FK desativada.
  Validado em `tests/34-company-deletion.spec.ts` com empresa provisionada e dados reais
  (chamado, OS, comentário, anexo D1, anexo R2 legado, branding R2, produto, movimento de
  estoque, DPO) — tudo apagado com `foreign_keys` ativo.
- **R2 depois do D1, nunca antes:** chaves coletadas antes do batch (prefixo `t/{id}/` +
  `r2_key` de anexos R2 da empresa, inclusive chaves legadas fora do prefixo — nunca
  chaves de outra empresa); exclusão em lotes de 1000 com fallback por chave. Falha de R2
  não desfaz a eliminação já comitada e é contada em `r2Failed`, no JSON e na auditoria.
- **Auditoria sobrevive à eliminação:** `company.delete` gravado em `cmp_platform`
  (`info.companyId`), com `before` (slug, `trade_name`, `totalRows`, `tableCounts`) e
  `after` (`deleted`, `r2Deleted`, `r2Failed`); o `audit_log` da empresa eliminada é dado
  dela e sai na eliminação. Resposta 200: `{ deleted, company, deletedRows, r2Deleted,
  r2Failed }`.
- **Testes e publicação:** `tests/34-company-deletion.spec.ts` (6 cenários); `npm run
  check` 36 arquivos / 260 testes verdes (check:api 77×198); `npm run sign` 265 arquivos
  tree `ff157075c6078e1376e67a9aa71f6a524dcdbeaa103ee57d976037f3145bc6a3`; deploy Worker
  `327544f4-b84a-4588-9216-920975a59113`; produção `/build-info.json` 0.29.0 e
  `/api/health` 0.29.0 com o tree assinado; anônimo `deletion-preview` e `DELETE` 401;
  D1 remoto inalterado (companies 2, users 3, platform_admins 1, migrations 38); commit
  `c38ffb6`, tag `v0.29.0` no remoto.
- **Fora de escopo / não validado:** Painel Plataforma (item 3), F8 billing, anti-bot;
  eliminação real em produção não foi exercitada (restrição de segurança — coberta só
  pela suíte em D1 isolado); restore de backup não repetido; prazos legais seguem a
  validar com advogado/contador.

## D-90 — Painel Plataforma: decisões do titular de 30/12/2026 (acesso, 2FA e escopo v1) - APROVADO, NÃO INICIADO

- **Contexto:** complementa D-88 (painel é sistema web desktop separado, fora do site
  Facil) e substitui o desenho de acesso por Cloudflare Access/domínio próprio. As 3
  pendências técnicas da varredura de 30/12/2026 (script `create-platform-admin` no
  Windows, P-21, modelo DPA) foram fechadas antes de iniciar o painel (0.29.1).
- **(1) Hospedagem/acesso:** **sem domínio próprio e sem Cloudflare Access por enquanto**
  — o painel roda em endereço próprio `*.workers.dev`, separado do site Facil.
- **(2) Autenticação em 2 fatores:** login com a conta de plataforma (e-mail + senha)
  **mais** código de verificação (OTP de 6 dígitos) enviado por e-mail via Gmail SMTP (já
  configurado no sistema), restrito a allowlist do(s) e-mail(s) autorizado(s) do titular.
  Requisitos de segurança registrados para a implementação: OTP armazenado só como hash,
  expiração de 5–10 min, máximo de 5 tentativas, rate limit por IP e por e-mail, cookie de
  sessão `HttpOnly`/`Secure`/`SameSite=Strict` de curta duração e `deny-by-default` em
  todas as rotas do painel.
- **(3) Escopo v1 aprovado pelo titular:** lista de empresas clientes (sem misturar
  `cmp_platform` como cliente), criar empresa, suspender/reativar, prévia + exportar ZIP,
  prévia + eliminar definitivo, saúde do sistema (versão, status, nº de empresas) e
  trilha de auditoria das ações da plataforma. Métricas de uso/consumo ficam para v2;
  anti-bot segue por último (item 5 da fila).
- **(4) Ordem mantida:** as 3 pendências técnicas foram fechadas antes de iniciar o
  painel. O painel **não** foi construído nesta sessão — é a próxima etapa.

## D-91 — Execução do Painel Plataforma v1 e Release 0.30.0 (30/12/2026) - EXECUTADO

- **(a) `GET /api/platform/audit` (0.30.0, `src/worker/routes/platform.ts`):** rota
  restrita a `cmp_platform` para o painel externo não expor auditoria de clientes:
  `WHERE company_id = 'cmp_platform'` fixo no servidor, `companyId`/`company_id` na query
  → 400, allowlist `limit` (1..100, padrão 50), `offset`, `action` e `entityId`; resposta
  `{ items, total, limit, offset }` com campos reais de `audit_log`. `check:api` passou a
  77 caminhos × 199 rotas (rota server-only, consumida pelo painel).
- **(b) BFF no Worker do próprio painel:** projeto separado
  `D:\DEV\Opencode\FacilPainel` (Worker `facil-painel`, `*.workers.dev` próprio, KV
  `PANEL_KV`, `FACIL_BASE_URL` para o Facil). O token Bearer da conta de plataforma é
  obtido no login (`mobile: true`) e guardado **apenas** no KV do servidor (challenge
  `otp:<id>` e sessão `sess:<sha256(token)>`) — nunca no navegador/localStorage. Sessão do
  painel em cookie `facil_panel_session` opaco, `HttpOnly`/`Secure`/`SameSite=Strict`, TTL
  2h; logout apaga a sessão no KV e chama logout do Facil (best-effort, timeout 5s).
  Mutações autenticadas exigem `X-Requested-With: XMLHttpRequest` e Origin same-origin;
  GET (ex.: export ZIP) só exige a sessão.
- **(c) OTP de 6 dígitos por Gmail SMTP restrito a `allanestq@gmail.com` (allowlist em
  `vars.PANEL_ALLOWED_EMAILS`):** CSPRNG, hash SHA-256 de `${challengeId}:${code}:pepper`
  (`PANEL_OTP_PEPPER` secret), TTL 10 min no KV + checagem de `expiresAt`, máximo 5
  tentativas (5ª apaga o challenge), comparação em tempo constante, uso único, cooldown de
  60s e teto de 3 envios/15 min por e-mail, rate limit de 20 tentativas/15 min por IP
  (só `CF-Connecting-IP`) sobre as rotas de auth, código nunca exibido na resposta (só no
  e-mail). Sem `PANEL_SMTP_PASS`/`PANEL_SMTP_USER` → 503 `PANEL_MAIL_NOT_CONFIGURED` antes
  de gerar challenge. Login com `mustChangePassword` guarda token temporário em
  `prepw:<pendingId>` (TTL 10 min), exige troca de senha na tela do painel e reloga com a
  nova senha antes do OTP (política real do Facil: mínimo 10 caracteres, diferente da
  atual, sem conter o e-mail).
- **(d) Sem domínio próprio e sem Cloudflare Access:** painel em `*.workers.dev` próprio
  (`https://facil-painel.cf-pilot-disposable.workers.dev`), desktop-first, headers CSP
  restritiva/HSTS/nosniff/DENY/no-referrer/`X-Robots-Tag: noindex`/`no-store` em API.
- **(e) Separação estrutural de `cmp_platform`:** o BFF filtra `platformCompanyId` das
  listas (`clients` vs `platformCompany`), o overview conta apenas clientes, o BFF recusa
  `DELETE` de `cmp_platform` com 400 antes de chamar o Facil, e a UI não oferece
  suspender/eliminar para a operação interna.
- **(f) Correção do cron do outbox (0.30.0):** `src/worker/index.ts` `scheduled` filtrava
  `event.cron === "outbox-consumer"`, mas o gatilho configurado em `wrangler.jsonc` é
  `*/5 * * * *` — o cron nunca chamava `runOutboxConsumer`; agora qualquer disparo
  `scheduled` processa o outbox (consumidor pula sem chaves). Também corrigido o `.run()`
  ausente nas três atualizações de status do `integration_outbox` em `outbox-consumer.ts`
  (o status não persistia). Teste `tests/35-platform-audit-and-cron.spec.ts` chama o
  handler `scheduled` real com `event.cron = "*/5 * * * *"`.
- **Testes e publicação:** Facil 0.30.0 — `npm run check` 37 arquivos / 264 testes verdes,
  sign 267 arquivos tree
  `0636f94cc7860713c4908d53109806af8f878ddb854f0f00d5b5b0b780d8fbb4`, Worker
  `58c839c0-8d57-49cf-844c-4e4ff317c16e`, commit `6355c97`, tag `v0.30.0` no remoto; D1
  remoto inalterado (companies 2, users 3, platform_admins 1, migrations 38). Painel —
  `npm run check` (typecheck + lint + 10 testes) verde, build Vite ok, Worker
  `b4c8b82a-8243-492b-abc5-b7337a301584`, KV `33d693d3244a4907aa62d0910b7579e4`,
  `PANEL_OTP_PEPPER` configurado, commit local `63923c9` (sem remote).
- **Pendente do titular / não validado:** configurar `PANEL_SMTP_PASS` (senha de app do
  Gmail) com `npx wrangler secret put PANEL_SMTP_PASS` em `D:\DEV\Opencode\FacilPainel` e
  fazer o 1º login/OTP real (troca da senha temporária da conta de plataforma); até lá o
  login responde `503 PANEL_MAIL_NOT_CONFIGURED`. Envio real de OTP e login completo em
  produção não exercitados. `PANEL_SMTP_PASS` deliberadamente NÃO configurado nesta sessão.

## D-92 — Pacote 0.31.0: limpeza da CorpServices, Administrador editável, provisão mínima e assistente inicial (30/12/2026) - EXECUTADO

- **Causa raiz do bug "LGPD - Base legal" (confirmada em produção):** `permissions` tinha 69
  linhas e ZERO `legal.*` (migration 0024 aplicada por script manual parcial em 24/10); a FK
  `role_permissions.permission_code → permissions(code)` recusava gravar `legal.view`/
  `legal.manage`; somado a isso, `PUT /api/users/roles/:id/permissions` devolvia 409 para
  `role.code === 'admin'` e `PATCH /roles/:id` bloqueava o admin. Decisão do titular:
  reconciliar o catálogo, dar 100% das permissões ao Administrador e **permitir editá-lo**.
- **Migration 0039 (`0039_legal_permissions_reconcile.sql`):** aditiva/idempotente —
  `INSERT OR IGNORE` das duas permissões `legal.*` e `INSERT OR IGNORE ... SELECT r.id, p.code
  FROM roles r CROSS JOIN permissions p WHERE r.code='admin' AND r.company_id <> 'cmp_platform'`.
- **Guarda mínima do Administrador:** `PUT /roles/:id/permissions` exige que o array do
  `admin` inclua `users.permissions` (400 caso contrário) para não trancar a administração;
  `PATCH /roles/:id` permite nome/descrição do admin, recusa `isActive: false` e qualquer
  `code` diferente de `admin` (400). Demais perfis seguem a regra de autoridade.
- **Limpeza dirigida da CorpServices (decisão do titular):** manter somente Configurações
  Gerais (`company.*`, valores intactos), Identidade Visual (`brand.*` válidos, sem
  `brand.favicon`), os 2 admins existentes e o perfil `role_admin` (71 permissões). Removidos:
  demais settings (`mail.*`, `stock.*`, `consumption.*`, `inventory.*`, `purchases.*`,
  `ui.theme`, `attachments.max_bytes`), os 13 perfis extras e os cadastros mestres/estrutura
  (`units`, `locations`, `location_types`, `ticket_categories`, `product_categories`,
  `asset_categories`, `uoms`, `payment_methods`, `departments`). **Mantidos** `legal_bases`
  (10 — referência legal do módulo LGPD, não configuração da empresa; decisão do primário
  informada ao titular) e `cmp_platform` (intocada). `setup.completed_at` não existe na
  CorpServices → o assistente inicial aparece no 1º login pós-deploy.
- **Configurações enxuta:** `settings.tsx` mostra somente cartões Geral, Identidade Visual
  (nova seção própria) e Usuários; as demais páginas/rotas/endpoints continuam existindo por
  URL direta (nada foi apagado do produto).
- **Provisão mínima (`provisioning.ts`):** empresa nova nasce com `companies` + 8 chaves
  `company.*` + UM perfil `admin` ("Administrador do sistema") com as 71 permissões +
  1º admin com troca obrigatória; sem perfis extras, estrutura, categorias, UOMs, formas de
  pagamento ou bases legais. Resposta mantém `company`, `created`, `temporaryPassword`,
  `admin`, `ids` (Painel externo compatível; `unitId`/`warehouseId` = `null`). Trigger de
  estoque já usa `COALESCE(..., 'false')`, seguro sem a linha `stock.allow_negative`.
- **Assistente de primeira configuração:** flag única por empresa `setup.completed_at`
  (fora do `SETTINGS_CATALOG`), exposta como `AppInfo.initialSetupRequired` em
  `/api/auth/login` e `/api/auth/me`; `POST /api/settings/complete-initial-setup`
  (`requirePermission(settings.manage)`) grava `INSERT OR IGNORE` (idempotente e imutável) e
  audita `initial_setup.complete`. Rota `/configuracao-inicial` em 3 passos: (1) dados da
  companhia pelo mesmo `PATCH /api/settings` da Geral; (2) unidade inicial opcional
  (`POST /api/structure/units`); (3) perfis sugeridos opcionais desmarcados (`solicitante`,
  `tecnico`, `comprador`; 409 existente é ignorado com aviso) + concluir. `AppShell`
  redireciona somente admin (`settings.manage`) e somente enquanto a flag for true, depois de
  `mustChangePassword`; página concluída não reabre o fluxo.
- **Ordem de publicação e dados:** backup em `D:\backups\facil-saas-20261230-pre-0039\`
  (dump 175.740 bytes SHA-256 `3F0FB7B7C064A5206F76EB1179AEE40325A6A148C89CEF4931DBDACCF8EEC98A`,
  contagens pré, `company.*` pré, lista de usuários); migration local + `npm run check`
  (38 arquivos / 267 testes verdes); sign 273 arquivos tree
  `d34564ff8fda0236e5977907c0fa88f6d54497c0be07bfab628e52a0fdbf3568`; migration remota
  (permissions 69→71, migrations 39); deploy Worker
  `e7fb4a0e-c24e-44c4-a74a-72484689f428`; limpeza dirigida (pré-checagem: 2 admins esperados,
  zero dados operacionais; 318 linhas alteradas) e pós-verificação (`company.*` idênticos
  byte a byte, 14 settings restantes, `role_admin` 1/71, 2 usuários, mestres/estrutura 0,
  `legal_bases` 10, `cmp_platform` intacta). Produção 0.31.0 (`/build-info.json` tree
  `d34564ff…`, `/api/health` 200, anônimos 401, APK 200).
- **Nota de roteiro:** `legal_bases` mantidos da CorpServices (referência legal do módulo);
  o assistente inicial vai aparecer no 1º login web da CorpServices e o titular deve concluí-lo.
- **Não validado:** interação real em navegador de produção (wizard e nova tela de
  Configurações), login real pós-0.31.0 e clique real admin nas permissões — só testes
  automatizados em D1 isolado.

## D-93 — Correção de escopo: Configurações completa restaurada/reorganizada, limpeza é só de DADOS (30/12/2026) - PUBLICADA (0.31.2)

- **Erro de escopo da 0.31.0 (reconhecido pelo titular):** D-92 interpretou "limpar
  configurações/campos" como retirada de cartões/abas da tela Configurações. O titular
  esclareceu que pediu apenas limpeza de dados em campos específicos, não remoção de UI.
- **Correção (0.31.2, publicada em 30/12/2026 após verificação local completa e autorização do titular):**
  `src/client/pages/settings.tsx` restaurado da versão pré-0.31.0 (`5d52041`, todos os
  componentes internos e campos preservados) e reorganizado apenas na moldura: grupos
  "Dados e aparência da empresa", "Parâmetros operacionais" e "Módulos, cadastros e
  relatórios" (8 seções + 7 atalhos originais, via `components/settings/settings-groups.ts`,
  `SettingsOverview`, `SettingsSectionNav`). `GET /api/settings` projeta o `SETTINGS_CATALOG`
  completo (27 chaves) com defaults de runtime (`CATALOG_DEFAULT_VALUE`) para chaves sem
  linha no banco, somente leitura (sem gravar); `PATCH` segue inserindo a linha quando
  ausente. Nenhum dado de produção foi restaurado.
- **Regra permanente registrada em `memory/AGENTS.md`:** "limpeza é só de DADOS, nunca de
  UI" — nunca remover campos/módulos/cartões sem pedido explícito e literal do titular.
- **Contenção cumprida e liberada:** durante a preparação, produção permaneceu em 0.31.1 sem
  sign/deploy/tag/push; após auditoria local aprovada e autorização explícita do titular, a
  0.31.2 foi assinada (tree `3735758eb87a66f0fcef4065e377f6fa5141fac31789c066515e1d47dd013795`),
  publicada (Worker `0c551694-f1d5-4bff-ac0c-ad05b7c2fe77`), commitada (`ff1966c`) e tagueada
  (`v0.31.2`), com contagens D1 pré = pós (banco intocado, sem migration).

## D-94 - Pacote de UI 0.31.3 aprovado em duas etapas pelo titular: Configurações limpa, menu 56px com orelha, logo do cliente no recolhido e recomendação das duas logos (30/12/2026) - PUBLICADA

- **Aprovação em 2 etapas:** primeiro pacote de 5 pontos visuais; depois dois adendos do
  titular (logo do cliente no menu recolhido; orientação das duas logos com fallback seguro
  nos dois temas).
- **Configurações sem cabeçalho externo nem chips:** `<PageHeader title="Configurações"
  description="Regras do sistema...">` externo removido (raiz de `SettingsPage` devolve só o
  corpo); `SettingsSectionNav` (barra de chips entre categorias) removido e arquivo apagado;
  cada seção vira tela própria limpa com título + "Voltar" (sem `description`). Visão geral
  mantém 3 grupos/15 cartões (8 seções + 7 módulos) sem a etiqueta "abre tela"; textos que
  prometiam "nome exibido" ajustados.
- **`company.name` sai da UI e da edição, sem apagar o dado no banco:** removido da topbar,
  do rodapé lateral, do `SETTINGS_CATALOG` (`GET /api/settings` projeta 26 chaves) e do Passo 1
  do wizard (campo "Nome exibido"); o valor continua gravado/lido internamente
  (loadAppSettings/branding/documentos/provisionamento/setup) e no banco.
- **Menu lateral 56px com orelha externa:** recolhido = 56px com aba saliente à direita
  (`.facil-sidebar-ear`, 26×46, 24px para fora, seta `→`, `aria-label="Expandir menu
  lateral"`); aberto (256px) mantém botão no cabeçalho com seta `←` (`rotate-180`); ícones
  centralizados; rodapé só com a versão.
- **Logo do cliente no recolhido (e nos dois temas):** `resolveEffectiveLogo(branding, dark,
  compact)` em `src/client/lib/logo-resolver.ts` — se a empresa personalizou QUALQUER logo, o
  shell usa a marca do próprio cliente nas duas superfícies (claro e Noturno, aberto e
  recolhido); o símbolo/marca padrão do produto Facil só aparece quando nada foi
  personalizado. `LogoMark` usa `object-fit: contain` no slot 36×32.
- **Orientação das duas logos em Identidade Visual:** banner "Cadastre os dois tipos de logo:
  tema claro e tema escuro.", hints reforçados, aviso âmbar do slot faltante (informativo) e
  status real de personalização via `branding` resolvido; campo `brand.display_name`
  ("Nome de exibição") MANTIDO por decisão expressa do titular.
- **Publicação (30/12/2026):** `npm run sign` 279 arquivos tree
  `87a1269927291f81e726e47445df357575c8e0202a3fd6430476c0ad1a17f0a7`; `npm run verify` OK;
  `npm run build`; `wrangler deploy` Worker `7fa12ec9-d1c1-4705-bc23-f3e34513e0cb`; provas de
  CSS/JS novos baixados da produção (True), 401 anônimos, contagens D1 pré = pós (banco
  intocado, sem migration). Commit `8fa244d`, tag `v0.31.3` enviada. Testes: 41 arquivos / 280
  testes verdes; 101 asserções Playwright locais. **NÃO VALIDADO:** clique real do titular no
  navegador após Ctrl+F5.

## D-95 - Logo do menu aberto e logo do menu fechado: dois uploads separados na Identidade Visual (0.31.6, 30/12/2026) - PUBLICADA

- **Decisão do titular (por voz, em adendos):** a personalizacao white-label e feita pelo proprio
  cliente e precisa de DOIS arquivos separados de logomarca: (1) a logo do menu ABERTO —
  campos "Logo do menu aberto (tema claro)" e "Logo do menu aberto (tema escuro)" — e (2) a logo
  do menu FECHADO — novo campo "Logo do menu fechado" —, exibida dentro do menu recolhido.
  A mesma logo comprimida no menu fechado foi explicitamente rejeitada ("nao e isso que eu pedi").
  Os exemplos 16:9 e 1:1 foram apenas ilustrativos: NENHUMA proporcao e imposta; cada arquivo e
  exibido inteiro (`object-fit: contain`) na proporcao natural da marca. Formato comum de imagem:
  PNG, JPG ou WebP ate 1 MB — nao e arquivo `.ico` e nada e chamado de "icone" nos rotulos.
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
  escuro" — a logo do menu fechado passa a ter variante por tema. Identidade Visual fica com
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
  estao com o tempo de bloqueio correndo — bloqueados por excesso de tentativas de login e/ou porque
  esqueceram credenciais. Eles tem duas ferramentas: a primeira e zerar o contador e liberar para
  tentar mais uma vez; a segunda e redefinir a senha/credenciais porque esqueceu. Um cliente NAO pode
  ter essa funcao de liberacao de tempo — so eu tenho essa ferramenta de zerar contador de tempo. E
  eu so libero o contador de tempo para usuarios administradores, o cliente direto. Redefinicao de
  senha e outra coisa: meus clientes ja tem dentro do sistema redefinicao de senha dos seus usuarios
  [comuns]; no caso eu, como dono do SaaS, preciso poder resetar a senha desses USUARIOS
  ADMINISTRADORES."
- **Contador de seguranca mantido:** 10 falhas/15 min no login do Facil e 3 envios/15 min + cooldown
  60s de OTP do painel (`reserveOtpSend` intacto) — nao removido, nao afrouxado. O desbloqueio nao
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
  mesma tecnica da rota interna `POST /api/users/:id/reset-password` — senha temporaria
  `Fl-` + `randomToken(9)` (12 chars base64url), `hashPassword`, `must_change_password = 1`,
  `UPDATE ... WHERE id = ? AND company_id = ?`, `DELETE FROM sessions WHERE user_id = ?` e, no mesmo
  batch, o marco `login_throttle_reset` (para o temporario funcionar na hora mesmo com o admin
  bloqueado) + auditoria `user.reset_password` + resumo `user.password.reset` em `cmp_platform`.
  A senha temporaria e exibida UMA vez no modal do painel ("Copiar senha") para o titular entregar
  pessoalmente pelo canal seguro dele; nunca vai para auditoria, trilha local (`log:unblock-events`),
  log ou e-mail; funciona sem SMTP configurado.
- **Busca de administrador (`GET /api/platform/security/find-admin?email=`):** so `r.code = 'admin'`
  de empresas clientes (`cmp_platform` nunca), exato ou parcial com `%`/`_`/`\` escapados no LIKE e
  parametros sempre bindados, termo 3..200 chars, LIMIT 20, read-only — para quem esqueceu a senha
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
  `dangerouslySetInnerHTML` — passa na CSP) + a **chave em blocos com "Copiar chave"** (para quem
  esta no celular usar "+" -> "Inserir chave de configuracao") + campo do codigo de 6 digitos.
  Confirmar com o 1o codigo (`enroll-totp`) grava `totp:config` ativo e ja abre a sessao. O segredo
  ativo nunca mais sai numa resposta; `login-start` com config ativo devolve so `stage: "totp"`.
- **Seguranca reforcada e limites preservados:** 5 tentativas por desafio (4 erros 401, 5o esgota
  -> 429 `TOO_MANY_ATTEMPTS` e desafio apagado); desafio TTL 10 min e uso unico; **anti-replay**
  (`lastAcceptedStep`): codigo do mesmo passo de 30s ou anterior e rechacado (`401 TOTP_REPLAYED`,
  consumindo tentativa); janela ±1 passo (relogio levemente fora). `rateLimitAuthIp` (20/15 min) e
  `reserveOtpSend` (3 envios/15 min + cooldown 60s, agora para o e-mail de recuperacao) intactos —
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
  selo "F" em CSS, codigo em mono grande, aviso de seguranca, rodape) — **sem imagens externas e
  sem nenhum link `<a href>`**; `mime.ts` monta `multipart/alternative` com `text/plain` e
  `text/html` em base64 UTF-8 (76 colunas por CRLF), `From: Painel Facil <lima.atecnica@gmail.com>`
  (endereco autenticado do proprio Gmail -> SPF/DKIM/DMARC nativos), `Subject` encoded-word UTF-8
  base64, `Date` UTC, `Message-ID`, CRLF em tudo e dot-stuffing; `smtpDeliver` envia e termina com
  `\r\n.\r\n`. **Honestidade:** o visual e o multipart bem formado ajudam a credibilidade, mas
  quem mais evita spam e a autenticacao nativa do remetente Gmail; nao ha garantia de 100% de
  entrega na caixa de entrada — so testes reais no Gmail do titular confirmam (item no TODO).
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
  momento) — impressao de moldagem, nao mudanca de layout.
- **Correcao imediata (Painel 1.2.1):** redacao da tela de ativacao reescrita
  desktop-first ("escaneie o QR com o app do celular" com o Painel aberto no PC);
  a chave copiavel permanece so como alternativa manual se o QR nao escanear.
- **Excecao inerente registrada:** mencionar "celular" apenas como aplicativo
  autenticador (TOTP vive num app de telefone por natureza, com o Painel no PC) —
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
  proximo passo dele; se o codigo dele for recusado, a recuperacao por e-mail (320) continua
  disponivel na tela do autenticador. Fase 2 (comunicacao) nao iniciada.
