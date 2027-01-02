# Changelog

Todas as alterações relevantes do Facil são registradas aqui. O projeto segue o
versionamento descrito em `docs/VERSIONAMENTO.md`.

## [0.37.0] - 2027-01-02

**Ficha técnica por categoria no Patrimônio — campos técnicos estruturados (facilities e TI), com modelos prontos e validação transacional (publicada em 02/01/2027 após aprovação do titular)**

- **Migration aditiva `0044_asset_spec_fields.sql`:** `asset_spec_fields` (`id, company_id, category_id, key, label, type text|number|select|date, unit, required, options_json, sort_order, is_active, created_at/updated_at`, UNIQUE `(company_id, category_id, key)`) e `asset_spec_values` (`id, company_id, asset_id, field_id, value_text, value_number, value_date, updated_at`, UNIQUE `(asset_id, field_id)`), com FKs `ON DELETE CASCADE` e índices `(company_id, category_id, sort_order)`, `(company_id, asset_id)` e `(company_id, field_id)` (+ `idx_*_company_id`).
- **Modelos prontos (`src/shared/assets.ts`):** `ASSET_SPEC_TEMPLATES` com ar-condicionado, bomba, bebedouro, refrigeração, elevador, gerador, computador, monitor, periféricos, impressora e energia-nobreak (keys snake_case ASCII, labels pt-BR, tipos/opções/unidades/obrigatórios).
- **Endpoints (`src/worker/routes/asset-specs.ts` + helpers em `src/worker/asset-specs.ts`):** `GET /api/assets/categories/:id/spec-fields` (`assets.view`; `?includeInactive=1`), `POST` (`assets.manage`; `key` gerada por slug único), `PATCH /api/assets/spec-fields/:fieldId` (key/type imutáveis → 400; desativar preserva valores), `POST .../spec-fields/apply-template` (cria só chaves ausentes; idempotente; `{created, skipped}`); categoria/campo de outra empresa → 404.
- **Cadastro do ativo (`src/worker/routes/assets.ts`):** `assetBody.specValues` validado na mesma transação (campo pertence à categoria/empresa; number finito, select ∈ options, date ISO válida, texto ≤500; obrigatórios ativos exigidos na criação e na edição mesclada; vazio/null remove a linha; troca de categoria limpa valores antigos). Respostas criar/editar/detalhe/lista incluem `specs` (ativos sempre; inativos só no detalhe com valor); auditoria create/update com mapa labels→valores; filtro de lista `specFieldId`+`specValue` (match exato por tipo; 400 para campo/valor inválido).
- **Ciclo de vida da empresa:** `asset_spec_fields` e `asset_spec_values` incluídos em `COMPANY_TABLES` (exportação) e na ordem segura de exclusão (`asset_spec_values` → `assets` → `asset_spec_fields` → `asset_categories`).
- **Interface (`src/client/components/asset-specs.tsx` + `src/client/pages/assets.tsx`):** ação "Campos técnicos" por categoria (criar/editar/desativar/aplicar modelo), select de modelo em "Nova categoria", seção dinâmica "Informações técnicas" no criar/editar (troca de categoria não carrega valores de outra), grade label→valor (+unidade) no detalhe e resumo das 3 primeiras specs ativas na lista.
- **Testes:** nova `tests/48-asset-spec-fields.spec.ts` (7 casos: gates/CRUD/isolamento 404, modelos idempotentes em 2 empresas, obrigatoriedade sem linha parcial e validações, edição mesclada preservando campo desativado, filtro por spec, ativos de TI genéricos, exportação/eliminação com as tabelas novas) + listas de tabelas ajustadas em 29/31/33/34 e `resetDatabase`. Suíte Facil verde (50 arquivos / 345 testes). Painel Plataforma 1.7.1 (correção das iniciais do avatar) publicado em seguida. Funcionalidade nova: sobe o **minor**.

## [0.36.0] - 2027-01-01

**Configurações do Painel da Plataforma: e-mail da plataforma e troca da própria senha do operador (publicada em 01/01/2027 após aprovação do titular; sem migration)**

- **`src/worker/routes/platform-mail-settings.ts` (novo):** `GET /api/platform/mail-settings` (owner/admin; resumo efetivo sem segredos com `enabled`, `provider`, `from`, `fromName`, `smtpUser`, `smtpHost`, `smtpPort` e booleanos `passwordConfigured`/`apiKeyConfigured`) e `PATCH` (só Owner; grava `mail.enabled`, `mail.provider`, `mail.from`, `mail.from_name`, `mail.smtp_user`, `mail.smtp_host`, `mail.smtp_port`, `mail.gmail_app_password` e `mail.api_key` de `cmp_platform` na tabela `settings`; campo de segredo em branco mantém o segredo atual; resposta e auditoria `platform.mail_settings.updated` em `cmp_platform` sem valores secretos).
- **`src/worker/routes/platform-me.ts` (novo):** `POST /api/platform/me/change-password` (operador da plataforma logado) valida a senha atual contra o hash (errada → 401), aplica a política de senha do login (mínimo 10, diferente da atual, não derivada do e-mail), atualiza o hash, revoga as OUTRAS sessões do Facil do operador, audita `me.change_password` em `cmp_platform` sem senhas.
- **`src/worker/routes/platform.ts`:** monta `/mail-settings` e `/me` sob o `requirePlatformAdmin` existente.
- **`src/worker/mailer.ts`:** `readMailConfig` e `readPlatformMailConfig` passam a ler `mail.from_name`, `mail.smtp_user`, `mail.smtp_host` e `mail.smtp_port`; em `cmp_platform` as chaves de `settings` têm prioridade campo a campo sobre o env `PLATFORM_MAIL_*` (sem settings, o env é usado integralmente).
- **Testes:** nova `tests/47-platform-settings-and-password.spec.ts` (4 casos: GET sem segredos e gates por papel; PATCH Owner grava e preserva segredo em branco com auditoria sem valores; PATCH admin/support/reader 403; troca de senha com senha atual errada 401, revogação das outras sessões e auditoria sem senhas). Suíte Facil verde (49 arquivos / 338 testes). Painel Plataforma 1.7.0 publicado em seguida. Funcionalidade nova: sobe o **minor**.

## [0.35.1] - 2027-01-01

**Correção de conteúdo dos e-mails do canal `platform_*` (entregabilidade): assuntos enxutos e corpo curto com no máximo um link (publicada em 01/01/2027 após aprovação do titular; sem migration)**

- **`src/worker/platform-support-mail.ts`:** assunto padronizado `[Facil] FAC-<ano>-<seq> — <evento>` (sem código `SUP-`, emoji ou palavras de urgência/marketing); corpo de texto puro com `Protocolo:` em linha própria, descrição curta do evento, no máximo **um** link de retorno (`/comunicacao/:id` no Painel para a equipe, `/ajuda/:id` no Facil para o admin), assinatura mínima `Equipe Facil`, sem markdown e sem copiar a mensagem do cliente.
- **`src/worker/routes/support.ts` + `src/worker/routes/platform-support.ts`:** rótulos de evento padronizados (`novo chamado`, `nova mensagem do cliente`, `nova resposta [com anexo]`, `chamado encerrado pelo cliente`, `aguardando sua resposta`, `chamado resolvido`, `chamado encerrado`, `chamado reaberto`, `chamado em atendimento`).
- **`tests/46-platform-support-ajustes.spec.ts`:** asserts de assunto `[Facil] FAC-… — evento` (sem `SUP-`), protocolo em linha própria, exatamente 1 URL, sem `**` e sem conteúdo da mensagem do cliente.
- **List-Unsubscribe:** não incluído nesta rodada (o mailer atual não possui padrão de headers customizados em `smtp.ts`/Resend/Brevo/relay; nenhum mecanismo novo foi inventado). Sem migration; Painel Plataforma 1.6.0 (chat no padrão Facil, anexo via BFF, polling robusto) publicado em seguida. Correção de conteúdo: sobe o **patch**.

## [0.35.0] - 2027-01-01

**Ajustes pós-teste da Fase 2 (D-104): atualização automática no Painel, anexo enviado pela equipe, cancelamento pelo admin cliente, e-mails por movimentação com config própria da plataforma (publicada em 01/01/2027 após aprovação do titular)**

- **Migration aditiva `0043_platform_support_cancel.sql`:** `cancel_reason`, `cancelled_by`, `cancelled_at` em `support_requests` + índice. Encerramento pelo admin cliente (`POST /api/support/requests/:id/cancel`, só `audience='platform'`): antes da 1ª resposta pública justificativa opcional; depois dela, obrigatória (≥10 caracteres → 400); efeito `platform_status='closed'`, `status='resolved'`, `archived_at`, auditoria na empresa e em `cmp_platform` (`platform.support.closed_by_client`, motivo em `reason`), e-mail à equipe; reabrir pelo Painel limpa `cancel_*`.
- **E-mails por movimentação (kinds `platform_operator_notify` e `platform_customer_notify`):** criação, mensagem pública do cliente (responsável ou todos, sem copiar a mensagem), resposta pública da equipe, transições visíveis (`in_progress`/reaberto, `waiting_customer`, `resolved`, `closed`) e cancelamento pelo cliente. Nota interna, `waiting_internal`, prioridade/categoria/atribuição sem mudança visível não geram e-mail. Corpo curto com protocolo `FAC-...`, empresa e link (Painel `/comunicacao/:id` / Facil `/ajuda/:id`).
- **Config de e-mail da plataforma (`src/worker/mailer.ts`):** kinds `platform_*` entregam pela config `mail.*` de `cmp_platform`; se ausente/desabilitada, usam env/segredos do Worker `PLATFORM_MAIL_ENABLED`, `PLATFORM_MAIL_PROVIDER`, `PLATFORM_MAIL_FROM`, `PLATFORM_MAIL_FROM_NAME`, `PLATFORM_MAIL_API_KEY`, `PLATFORM_MAIL_SMTP_USER`, `PLATFORM_MAIL_SMTP_PASS`, `PLATFORM_MAIL_SMTP_HOST`, `PLATFORM_MAIL_SMTP_PORT`, `PLATFORM_MAIL_RELAY_URL`, `PLATFORM_MAIL_RELAY_SECRET` (nomes no README; segredos só em env/secret). Outbox e retry do tenant ignoram todos os kinds `platform_*`.
- **Anexo enviado pela equipe:** `POST /api/platform/support/requests/:id/attachments` (owner/admin/support; reader 403) reutiliza validação/limites do suporte, grava no R2 do tenant, cria mensagem pública (nota interna sem anexo nesta rodada), audita `platform.support.attachment_upload` sem nome de arquivo e notifica o solicitante; BFF do Painel faz proxy multipart com sessão+CSRF.
- **Painel/Comunicação sem refresh manual:** fila a cada 15s e detalhe a cada 12s (aba visível, refetch silencioso preservando filtros, rascunho e scroll) e Visão Geral a cada 30s; banner "reconectando" do chat do Facil só após 4s de desconexão real com aba visível.
- **Testes:** nova `tests/46-platform-support-ajustes.spec.ts` (cancelamento, e-mails por evento, config da plataforma settings × env, outbox invisível, upload staff) + testes de polling/anexo no Painel; suíte Facil verde (48 arquivos / 334 testes). Painel Plataforma 1.5.0 publicado em seguida. Funcionalidade nova: sobe o **minor**.

## [0.34.0] - 2026-12-31

**Fase 2 (D-104): Central de Comunicação equipe ↔ clientes — canal "Suporte Facil" (cliente → plataforma) sobre o suporte existente, com protocolo único, SLA, pasta Arquivados e resposta/nota interna no Painel (publicada em 31/12/2026 após aprovação do titular)**

- **Migrations aditivas `0041_platform_support_fase2.sql` + `0042_platform_support_protocol_archive.sql`:** em `support_requests` entram `subject`, `audience` (`company|platform`), `priority` (`p0..p3`), `category` (taxonomia controlada), `assignee_id`, `platform_status`, `first_response_at`, `sla_due_first_response_at`, `sla_due_resolution_at`, `waiting_started_at`, `waiting_seconds`, `protocol` (`FAC-<ano>-<seq6>`, índice único parcial) e `archived_at`; em `support_messages`, `visibility` (`public|internal`). Linhas antigas viram `company`; status legado sincronizado.
- **Abertura (`POST /api/support/platform-requests`):** só administrador da empresa (`roleCode='admin'`; 403 para demais papéis, 401 anônimo); identidade da sessão; limite 5 abertos; prioridade por categoria (INC-01/SEG-01 P0; ACE-01/02/03 P1; resto P2); protocolo global via contador em `cmp_platform`; SLA em minutos úteis (seg–sex 08:00–18:00 America/Sao_Paulo, pausa em `waiting_customer`); operadores da plataforma notificados por `email_outbox` com kind dedicado `platform_operator_notify` (fora da aba E-mails/retry do tenant).
- **Facil `/ajuda`:** aba extra "Suporte Facil" só para admin (resumo Abertos/Em atendimento/Pendentes, lista com protocolo, Histórico de arquivados somente leitura, criação de chamado e conversa reaproveitando `ChatThread`/`MessageComposer`/tempo real). Fila interna (`/api/support/queue`) exclui `audience='platform'`; `/api/support/my` separa ativos × `?archived=1` (só admin); token público `/track/*` responde 404 para chamados da plataforma; notas internas nunca chegam ao tenant (API, anexos, e-mail ou broadcast).
- **Painel (`/api/platform/support/*` + `/comunicacao`):** fila por situação (Abertos/Pendentes/Em atendimento/Arquivados) com contagens, busca por código/protocolo/assunto/solicitante, detalhe com conversa pública × nota interna, templates, status/prioridade/categoria/responsável, "Assumir chamado", SLA, anexos com download seguro e ações rápidas reutilizando os endpoints existentes; `resolved/closed` grava `archived_at` (reabrir limpa); arquivado bloqueia resposta pública e mantém nota interna; busca global acha por protocolo; seção "Chamados da plataforma" na 360° e KPIs no overview.
- **Fuso/ano:** `buildCode` e `parseConsumptionRange` passam a usar o ano/mês de `America/Sao_Paulo` (evita virada adiantada de código e da janela padrão do relatório de consumo nas últimas horas de 31/12 no Brasil).
- **Testes:** nova `tests/45-platform-support-fase2.spec.ts` (16 casos: papéis, fila, isolação, protocolo global entre 2 empresas, arquivamento/reabertura, SLA com fim de semana, anexos cross-empresa, outbox do tenant, migration/backfill, overview/busca). Suíte completa verde (`npm run check`: 47 arquivos / 327 testes). Painel Plataforma 1.4.0 publicado em seguida. Funcionalidade nova: sobe o **minor**.

## [0.33.1] - 2026-12-31

**D-103 (urgente): link genérico do Facil nunca mostra marca de cliente antes do login; link personalizado `/acesso/<slug>` abre com a identidade do cliente (patch, publicada em 31/12/2026)**

- **Regra do titular:** o link sem complemento (`/`, `/login`) abre sempre com a identidade do produto Facil e faz login normal (qualquer empresa por e-mail+senha; após autenticar, a marca do tenant carrega via `/me`). O link **com complemento** (`/acesso/<slug>`, ex.: `/acesso/corpservices`) abre a mesma tela de login já com a identidade visual daquele cliente. O legado `?empresa=<slug>` NÃO conta mais como complemento: é ignorado na tela genérica, sem fetch de marca.
- **`GET /api/auth/setup-status` (público) — `src/worker/routes/auth.ts`:** devolve SEMPRE `companyName: null`, `theme: DEFAULT_THEME` (`classico`) e `branding: defaultBranding()` (produto); nunca lê `settings` nem chama `loadBranding` de tenant. Mantém só a contagem de usuários que define `needsSetup` (wizard de instalação intacto). Fecha o vazamento da CorpServices no login.
- **Boot web — `src/client/lib/session.tsx`:** `refresh()` não aplica mais nome/tema/branding de `setup-status` no estado `app`; em 401/erro, no estado anônimo e no `logout` o estado volta aos defaults do produto (`defaultApp()`), sem resíduo de marca de tenant; `applyBrandingDocument` pré-login recebe defaults.
- **Tela de login — `src/client/pages/login.tsx` + `src/client/app/router.tsx`:** nova rota `/acesso/:slug` renderiza a mesma `LoginPage` em modo tenant, resolvendo a marca pelo slug do path (`GET /api/branding/public?slug=`) e aplicando cor/logo/fundo/nome do cliente ANTES do login (slug inválido/inativo cai no login genérico Facil). `/login` não chama o endpoint nem aplica marca de tenant. Rodapé sem o fallback hardcoded "CorpServices Group": genérico exibe "Facil"; personalizado exibe o nome do cliente. SPA já servia `/acesso/*` pelo fallback `single-page-application`.
- **`GET /api/branding/public?slug=` mantido (allowlist) — `src/worker/routes/branding.ts`:** só empresa `active` + slug válido; inexistente/inativa/inválida → mesmo 404 ("Empresa não encontrada."), rate limit atual preservado; `Cache-Control: no-store`; devolve só `slug/displayName/primaryColor/logoLight/logoDark/loginBackground/homeCover*` com as URLs de mídia **assinadas com TTL curto (~30 min)**.
- **Assets do tenant protegidos — `src/worker/index.ts` + `src/worker/branding.ts`:** `/branding-asset/:companyId/:file` exige, ANTES de qualquer lookup no R2: (a) URL assinada válida `?exp=<unix>&sig=<hex>` (`sig = HMAC-SHA256(BRANDING_ASSET_URL_SECRET, "companyId/file/exp")`, comparação em tempo constante; expirada/adulterada → 401) ou (b) sessão válida (cookie web ou `Authorization: Bearer`, mesma resolução de `resolveUser`) do MESMO `companyId` → 200; sessão de outro tenant/plataforma → 404; sem nenhum → 401. Cache `private, max-age=31536000, immutable`. Segredo só em env `BRANDING_ASSET_URL_SECRET` (produção via `wrangler secret put`).
- **Payloads autenticados (`/api/auth/login`, `/api/auth/me`, `/api/settings`):** seguem com a marca do tenant e passam a emitir as URLs de mídia assinadas com TTL longo (~30 dias), mantendo os `<Image>` do app mobile funcionando sem header de auth; chaves gravadas em `settings` continuam `t/<company>/branding/...` (sem mudança de dados/migration).
- **Testes:** nova `tests/44-anonymous-branding.spec.ts` (setup-status só produto; pública allowlist com URLs curtas e 404 uniforme para inexistente/inativa/inválida; asset anônimo 401, assinatura adulterada/expirada/trocada 401, outro tenant 404, mesmo tenant cookie/Bearer 200, assinatura curta válida 200, `/me` com TTL longo e isolamento A/B); `32`/`41` atualizadas para URLs assinadas e isolamento público; `11` ajustada ao tema padrão do produto no `setup-status`. Suíte completa verde (`npm run check`). Playwright local em contexto limpo: `/login` anônimo = produto Facil (sem marca/asset do tenant), `/acesso/<slug>` anônimo = marca do cliente, pós-login = marca do tenant, logout = Facil; evidências em `D:\backups\verificacao-branding-anonimo-0.33.1\`. Sem migration; Painel Plataforma 1.3.0 intocado.

## [0.33.0] - 2026-12-31

**Fase 1 do Painel Plataforma (D-100/D-101): papéis de operador no servidor, equipe, Empresa 360°, busca global, overview e trava de empresa ativa (publicada em 31/12/2026)**

- **Migration `0040_platform_operator_roles.sql` (aditiva e idempotente):** cria em `cmp_platform` os papéis fixos `platform_owner`, `platform_admin`, `platform_support` e `platform_reader` (`INSERT OR IGNORE`) e promove a conta de plataforma existente `allanestq@gmail.com` de `platform_admin` para `platform_owner`.
- **Autorização por papel (`src/worker/auth.ts`):** `requirePlatformAdmin` passa a aceitar os quatro papéis fixos (`is_platform_admin=1` + `cmp_platform` + `roleCode` de staff) e o novo gate `requirePlatformRole(...codes)` nega com 403 gravando `platform_role_denied` na auditoria. Matriz server-side: GETs de plataforma = qualquer staff; criação/alteração de status/exportação de empresa e resets de segurança = owner+admin; eliminar empresa e toda a gestão de equipe = só owner; support/reader recebem 403 em qualquer mutação; tenant comum continua 403 em tudo de plataforma.
- **Trava D-101 (crítica):** `GET /api/platform/companies/:id/deletion-preview` e `DELETE /api/platform/companies/:id` com `status='active'` respondem 409 `COMPANY_ACTIVE_PROTECTED` ("Empresa ativa em uso não pode ser removida. Suspenda a empresa, exporte os dados e conclua a janela de desligamento antes de eliminar.") sem excluir nada; empresa `suspended` elimina pelo fluxo atual. `reason` obrigatório (1-200) em status, exportação (query `?reason=`) e eliminação (corpo), gravado na auditoria.
- **Equipe (`/api/platform/operators`, só Owner):** `GET` lista operadores de `cmp_platform`; `POST` cria operador (`platform_admin|platform_support|platform_reader`, aceita atalhos administrador/support/reader) com `is_platform_admin=1`, `must_change_password=1` e senha temporária `Pl-...` gerada no servidor e devolvida uma única vez (nunca em auditoria/log); e-mail duplicado 409; `PATCH /:id` troca papel e/ou ativa/desativa (desativar encerra sessões), proibido alterar/desativar o titular (`platform_owner`) e a própria conta; `POST /:id/reset-password` gera nova temporária e encerra sessões; tudo auditado em `cmp_platform` com ator individual.
- **Empresa 360° (`GET /api/platform/companies/:id/detail`):** só metadados (nunca conteúdo de chamado/OS/mensagem) - `company`, `users{total,active,admins}`, `lastLoginAt` (auditoria de login da empresa), `blockedNow` (reuso da janela de 15 min), `storage{attachmentsCount,bytes}`, `lifecycle` (auditoria recente da empresa em `cmp_platform`) e `lgpd` (eventos export/delete).
- **Busca global (`GET /api/platform/search?q=`) e overview (`GET /api/platform/overview`):** mínimo 2 caracteres, parâmetros bindados, LIKE com `%`/`_`/`\` escapados, LIMIT fixo; overview com contagens de empresas (total/ativas/suspensas/novas em 30d), usuários (total/ativos), bloqueados agora e armazenamento total.
- **Testes:** nova suíte `tests/43-platform-roles-fase1.spec.ts` (6 casos: migration idempotente, matriz owner/admin/support/reader por rota + tenant 403, trava D-101 com preview/DELETE 409 e dados intactos + fluxo suspensa até eliminar, 360° só metadados + busca escapada, equipe com senha temporária 1x fora da auditoria e proteções, overview); suítes 33/34 atualizadas para o `reason` obrigatório e o código `COMPANY_ACTIVE_PROTECTED`; suíte completa verde.
- **Painel Plataforma 1.3.0** (repo separado): sessão por operador com papel, TOTP por operador com migração transparente do titular, shell desktop fixo, Empresa 360°, Equipe, KPIs e busca global Ctrl+K.

## [0.32.0] - 2026-12-30

**Desbloqueios e resets auditados de segurança pela conta de plataforma, sem apagar auditoria (publicada em 30/12/2026)**

- **Decisão do titular:** o contador de segurança (10 falhas de login em 15 min) continua existindo e com os mesmos limites — não é removido nem afrouxado. Só o dono do SaaS (conta de plataforma) tem as ferramentas: ver **todos** os usuários de clientes com o tempo de bloqueio correndo, **zerar o tempo** (exclusivo de usuários administradores de empresa cliente, `roles.code = 'admin'`), **redefinir a senha** de administradores de cliente (usuários comuns o próprio admin do cliente redefine) e **buscar administrador por e-mail** para quem esqueceu a senha antes de bloquear. Cliente não recebe nenhuma dessas funções; toda ação gera registro auditável.
- **Contagem do bloqueio (`src/worker/routes/auth.ts`):** antes de contar as falhas, o login busca o último evento `login_throttle_reset` daquele e-mail na empresa dentro da janela (`SELECT MAX(created_at) ... created_at > ?`). O marco inicial efetivo da contagem vira o instante do reset quando ele é mais recente que o início da janela; as duas consultas iniciais (reset e falhas) rodam em paralelo e a contagem só é refeita quando houve reset. Nenhuma linha de `audit_log` é apagada; nenhuma gravação de `login_failed` muda; `LOGIN_MAX_FAILURES`/`LOGIN_WINDOW_MINUTES` (exportadas) seguem 10/15.
- **`POST /api/platform/security/reset-login-throttle` (`src/worker/routes/platform.ts`, sob `requirePlatformAdmin`):** body Zod `{ email, reason? }`. Busca usuário + `roles.code`: e-mail inexistente → 404; **não-admin → 403** ("O zeramento de tempo de bloqueio é restrito a usuários administradores da empresa.") sem gravar nada. Para admin grava num batch o `auth`/`login_throttle_reset` (`entityType: "email"`, ator da plataforma, `reason`, `after: { reason, resetAt }`) na empresa do usuário e o resumo `platform`/`login.throttle.reset` (`entityType: "user"`, `after: { email, targetCompanyId, reason }`) em `cmp_platform`. Responde 200 `{ ok: true, email, resetAt }`. Não apaga sessões nem linhas antigas.
- **Novo `GET /api/platform/security/blocked-logins`:** somente leitura; lê os eventos `auth` de `login_failed`/`login_throttle_reset` dos últimos 15 min (mais recentes primeiro, limite 5000) e agrega em memória por empresa+e-mail — o primeiro `login_throttle_reset` encontrado encerra a contagem do grupo; quem tem `failCount >= 10` está bloqueado agora. Completa em lotes de 100 e-mails com nome, empresa (`trade_name`/slug), perfil (`roleCode`, `isAdmin`) e última tentativa; exclui `cmp_platform` e perfis sem usuário correspondente. Devolve `{ items, windowMinutes: 15, generatedAt }` ordenado por `lastAttemptAt` desc (inclui não-admins na visão — a ação é que é restrita).
- **Novo `POST /api/platform/security/reset-user-password`:** mesma técnica de `POST /api/users/:id/reset-password` (`src/worker/routes/users.ts`): `temporary = 'Fl-' + randomToken(9)`, `hashPassword`, `must_change_password = 1`, `UPDATE ... WHERE id = ? AND company_id = ?`, `DELETE FROM sessions WHERE user_id = ?`, mais o marco `login_throttle_reset` (para o temporário funcionar na hora mesmo com o admin bloqueado) e auditoria `user.reset_password` na empresa do usuário + resumo `platform`/`user.password.reset` em `cmp_platform` — tudo num batch. Não-admin → 403; inexistente → 404. Responde 200 `{ ok: true, email, temporaryPassword, throttleReset: true }` — a senha temporária é exibida **uma vez** para o titular entregar pelo canal seguro dele; nunca vai para auditoria, e-mail ou log (não envia e-mail).
- **Novo `GET /api/platform/security/find-admin?email=`:** busca administradores (`roles.code = 'admin'`) de empresas clientes (`c.id <> 'cmp_platform'`) por e-mail exato ou parcial — `LOWER(u.email) = ?` ou `LIKE '%' || ? || '%' ESCAPE '\'` com `%`/`_`/`\` escapados, parâmetro sempre bindado, `LIMIT 20`, mínimo 3 caracteres (400); read-only; devolve `{ items: [{ id, email, name, isActive, companyName, companySlug, roleCode }] }`.
- **Testes (`tests/42-login-throttle-reset.spec.ts`, 9 casos):** 401 anônimo / 403 tenant sem desbloquear; 404 e-mail inexistente; não-admin → 403 no zerar tempo e continua bloqueado (nada gravado); fluxo real 10 falhas → 429 com senha correta → reset 200 → login 200 → 10 `login_failed` preservadas + 1 `login_throttle_reset` + 1 `login.throttle.reset` → 10 falhas novas voltam a bloquear (20 preservadas); isolamento entre empresas; `blocked-logins` com admin + não-admin bloqueados e empresa com 2 falhas fora da lista, `isAdmin`/`roleCode`/`companyName`/ordem, admin some após reset e não-admin permanece, anônimo 401/tenant 403; `reset-user-password` 401 anônimo / 403 tenant / 403 não-admin com senha antiga intacta / 404; admin bloqueado → temporária `Fl-...` → sessão antiga 401, `sessions` zeradas, login com temporária 200 `mustChangePassword: true`, senha antiga 401, nenhuma linha de `audit_log` contém a temporária, isolamento com o admin de B; `find-admin` só admins de clientes, nunca `cmp_platform`, curingas escapados, 400/401/403. Suíte completa: **44 arquivos / 303 testes verdes** + `check:api` OK.
- **Painel Plataforma 1.1.0** (repo separado `D:\DEV\Opencode\FacilPainel`): página "Acessos e bloqueios" com a lista automática de usuários bloqueados, "Zerar tempo" e "Redefinir senha" (só admins, com modal da senha temporária exibida uma vez e copiar), busca de administrador, contador de códigos do próprio painel, trilha KV local e recuperação do titular bloqueado fora do painel na tela de login (senha da plataforma contra o Facil, encerra o token temporário, só zera `rl:sent`/`rl:cooldown` de e-mail allowlistado, rate limit próprio 10/15 min, sem pular o OTP). Zero migrations, zero SQL de escrita em produção.

## [0.31.7] - 2026-12-30

**Quatro logos independentes: logo do menu fechado também com variante de tema claro e escuro (publicada em 30/12/2026)**

- **Decisão do titular (por voz):** o campo do menu fechado também precisa de variante por tema ("é preciso ter a opção de enviar a logo para o tema claro ou escuro"). Identidade Visual passa a ter **4 campos de logomarca independentes** (qualquer proporção, PNG/JPG/WebP até 1 MB, sem `.ico`): **"Logo do menu aberto (tema claro)"**, **"Logo do menu aberto (tema escuro)"**, **"Logo do menu fechado (tema claro)"** e **"Logo do menu fechado (tema escuro)"**.
- **Retrocompatibilidade reaproveitando o slot existente:** `logo-mark` (`brand.logo_mark`) passa a ser a variante **tema claro** do menu fechado (quem já subiu nesse slot da 0.31.6 não perde nada); novo slot `logo-mark-dark` (`brand.logo_mark_dark`, 1 MB, png/jpg/webp). `BRANDING_SLOT_IDS` com 6 slots na ordem `logo-light`, `logo-dark`, `logo-mark`, `logo-mark-dark`, `login-background`, `home-cover`; `BRANDING_DEFAULTS.logoMarkDark = "/branding/logo-mark-dark.webp"` (arquivo estático do produto existe); `BrandingInfo.logoMarkDark` (`PublicBrandingInfo` inalterado). `src/worker/branding.ts`: `BRANDING_SLOTS["logo-mark-dark"]`, `BRANDING_SETTING_KEYS` com `"brand.logo_mark_dark"`, `BRANDING_FILE_PATTERN` com `logo-mark-dark` antes de `logo-mark` (regex sem ambiguidade; a rota pública `/branding-asset/` serve os dois com HTTP 200) e `buildBranding` devolvendo `logoMarkDark`. Fora do `SETTINGS_CATALOG` (26 chaves intactas); sem migration.
- **Resolver (`src/client/lib/logo-resolver.ts`):** no menu fechado (`compact=true`) a prioridade é: (1) logo do menu fechado do **mesmo tema** (`logoMark` no claro / `logoMarkDark` no escuro); (2) logo do menu fechado do **outro tema** (quem subiu só uma variante não perde a marca nem cai no padrão do produto); (3) logo personalizada do menu aberto (quem ainda não subiu as do menu fechado — retrocompatível); (4) símbolo padrão do produto (`logo-mark-dark.webp`/`logo-mark.webp`). No menu aberto (`compact=false`) nada muda: só `logoLight`/`logoDark`, nunca as do menu fechado.
- **UI (`src/client/pages/settings-branding.tsx`):** os 4 cartões agrupados no topo, previews no fundo do tema correspondente (claro/escuro); banner "Logos para o menu aberto e para o menu fechado, nos temas claro e escuro" explicando os 4 campos, o fallback entre variantes e a troca na transição; aviso âmbar único listando os campos ainda vazios (só quando já há alguma logo personalizada, sem bloquear); status "Personalizado para esta empresa" + "Remover" reais via `branding` resolvido.
- **Testes:** `tests/32-branding.spec.ts` com 6 slots no loop (fixture `logo-mark-dark`), `DEFAULT_BRANDING_FIELDS.logoMarkDark` e novo teste de upload/resolução/rota pública (regex `logo-mark-dark-` sem confundir com `logo-mark-`)/isolação/remoção do `logo-mark-dark` (`.ico` 400); `tests/39-logo-resolver.spec.ts` com os cenários dos 4 campos (só `logoMark`, só `logoMarkDark`, 4 personalizados, duas do aberto sem as do fechado → fallback, nunca cruzar tema quando os dois do fechado existem); `tests/41-branding-whitelabel-isolation.spec.ts` com `logo-mark-dark` nas provas cross-tenant (A/B/C, C só defaults do produto, delete/upload forjado de B não toca A, R2 de A 200). Suíte completa: **43 arquivos / 294 testes verdes** + `check:api` OK.
- **Provas Playwright locais (D1+R2 isolados, porta 8796, `D:\backups\verificacao-quatro-logos-0.31.7\`):** **29 asserções verdes**, 0 erro de console. **4 uploads reais pela UI** (`setInputFiles` + "Enviar imagem") — AZUL 720×160 (`logo-light`), VERDE 720×160 (`logo-dark`), VERMELHA 240×200 (`logo-mark`), AMARELA 200×200 (`logo-mark-dark`) — todos 201, previews carregados, "Personalizado" + "Remover"; D1 local com 4 chaves distintas (`logo-light-3aa3211c2ee48828.png`, `logo-dark-ca581f8b7a8581b5.png`, `logo-mark-1671e1346935d849.png`, `logo-mark-dark-995987f59504644a.png`), 4 downloads `/branding-asset/...` 200 `image/png` com 4 SHA-256 diferentes (`validacao-4-slots.json`). **Tema claro:** aberto mostra a AZUL (`full opacity 1`, mark 0); fechado (56px + orelha) mostra a VERMELHA com `full opacity 0` e mark 1. **Tema escuro:** aberto mostra a VERDE; fechado mostra a AMARELA (`logo-mark-dark`, não a vermelha nem a azul) com `full opacity 0`; reabrir no escuro volta à VERDE. Screenshots abertos e conferidos: `tema-claro-aberto-azul.png`, `tema-claro-fechado-vermelho.png`, `tema-escuro-aberto-verde.png`, `tema-escuro-fechado-amarelo.png`, `4-cards-de-logo-identidade.png`. Sem migration, sem dados novos em produção; ajuste de personalização: sobe o **patch**.

## [0.31.6] - 2026-12-30

**Duas logos separadas de verdade: "Logo do menu aberto" e "Logo do menu fechado" (publicada em 30/12/2026)**

- **Decisão do titular (por voz):** são **dois arquivos separados** da logomarca do cliente — a versão principal exibida quando o menu lateral está **aberto** e uma segunda versão exibida quando o menu está **fechado**; a mesma logo comprimida no menu recolhido foi rejeitada. Os exemplos de proporção 16:9 e 1:1 foram apenas ilustrativos: **nenhuma proporção é imposta** — cada arquivo entra na proporção natural da marca e é exibido inteiro (`object-fit: contain`, sem cortar nem distorcer). Formatos de imagem comuns: **PNG, JPG ou WebP, até 1 MB** (não é `.ico` e nada é chamado de "ícone" na interface). Proporção livre mantida nos rótulos/hints/banner.
- **Novo slot `logo-mark` (sem migration):** `BRANDING_SLOT_IDS` agora tem 5 slots na ordem `logo-light`, `logo-dark`, `logo-mark`, `login-background`, `home-cover`; `BRANDING_DEFAULTS.logoMark = "/branding/logo-mark.webp"`; `BrandingInfo.logoMark` (o contrato público pré-login `PublicBrandingInfo` ficou inalterado). `src/worker/branding.ts`: `BRANDING_SLOTS["logo-mark"]` (`settingKey: "brand.logo_mark"`, 1 MB, png/jpg/webp), `BRANDING_SETTING_KEYS` com `"brand.logo_mark"`, `BRANDING_FILE_PATTERN` incluindo `logo-mark` (a rota pública `/branding-asset/:companyId/:file` serve o arquivo com HTTP 200) e `buildBranding` devolvendo `logoMark`. `brand.logo_mark` **não** entra no `SETTINGS_CATALOG` (o catálogo de texto segue com 26 chaves; o slot é gerenciado só pelos cartões de upload e o status usa a URL resolvida de `branding` comparada ao padrão).
- **Identidade Visual (`src/client/pages/settings-branding.tsx`):** o novo cartão **"Logo do menu fechado"** (hint: versão da logomarca exibida quando o menu lateral está fechado, PNG/JPG/WebP até 1 MB, na proporção da sua marca, exibida inteira sem cortar nem distorcer) entra logo após os dois cartões de tema. Os rótulos passam a **"Logo do menu aberto (tema claro)"** e **"Logo do menu aberto (tema escuro)"**, com hints "qualquer proporção". Banner azul atualizado: título "Logos para o menu aberto e para o menu fechado" e texto explicando que se envia separadamente a versão para o menu aberto (tema claro/escuro) e a versão para o menu fechado, que ao fechar a do aberto sai na transição e a do fechado aparece inteira quando o menu já está fechado. Status "Personalizado para esta empresa" + botão "Remover" e "Usando a imagem padrão do sistema" seguem reais via `branding` resolvido (comparação com `BRANDING_DEFAULTS`); preview do novo cartão em caixa `h-16 w-16 object-contain`.
- **Resolução (`src/client/lib/logo-resolver.ts`):** `resolveEffectiveLogo(branding, dark, compact)`: com `compact=true` (menu fechado) prioriza o `logoMark` personalizado; sem ele, cai na logo personalizada do menu aberto (fallback para não mostrar o símbolo do produto a quem personalizou); empresa sem nenhum upload recebe o símbolo padrão do produto. Com `compact=false` (menu aberto) **nunca** usa `logoMark` — usa a logo do menu aberto do tema. `measureExpanded` (0.31.5) continua medindo a logo do menu aberto pela proporção natural, sem comprimir; altura do slot expandido ajustada para 64px (espelhada em `LOGO_H`).
- **Transição sequencial (`src/client/styles.css`):** ao fechar, a logo do menu aberto faz fade-out em 150ms sem atraso (antes da barra animar) e a logo do menu fechado entra com fade-in de 200ms e atraso de 480ms (quando o menu já está fechado em 56px); ao abrir, a do fechado sai em 120ms sem atraso e a do aberto entra com fade de 250ms e atraso de 200ms. `prefers-reduced-motion` zera delays/durações mantendo o estado correto. Fechado segue 56px com a orelha externa `→`.
- **Testes:** `tests/32-branding.spec.ts` cobre os 5 slots (upload/remoção/URL/isolamento do `logo-mark`; `.ico` rejeitado; `brand.logo_mark` fora do catálogo); `tests/39-logo-resolver.spec.ts` cobre prioridade do `logoMark` no compact e ausência no expandido; nova suíte **`tests/41-branding-whitelabel-isolation.spec.ts`** (empresas de teste A, B e C com cleanup completo): personalização independente com linhas em `settings` e objetos R2 por tenant, C sem upload só vê os padrões do produto, B apagando/subindo (inclusive com `companyId`/`company_id` forjados em query e body) nunca altera a logoMark nem o objeto R2 de A, mídia pública de A continua 200. Suíte completa: **43 arquivos / 289 testes verdes** + `check:api` OK.
- **Provas Playwright locais (D1+R2 isolados, porta 8795, `D:\backups\verificacao-duas-logos-0.31.6\`):** **35 asserções verdes**, 0 erro de console (só o 401 esperado de `/api/auth/me` no boot antes do login). **Upload real pela interface** (`setInputFiles` + clique "Enviar imagem") dos dois campos: `POST .../branding/logo-mark` e `.../branding/logo-light` → 201; previews carregados (240×200 e 720×160), "Personalizado para esta empresa" + "Remover"; D1 local com chaves distintas `t/cmp_corpservices/branding/logo-mark-94e0af64c565186f.png` e `logo-light-65ab9c3db536c6ab.png`, downloads `/branding-asset/...` 200 `image/png` com bytes/SHA diferentes (`validacao-upload-ui.json`). Menu aberto: logo 720×160 em slot 64px de largura 288px (menu 348px), `full opacity 1` / `mark opacity 0`, proporção 4.5 exata; fechar: timeline `motion-timeline.json` (t≈169ms full 0.075/mark 0; t≈489ms barra 73px, ambas 0; t≈1018ms barra 56px, full 0, mark 1), nunca ambas visíveis juntas; fechado usa a `logo-mark` enviada (240×200 não quadrada), exibida inteira com `contain` (proporção aparente 1.2 = natural, sem distorção) e orelha saliente 24px; reabrir restaura a logo do menu aberto; fallback sem `logo-mark` usa a logo personalizada do aberto e sem nenhuma logo volta ao símbolo padrão do produto. Screenshots abertos e conferidos: `13-identidade-tres-campos.png` (3 campos finais + banner + previews), `10-aberto-logo-longa.png`/`ui-upload-aberto.png`, `11-fechado-logo-curta.png`/`ui-upload-fechado.png`, frames `11b/11c/11d`, `12-reaberto-logo-longa.png`.
- **Validação White-Label:** coberta por `41` (isolamento de leitura, padrão limpo sem vazar marca alheia, escrita/delete cruzada e parâmetro forjado sem afetar outro tenant, R2 de A servindo 200) e `39` (cada tenant resolve exclusivamente a própria `logoMark`). Sem migration, sem dados novos em produção/permissões; funcionalidade nova: sobe o **minor** (0.31.6).

## [0.31.5] - 2026-12-30

**Ajuste visual: menu lateral aberto com largura automática ajustada ao conteúdo real (publicada em 30/12/2026)**

- **Pedido do titular:** "o menu lateral aberto está muito largo" — o menu aberto passa a se ajustar ao conteúdo e à logo presente, **ocupando somente o necessário** (sem largura fixa).
- **Regra da largura (`src/client/app/layout.tsx` → `AppShell` → `measureExpanded`):** a largura do menu aberto é `max(navNeeded, headNeeded)` — `navNeeded` = largura natural do maior item visível do menu (ícone + gap + rótulo sem truncar + paddings reais, medido clonando cada link num container offscreen com o rótulo em `nowrap`) + padding horizontal do `<nav>` + 2px de folga; `headNeeded` = paddings/gap reais do cabeçalho + largura da logo na altura fixa de 52px (`round(52 × proporção natural da imagem atual)`) + largura real do botão de recolher. Quem precisar de mais espaço dita a largura: itens do menu ou cabeçalho com a logo cadastrada. Valores injetados no `<aside>` como variáveis CSS `--sidebar-expanded-w` e `--sidebar-logo-w`; recálculo em `useLayoutEffect` (antes de pintar, sem flash) com `ResizeObserver` no `<nav>` e listener de `load` na imagem da logo.
- **CSS (`src/client/styles.css`):** `.facil-sidebar.expanded { width: var(--sidebar-expanded-w, 208px); }` (fallback só para a 1ª pintura); `.facil-sidebar.expanded .brand-swap { width: var(--sidebar-logo-w, 148px); height: 52px; }`; o drawer mobile manteve a própria regra (`.facil-drawer-in .brand-swap { width: 196px; height: 67px; }`). A logo aberta usa `object-fit: contain` com `object-position: left center`, na proporção natural (sem esticar nem cortar). Transição de `width` em px preservada nos dois sentidos.
- **Intactos:** menu fechado continua **56px** com a orelha externa `.facil-sidebar-ear` (saliente 24px, seta →); seta `←` no cabeçalho aberto; drawer mobile; nenhum outro módulo, banco ou migration.
- **Provas Playwright locais (D1+R2 isolados, porta 8794, `D:\backups\verificacao-menu-auto-0.31.5\`):** 29 asserções verdes, 0 erro de console — **Caso A** (logo padrão 641×320, itens mandam): menu **203px** em 1440×900 e 1280×800 (o maior link "Ordens de serviço" = 177px + 24px de padding + 2px), `headNeeded` 164, zero rótulo truncado, logo 104×52 sem sobrepor a seta; **Caso B** (logo larga do cliente 1200×200): menu cresce para **372px** (`headNeeded` 372 = 60 + 312) e a logo aparece inteira 312×52; **Caso C** (logo quadrada 200×200): menu volta a **203px**, logo 52×52 e folga de 0px sobre o necessário (`asideWidth - navNeeded` = 0, limite 8); fechar em A e em C vai a **56px** com orelha saliente (24px) e reabrir volta à largura calculada. Screenshots lidos: `auto-menu-casoA.png`, `auto-menu-casoB-logo-larga.png`, `auto-menu-casoC-logo-compacta.png` (+ `auto-menu-fechado-56.png`); números completos em `medidas-auto.json` e `asserts-ui.json`.
- Sem migration, sem alteração de dados/permissões; ajuste visual: sobe o **patch**.

## [0.31.4] - 2026-12-30

**Ajuste pontual na aba Estrutura › Tipos de local: ordenação automática em ordem alfabética pelo nome (publicada em 30/12/2026)**

- **Decisão do titular (ajuste pontual, só nesta aba):** os tipos de local passam a ser organizados automaticamente em ordem alfabética pelo nome — sem ordenação manual e sem alterar nenhum outro módulo (categorias de produto, patrimônio, formas de pagamento e categorias de chamados intactos).
- **Backend (`src/worker/routes/structure.ts`):** `GET /api/structure/location-types` deixou de ordenar por `sort_order` (`ORDER BY is_active DESC, name` — ativos primeiro). O schema de entrada (`locationTypeBody`), o valor gravado no INSERT (`sort_order: body.sortOrder ?? 500`) e o campo `sortOrder` no retorno (`mapLocationType`) foram mantidos por compatibilidade; a coluna continua no banco, apenas não controla mais a ordem. Sem migration.
- **Frontend (`src/client/pages/structure.tsx`):** removidas a coluna "Ordem" da tabela de tipos e o campo "Ordem" do diálogo de tipo (ficam Nome, Código, Descrição e Status); o payload de criação/edição não envia mais `sortOrder`. A tabela da aba Tipos e o seletor de tipo no cadastro de Local usam `sortLocationTypesPtBr`.
- **Novo helper puro `src/client/lib/structure-order.ts` (`sortLocationTypesPtBr`):** ordena ativos antes de inativos e, dentro de cada grupo, por `localeCompare` com `"pt-BR"` e `sensitivity: "base"` (português com acentos e caixa — ex.: "Água" antes de "almoxarifado", "Área técnica" antes de "Banheiro"), sem mutar a lista original.
- **Testes:** nova suíte `tests/40-location-types-alphabetical.spec.ts` (helper pt-BR com acentos/caixa/inativos; API cria tipos com `sortOrder` invertido em relação ao nome — 900 para "Alfa de Teste 9401" e 10 para "Zeta de Teste 9401" — e prova que o GET devolve o Alfa antes do Zeta, ignorando `sort_order`, com cleanup no `afterAll`). Suíte completa: **42 arquivos / 282 testes verdes** + `check:api` OK.
- Sem migration, sem alteração de dados/permissões; correção pontual de UI/ordenação: sobe o **patch**.

## [0.31.3] - 2026-12-30

**Pacote de UI aprovado pelo titular — publicada em 30/12/2026 após verificação local completa e aprovação explícita do titular**

- **Configurações sem cabeçalho externo nem barra de chips (`src/client/pages/settings.tsx`):** a página raiz devolve só o corpo (nenhum `<PageHeader title="Configurações" description="Regras do sistema...">` externo) e cada seção válida mostra apenas `<PageHeader title={settingsSection.label} backTo="/configuracoes" backLabel="Voltar" />` (sem `description` e sem `SettingsSectionNav`). O componente `src/client/components/settings/SettingsSectionNav.tsx` foi removido (único consumidor era `settings.tsx`). Nenhuma tela `/configuracoes*` exibe "Configurações" nem "Regras do sistema" no conteúdo (menu lateral e `<title>` preservados). As 8 rotas seguem funcionando.
- **Visão geral sem selo "abre tela" (`src/client/components/settings/SettingsOverview.tsx`):** prop `shortcut` e etiqueta removidas; permanecem os 3 grupos, os 15 cartões (8 seções + 7 módulos) com ícones, títulos, descrições e links. Textos que prometiam "nome exibido" no topo foram ajustados em `settings-groups.ts` ("Identidade, fuso horário e tema padrão da interface"; "Fuso horário, dados institucionais e identidade visual").
- **`company.name` fora da interface e da edição (valor preservado no banco):** removido o nome da topbar (`src/client/app/layout.tsx`; sino com `ml-auto`) e do rodapé lateral (fica só a versão); removida a chave `company.name` de `SETTINGS_CATALOG` (`src/worker/routes/settings.ts`; `GET /api/settings` projeta **26 chaves**); removido o campo "Nome exibido" do Passo 1 do assistente (`src/client/components/initial-setup/StepCompany.tsx`, payload sem `company.name` para não tomar 400). `loadAppSettings`, branding, documentos, provisionamento e setup continuam lendo/gravando `company.name` por SQL direto.
- **Menu lateral recolhido de 56px com orelha externa (`src/client/app/layout.tsx`, `src/client/styles.css`):** `.facil-sidebar.collapsed` = 56px; aberto (256px) mantém o botão no cabeçalho com seta ← (`rotate-180`); fechado o botão sai do cabeçalho e surge a orelha externa `.facil-sidebar-ear` (26×46px, saliente 24px, seta →, `aria-label="Expandir menu lateral"`), ícones centralizados (~28px do left) e rodapé só com a versão. Ciclo abrir/fechar validado por cliques reais.
- **Logo do cliente no menu recolhido (nunca o símbolo do produto quando a empresa personalizou):** novo módulo puro `src/client/lib/logo-resolver.ts` (`resolveEffectiveLogo(branding, dark, compact)`): empresa com QUALQUER logo personalizada usa a marca do próprio cliente nos dois temas (claro e Noturno) e no recolhido; símbolo/marca padrão do produto Facil só quando nenhum slot foi personalizado. `Logo` e `LogoMark` (`src/client/lib/brand.tsx`) passam a usar o resolver; `LogoMark` agora exibe a logo do cliente inteira com `object-fit: contain` no slot 36×32 dos 56px.
- **Identidade Visual orienta os dois tipos de logo (`src/client/pages/settings-branding.tsx`):** banner informativo "Cadastre os dois tipos de logo: tema claro e tema escuro." (com explicação de quando cada um aparece e do fallback enquanto só um existe), hints reforçados nos dois slots e aviso âmbar com o slot faltante quando só um está cadastrado (informativo, não bloqueia). O status "Personalizado/Usando padrão" passou a usar a URL resolvida de `branding` (antes dependia de chave fora do catálogo e nunca acertava), corrigindo também o botão "Remover".
- **Testes:** nova suíte unitária `tests/39-logo-resolver.spec.ts` (4 cenários: nenhum personalizado, só claro, só escuro, os dois); `08`/`29`/`30`/`37` ajustados ao catálogo de 26 chaves e ao isolamento provado com `company.timezone`/`company.trade_name` mantendo `company.name` interno intacto. Suíte completa: **41 arquivos / 280 testes verdes** + `check:api` OK (78 caminhos × 200 rotas).
- **Provas locais (D1+R2 isolados, porta 8793, `D:\backups\verificacao-ui-layout-0.31.3\`):** Playwright com 101 asserções verdes — `01-visao-geral.png`, `02-tela-suporte-limpa.png`, `03-tela-geral-sem-nome-exibido.png`, `04-menu-fechado-56-orelha.png`, `05-menu-fechado-logo-cliente.png`, `06-menu-recolhido-tema-escuro-logo-cliente.png`, `07-identidade-visual-aviso-dois-tipos.png`, `08-menu-aberto-tema-escuro-logo-dark.png`, `medicoes-menu.json`, `provas-logo-cliente.json`, `asserts-ui.json` — com upload real de logos de teste via `POST /api/settings/branding/logo-light|logo-dark`. Sem migration, sem alteração de permissões/dados. Ajuste de UI: subiu o **patch** (publicada em 30/12/2026 após revisão local completa e aprovação explícita do titular).

## [0.31.2] - 2026-12-30

**Tela Configurações restaurada por completo (todos os cartões/seções voltam; dados continuam limpos)**

- **Tela Configurações restaurada por completo** a partir da versão anterior à 0.31.0 (commit `5d52041`): voltam todos os componentes e campos originais — `AppearanceSection` com `ThemePicker` (Aparência), `SettingsSectionEditor` (Geral, Estoque, Consumo e inventário, Compras, Suporte e e-mail, Anexos), `TicketCategoriesTab`/`TicketCategoryDialog` (Categorias de chamados) e `BrandingSection` (Identidade Visual dentro de Geral) —, além dos 8 cartões de seção e dos 7 atalhos de módulos (**Catálogo**, **Estrutura**, **Usuários**, **Controle do sistema**, **Relatórios**, **Auditoria**, **Central de Documentos**). Nenhum campo, cartão ou link foi removido.
- **Reorganização visual sem remoção:** estrutura única em `src/client/components/settings/settings-groups.ts` (`SETTINGS_SECTION_GROUPS`, `SETTINGS_MODULE_GROUP`) alimenta a nova visão geral (`SettingsOverview`) em 3 grupos com cabeçalho/subtítulo — "Dados e aparência da empresa" (Geral, Aparência), "Parâmetros operacionais" (Estoque, Consumo e inventário, Compras, Suporte e e-mail, Anexos, Categorias de chamados) e "Módulos, cadastros e relatórios" (os 7 atalhos, em bloco distinto com selo "abre tela") — e a barra de chips `SettingsSectionNav`, agrupada por micro-rótulos Empresa/Parâmetros, presente em toda seção aberta (todas as 8 seções a 1 clique, flex-wrap).
- **API de leitura projeta o catálogo completo (`GET /api/settings`):** com os dados limpos (chaves `stock.*`, `consumption.*`, `inventory.*`, `purchases.*`, `mail.*`, `attachments.max_bytes`, `captcha.*`, `ui.theme` sem linha no banco), o GET devolve a união das linhas existentes com todo o `SETTINGS_CATALOG` (27 chaves), usando `CATALOG_DEFAULT_VALUE` (defaults reais de runtime: `ui.theme=classico`, `company.timezone=America/Sao_Paulo`, `stock.allow_negative=false`, `stock.low_stock_scope=per_location`, `consumption.periodicity=weekly`, `inventory.periodicity=monthly`, `purchases.require_approval=true`, `mail.enabled=false`, `mail.provider=none`, `attachments.max_bytes=20971520`, `captcha.enabled=false`; demais `""`). Itens sem linha saem com `hasValue:false`, `updatedAt:""`, `updatedBy:null`, `definition` preenchido — **projeção somente leitura, nenhum INSERT/UPDATE**; `includeHidden` segue acrescentando linhas fora do catálogo como antes. `PATCH /api/settings` continua validando e inserindo a linha quando a chave não existe.
- **Dados de produção intocados:** sem migration e sem restaurar nada (CorpServices segue com 2 admins, Administrador com 71 permissões e settings apenas `company.*`/`brand.*`); provisão mínima e assistente de primeira configuração (`/configuracao-inicial`) não foram alterados.
- **Testes:** novas suítes `tests/37-settings-clean-state.spec.ts` (projeção do catálogo sem gravar; PATCH em lote de todas as 27 chaves criando linhas; isolamento A×B; operação de empresa mínima com settings limpos/estrutura zerada — login, painéis, listas, criação de chamado e suporte com e-mail desligado) e `tests/38-settings-groups.spec.ts` (8 seções e 7 atalhos originais sem faltar/duplicar, mapeamento de componentes e rótulos); `08`/`29` ajustados à projeção de 27 chaves. Suíte completa: **40 arquivos / 275 testes verdes**. Correção de escopo/UI + leitura de catálogo: subiu o **patch**.

## [0.31.1] - 2026-12-30

**Ajuste fino da capa do dashboard no desktop: logo inteira com respiro, mantendo `object-cover`**

- `HomeCover` (`src/client/pages/dashboard.tsx`): no desktop (`>=768px`) o container passa a usar `md:aspect-[47/10] md:h-auto` (proporção 47:10, recorte central) e o `<picture>` recebe `block h-full w-full`; o `<img>` continua `h-full w-full object-cover` (não exibe a arte inteira, não reduz a logo). No container de 1060px a janela sobe de 200px (clamp no viewport de teste) para 225,53px (+25,5px), mostrando a logo por completo com ~4,7% de respiro acima e abaixo (arte 2000×1125, logo em y 35,73%–64,18%). Mobile (`<768px`, `cover-mobile.webp`) inalterado. Capas personalizadas por empresa também herdam a proporção da janela.
- Validação Playwright com o CSS gerado do build (regra `.md\:aspect-\[47\/10\]{aspect-ratio:47/10}` dentro de `@media (min-width:48rem)`); screenshot em `D:\backups\facil-ajuste-capa-pos-0.31.1.png`. Sem migration, sem mudança de API. Suíte completa: **38 arquivos / 267 testes verdes**. Ajuste visual: subiu o **patch**.

## [0.31.0] - 2026-12-30

**Permissões LGPD reconciliadas (migration 0039), perfil Administrador 100% e editável, Configurações enxuta, provisão mínima e assistente de primeira configuração único por empresa**

- **Migration `0039_legal_permissions_reconcile.sql` (aditiva e idempotente):** insere `legal.view` e `legal.manage` em `permissions` (em produção a 0024 tinha sido aplicada parcialmente e essas linhas não existiam, então a FK de `role_permissions` recusava gravá-las em qualquer perfil — causa raiz do bug "LGPD - Base legal" no Administrador) e concede TODAS as permissões do catálogo (71) a todo perfil `admin` das empresas clientes (`cmp_platform`/`platform_admin` intocados).
- **Perfil Administrador editável (`src/worker/routes/users.ts`):** `PUT /roles/:id/permissions` deixou de devolver 409 para `role.code === "admin"`; nova guarda mínima exige manter `users.permissions` (400 se tentarem removê-la) para ninguém se trancar fora da administração. `PATCH /roles/:id` permite editar nome/descrição do Administrador, mas recusa desativá-lo ou trocar o código `admin` (400). Fora isso, os demais perfis seguem a regra de autoridade (só concede/revoga o que possui). UI (`users.tsx`): toast sempre "Permissões salvas.", aviso azul no diálogo do Administrador e botão Editar disponível para o Administrador.
- **Configurações enxuta (`src/client/pages/settings.tsx`):** a tela passa a mostrar somente **Geral**, **Identidade Visual** (nova seção própria com o mesmo `BrandingSection`) e o link **Usuários**. As demais seções/cartões (Aparência, Estoque, Consumo e inventário, Compras, Suporte e e-mail, Anexos, Categorias de chamados, Catálogo, Estrutura, Controle do sistema, Relatórios, Auditoria, Central de Documentos) saíram de Configurações; suas páginas, rotas e endpoints continuam acessíveis por URL direta. Código morto removido do arquivo.
- **Provisão mínima de empresas novas (`src/worker/provisioning.ts`):** cria apenas `companies`, as 8 chaves `company.*` de identidade, UM perfil `admin` ("Administrador do sistema") com as 71 permissões, o primeiro administrador com senha temporária/troca obrigatória e a auditoria `company.provision`. Não semeia outros perfis, estrutura (unidades/locais/tipos), categorias, UOMs, formas de pagamento nem bases legais. Resposta do endpoint mantém as chaves `company`, `created`, `temporaryPassword`, `admin`, `ids` (`unitId`/`warehouseId` = `null`). Trigger de estoque já cai em padrão seguro sem a linha `stock.allow_negative`.
- **Assistente de primeira configuração:** `AppInfo.initialSetupRequired` (aditivo; `/api/auth/login` e `/api/auth/me`) lido de `setup.completed_at` (fora do `SETTINGS_CATALOG`). `POST /api/settings/complete-initial-setup` (409/403 sem `settings.manage`) grava `INSERT OR IGNORE` — idempotente e imutável — e audita `initial_setup.complete`. Nova rota `/configuracao-inicial` (página `initial-setup.tsx` + componentes `components/initial-setup/StepCompany|StepStructure|StepRoles.tsx`): Passo 1 dados da companhia (salva pelo mesmo `PATCH /api/settings` da Geral), Passo 2 unidade inicial opcional (`POST /api/structure/units`), Passo 3 perfis sugeridos opcionais (desmarcados: `solicitante`, `tecnico`, `comprador`; 409 existente é ignorado com aviso) + conclusão. O `AppShell` redireciona o administrador (`settings.manage`) enquanto `initialSetupRequired` for true (depois de `mustChangePassword`), e a página nunca reabre o fluxo após concluído.
- **Testes:** nova suíte `tests/36-permissions-and-initial-setup.spec.ts` (3 cenários: catálogo com 71 permissões + perfil não-admin recebendo e usando `legal.view`/`legal.manage` em `/api/legal/*`; `role_admin` com 71 permissões, PUT 200 removendo `stock.adjust`, remoção de `users.permissions` bloqueada 400, PATCH nome ok/desativar/código 400; provisão mínima com `initialSetupRequired: true`, 1 perfil/71 permissões, zero seeds, `complete-initial-setup` 403 sem permissão, 200 com admin, data imutável em nova chamada e isolamento entre empresas). Ajustes em `31-platform-provisioning` e `34-company-deletion` para o novo contrato mínimo. Suíte completa: **38 arquivos / 267 testes verdes**.
- **Dados em produção:** backup lógico pré-migration em `D:\backups\facil-saas-20261230-pre-0039\`; migration remota aplicada antes do deploy; limpeza dirigida da `cmp_corpservices` (mantidos `company.*`, `brand.*` válidos, 2 admins e `role_admin` com 71 permissões; removidos demais perfis/settings/estrutura/cadastros de referência; `cmp_platform` intacta). Funcionalidade nova: subiu o **minor**.

## [0.30.0] - 2026-12-30

**Preparação do Painel Plataforma externo: auditoria da plataforma (`GET /api/platform/audit`) e correção do cron do outbox (`*/5 * * * *`)**

- **`GET /api/platform/audit`** (só `requirePlatformAdmin`, fonte do Painel Plataforma externo): devolve **apenas** eventos de `audit_log` com `company_id = cmp_platform`; qualquer parâmetro `companyId`/`company_id` é recusado com 400 ("Filtro de empresa não é permitido.") e nunca há filtro por tenant. Query params em allowlist: `limit` (1..100, padrão 50), `offset` (>= 0), `action` (até 80 chars `[A-Za-z0-9._-]`) e `entityId` (até 80 chars `[A-Za-z0-9._:@-]`) — fora disso 400. Resposta `{ items, total, limit, offset }`, ordenado `created_at DESC, id DESC`, com `id, module, action, entityType, entityId, actorId, actorName, result, reason, createdAt` (nomes reais de `audit_log`).
- **Cron do outbox corrigido:** `src/worker/index.ts` `scheduled` filtrava `event.cron === "outbox-consumer"`, mas no Workers `event.cron` é a expressão do gatilho (`*/5 * * * *` em `wrangler.jsonc`) — o guard nunca casava e o cron não processava nada. Agora qualquer disparo `scheduled` do Worker chama `runOutboxConsumer` (o consumidor continua pulando em silêncio sem `TICKET_INTAKE_KEY`/`SERVICENOW_INSTANCE_URL`). No mesmo fluxo, as três atualizações de status do consumidor (`sent`, `failed`, `pending`/backoff) terminavam em `.bind()` sem `.run()` e não persistiam — corrigido com `.run()`.
- **Testes:** nova suíte `tests/35-platform-audit-and-cron.spec.ts` (4 cenários): anônimo 401/tenant 403/`companyId`/`company_id` 400/params inválidos 400; listagem só com eventos de `cmp_platform` (marcador de tenant excluído), paginação, filtro `action` e `entityId`, total conferido no banco; handler `scheduled` real do Worker chamado com `event.cron = "*/5 * * * *"` processando uma linha pendente de `integration_outbox` até `status='sent'` com fetch stubado; e sem chaves o `scheduled` não chama a rede. Suíte completa: **37 arquivos / 264 testes verdes**.
- Sem migration e sem alteração no frontend web; `check:api` segue 77 caminhos × 199 rotas do worker (rota nova é server-only, consumida pelo painel externo). Funcionalidade nova na API de plataforma: subiu o **minor**.

## [0.29.1] - 2026-12-30

**Fechamento das 3 pendências técnicas antes do Painel Plataforma: script de conta de plataforma no Windows, modelo DPA e memória P-21 (sem migration, sem mudança de runtime)**

- **`scripts/create-platform-admin.mjs` corrigido para Windows:** resolvia o CLI via `npx`/`npx.cmd`, que o Node moderno recusa executar sem `shell: true` (EINVAL — D-87). Agora resolve o entrypoint JS do Wrangler instalado (`createRequire` → `wrangler/package.json` → campo `bin.wrangler` = `bin/wrangler.js`, com fallback `node_modules/wrangler/bin/wrangler.js`) e executa `execFileSync(process.execPath, [wranglerJs, ...args])`, sem `npx` e sem `shell`. Guardas preservadas (senha mínima de 15 caracteres, pré-condições `cmp_platform`/`role_platform_admin`, e-mail único, PBKDF2-HMAC-SHA256 100.000 iterações com salt de 16 bytes — mesmo formato de `src/worker/util.ts`, cujo `DEFAULT_PBKDF2_ITERATIONS` é 100.000). Testado localmente de verdade (`--email teste-plataforma-win@example.com`): conta criada com `is_platform_admin=1` e `must_change_password=1` no D1 local e removida em seguida; sem `--remote`.
- **`docs/DPA-MODELO.md` criado (documento-modelo, NÃO é parecer jurídico):** minuta de Acordo de Tratamento de Dados Controlador × Operador com aviso destacado (revisão de advogado obrigatória; base JURBR da Lei nº 13.709/2018 snapshot 2026-10-21, vigência/redação não certificadas), campos `[...]`, 12 cláusulas (objeto/instruções documentadas, limites de uso, confidencialidade, segurança alinhada ao produto real — isolamento por `company_id`, PBKDF2-SHA256, sessão HttpOnly/Secure/SameSite, TLS, perfis/permissões, auditoria, backups —, incidentes, direitos dos titulares/DPO, suboperadores com prazo de oposição de 15 dias, transferência internacional, ciclo `active → suspended → exportação → eliminação confirmada → rotação de backups` igual a `docs/RETENCAO-LGPD.md`, auditoria/prestação de contas, responsabilidade e foro) e Anexos I (tratamento por módulo do Facil) e II (suboperadores: Cloudflare Workers/D1/R2; Google/Gmail SMTP opcional; ServiceNow/NetSuite opcional desativada por padrão). Prazos e bases legais ficam para preenchimento do Controlador e validação de advogado/contador.
- **`memory/PROBLEMAS.md` P-21 corrigido:** status alterado para RESOLVIDO pela release 0.7.4 (commit `8658045`), com o código conferido (`wrangler.jsonc` `triggers.crons = ["*/5 * * * *"]`, `scheduled` em `src/worker/index.ts`, `runOutboxConsumer` em `src/worker/outbox-consumer.ts`, `POST /api/integrations/outbox/process` em `src/worker/routes/integrations.ts`) e a ressalva operacional correta: o consumo externo real (ServiceNow/NetSuite) depende de `SERVICENOW_INSTANCE_URL`/`TICKET_INTAKE_KEY` configuradas pelo titular e da homologação do integrador. Registrada também a observação técnica de que o `scheduled` compara `event.cron === "outbox-consumer"`, divergente do gatilho `*/5 * * * *` (alinhar quando o destino externo for ativado; fora do escopo da 0.29.1).
- Sem migration e sem alteração de runtime de rotas. Suíte completa segue **36 arquivos / 260 testes verdes**; correção + documentação: subiu o **patch**.

## [0.29.0] - 2026-12-30

**Eliminação definitiva de empresa cliente — fecha o ciclo LGPD `active → suspended → exportação → eliminação` (prévia de impacto, confirmação, contagens revalidadas, D1 atômico, R2 e auditoria)**

- **Prévia de impacto** (`GET /api/platform/companies/:id/deletion-preview`, só conta de plataforma, somente-leitura): devolve `company` (id, slug, nome, status, plano), `tableCounts` das **43 tabelas com `company_id` + 16 filhas + `sessions`**, `totalRows`, `attachmentCount`, `r2ObjectCount` (objetos do prefixo `t/{company_id}/` + `r2_key` de anexos da empresa, sem duplicar; não baixa binários) e `generatedAt`. Empresa inexistente 404; `cmp_platform` 400.
- **Eliminação confirmada** (`DELETE /api/platform/companies/:id`, só conta de plataforma) com corpo `{ confirmSlug, expectedTotalRows, confirmPhrase: "ELIMINAR" }`. Guardas em ordem, sem apagar nada antes de todas passarem: existe (404) e não é `cmp_platform` (400); `status = 'suspended'` (409 — o ciclo `active → suspended → exportação → eliminação` é obrigatório, nunca elimina empresa ativa direto); `confirmSlug` = slug da empresa e frase exata `ELIMINAR` (400); total de linhas **recalculado no servidor** igual a `expectedTotalRows` (409 com `currentTotalRows`, nada apagado — protege contra corrida entre a prévia e o ato).
- **Execução segura**: reusa as **mesmas listas da exportação** (`COMPANY_TABLES`/`CHILD_TABLES` exportadas de `company-export.ts`; exportação e eliminação nunca divergem). D1 num único batch atômico: 16 filhas primeiro (preservam os filtros por subconsulta; `inventory_counts` antes de `inventory_items`, `purchase_receipt_items` antes dos itens de pedido/cotação/solicitação) → `sessions` (via `users`) → 43 tabelas com `company_id` em ordem segura de FKs (filhas lógicas antes de pais: `attachments`/`audit_log`/outboxes antes de `users`; `assets` antes de categorias/locais/fornecedores; compras `receipts → awards → orders → quotes → requests`; `movements`/`stock`/`consumo`/`inventários` antes de `products`/`locations`/`users`; `work_orders` e `ticket_intake_events` antes de `tickets`; `settings` antes de `users`; `users` antes de `roles`/`departments`; `products` antes de `uoms`/`suppliers`/`categories`; `locations` antes de `units`/`location_types`) → `companies`. Guarda de manutenção valida em carga que as ordens cobrem exatamente as listas e que cada filtro de filha tem 1 bind.
- **R2 depois do D1**: chaves coletadas antes do batch (prefixo `t/{company_id}/` + `r2_key` de anexos R2 da própria empresa, incluindo chaves legadas fora do prefixo); exclusão em lotes de 1000 com fallback chave a chave; falha de R2 não desfaz a eliminação comitada e é reportada em `r2Failed`. **Auditoria** `company.delete` gravada depois na empresa de plataforma (`before`: slug, nome, `totalRows`, `tableCounts`; `after`: `deleted`, `r2Deleted`, `r2Failed`); o `audit_log` da empresa eliminada é dado dela e sai na eliminação. Resposta 200 `{ deleted: true, company, deletedRows, r2Deleted, r2Failed }`.
- **Documentação**: `docs/RETENCAO-LGPD.md` §3/§5.2 marca a eliminação como implementada (exclusão somente por ação explícita do super-admin, nunca automática; R2 após o commit D1; auditoria na plataforma) e atualiza o que não está coberto.
- **Testes**: nova suíte `tests/34-company-deletion.spec.ts` (6 cenários: anônimo 401/tenant 403 sem alterar dados; `cmp_platform` 400 e inexistente 404; empresa ativa 409 com contagens intactas; slug/frase 400 e contagem errada 409; corrida pós-prévia 409; fluxo feliz com empresa provisionada e FKs reais — chamado, OS, comentário, anexo D1, anexo R2 legado, branding R2, produto, movimento de estoque e DPO — prévia batendo com o banco, todas as tabelas e R2 zerados, empresa padrão intacta, auditoria e re-provisão do mesmo slug). Suíte completa: **36 arquivos / 260 testes verdes** (`npm run check`; check:api 77 caminhos × 198 rotas). Sem migration. Funcionalidade nova: subiu o **minor**.

## [0.28.0] - 2026-12-30

**Ciclo de vida da empresa — Fase F6 LGPD tenant-aware (suspensão, exportação, retenção documentada)**

- **Suspensão/reativação da empresa** (`PATCH /api/platform/companies/:id/status`, só conta de plataforma): `suspended` revoga as sessões ativas da empresa, bloqueia o login após validar a senha (403 `FORBIDDEN` + auditoria `auth/login_company_suspended`; senha errada continua 401) e bloqueia sessões já emitidas em `resolveUser` (exceto plataforma); **nenhum dado é apagado**. `active` devolve o acesso. `cmp_platform` não pode ser suspensa (400); auditoria `company.suspend`/`company.resume` na empresa de plataforma.
- **Exportação completa por empresa** (`GET /api/platform/companies/:id/export`, só conta de plataforma): ZIP somente-leitura (`application/zip`, `private, no-store`) com `manifest.json` (empresa, contagens por tabela, exclusões), `data/<tabela>.json` para as **43 tabelas com `company_id`** e as **16 tabelas-filhas** via subconsulta do pai, binários de anexos D1/R2 em `attachments/<id>-<nome>` e demais objetos R2 do tenant (`t/{company_id}/`) em `r2/<chave>`. Exclui `sessions`, tabelas globais (`permissions`, `companies`, `d1_migrations`), hashes de senha de `users` e **redige** (`value: ""`, `redacted: true`) as chaves `secret` de `settings`. Auditoria `company.export` a cada chamada. Única exceção documentada à regra da plataforma não ler dados de tenant; teste `33-company-lifecycle.spec.ts` prova contagens contra o banco, isolamento bidirecional entre duas empresas, binários, ausência de segredos e auditoria.
- **ZIP compartilhado**: `buildZip`/`crc32` extraídos de `document-library.ts` para `src/worker/zip.ts` (mesmo formato *stored*), reutilizados pela exportação. `document-library.ts` só importa o helper — comportamento inalterado.
- **Favicon sempre do produto**: o slot `favicon` saiu da personalização por empresa (`branding.ts` compartilhado, worker, rota pública, cliente e tela de Identidade Visual); o favicon é o estático de `/branding/*`. Valor antigo de `brand.favicon` em `settings` é ignorado (chave órfã inofensiva, sem migration); ICO deixa de ser aceito em qualquer slot.
- **Documentação**: `docs/RETENCAO-LGPD.md` (matriz de retenção com prazos **a validar com advogado/contador**, ciclo `active → suspended → exportação → eliminação → rotação de backups`, exclusões da exportação, exceção do export pela plataforma, snapshot JURBR 2026-10-21 **sem vigência certificada** e sem parecer jurídico) e `docs/RIPD-MODELO.md` (estrutura-modelo sem dados). Eliminação definitiva (wipe) permanece fora desta release (**F7**).
- **Testes**: nova suíte `33-company-lifecycle.spec.ts` (2 cenários: suspensão/reativação e exportação/isolamento); ajustes em `30-tenant-isolation` (limpeza dos módulos LGPD da empresa B) e `32-branding` (favicon fora da personalização + chave antiga ignorada). Suíte completa: **35 arquivos / 254 testes verdes** (`npm run check`). Sem migration nova e sem apagar dados. Funcionalidade nova: subiu o **minor**.

## [0.27.0] - 2026-12-28

**Identidade visual do produto Facil aplicada (web + splash novo)**

- **Assets da marca Facil** em `src/client/public/branding/` (mesmos 12 nomes consumidos pelo fallback da F4): `logo.webp`, `logo-dark.webp`, `logo-mark.webp`, `logo-mark-dark.webp`, `favicon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `login-bg.webp`, `cover.webp`, `cover-mobile.webp`, gerados a partir de `D:\identidade-facil\` (símbolo oficial). `BRANDING_DEFAULTS` mantinha os mesmos caminhos — sem quebra de rotas; a marca CorpServices permanece preservada em `branding/` como identidade do tenant-piloto.
- **Splash/loader novo** (`index.html` + `public/boot-splash.js`): `#boot-splash` agora fica **fora de `#root`** (não é limpo pelo primeiro render) e usa o símbolo oficial (`facil-simbolo-loader.png`, derivado web 360 px) — sequência marca completa → subtítulo some → "acil" engolido → F pulsando com glow `#00ADA2` sobre `#0B192C`; `prefers-reduced-motion` = marca estática; `main.tsx` chama `facilBootDone()` após o primeiro commit (fade 220 ms, remoção em 260 ms); timeout de 12 s (ou erro de script) exibe recado com link para recarregar mantendo o pulso. Script externo para respeitar `script-src 'self'`; `_headers` com `no-store` para `/boot-splash.js`.
- **Documentação**: `branding/README.md` com a nova origem (`D:\identidade-facil`, produto Facil) e CorpServices como tenant-piloto; `docs/IDENTIDADE-FACIL.md` com o estado aplicado.
- **Mobile** (`D:\f`, repositório próprio): mesma identidade aplicada no APK 0.4.17 / versionCode 26 (assets novos, ícone adaptativo, `FacilLoader.tsx` nativo).
- Ajuste de identidade/visual do produto: subiu o **minor**.

## [0.26.0] - 2026-12-28

**Identidade visual por empresa — Fase F4 (marca editável, mídia por tenant e login por slug)**

- Migration `0038` aditiva: apenas semeia as chaves vazias `brand.display_name`, `brand.primary_color`, `brand.logo_light`, `brand.logo_dark`, `brand.favicon`, `brand.login_background` e `brand.home_cover` para `cmp_corpservices` e `cmp_platform` (`INSERT OR IGNORE`). Sem linha/valor = visual atual intacto.
- **Configurações › Geral › Identidade Visual** (`settings-branding.tsx`): nome de exibição (até 80 caracteres), cor principal `#rrggbb` (validação no servidor) e cinco slots de imagem — logo claro, logo escuro, favicon, fundo do login e capa da home — com pré-visualização, envio e remoção. Altera só a marca; tema/aparência (`ui.theme`) e PDFs (`company.*`) inalterados.
- **Upload por slot** (`POST/DELETE /api/settings/branding/:slot`, permissão `settings.manage` do tenant): formato detectado pela assinatura binária (PNG/JPG/WebP; favicon aceita ICO/PNG), teto por slot (1 MB logos, 256 KB favicon, 5 MB fundo/capa), nome gerado pelo servidor `t/{company_id}/branding/{slot}-{hash}.{ext}`, gravação do objeto no R2 + settings + auditoria na mesma operação, limpeza do objeto antigo e rollback do R2 se o banco falhar. HTML/SVG disfarçados e excesso de tamanho são rejeitados.
- **Marca resolvida**: `GET /api/settings` e `GET /api/auth/me` devolvem `branding` com URLs versionadas `/branding-asset/{company_id}/{slot}-{hash}.{ext}` (rota pública restrita ao padrão de nome, cache imutável, fora de `/api/*` para não herdar `no-store`; incluída em `run_worker_first`) ou exatamente os padrões estáticos `/branding/*`. O cliente (`brand.tsx`, `session.tsx`, `login.tsx`, `dashboard.tsx`) consome a marca da sessão com fallback byte a byte ao visual atual; favicon e cor principal acompanham a sessão.
- **Login por slug** (`?empresa=<slug>`): `GET /api/branding/public?slug=` devolve somente dados de apresentação (allowlist: slug, nome, cor e URLs de imagem), sem configurações/PII; slug inexistente ou inválido responde o mesmo 404 (`Empresa não encontrada.`), com limite básico de requisições por IP.
- **Testes**: nova suíte `32-branding.spec.ts` (8 cenários: padrão sem personalização, upload nos 5 slots + R2/settings/auditoria, HTML/SVG/ICO em slot errado/slot desconhecido, excedente de tamanho, isolamento cross-tenant com 404 e allowlist pública, 404 uniforme de slug, validação de PATCH, remoção volta ao padrão); ajustes de contagem de catálogo em `08` e `29`. Suíte completa: 34 arquivos / 251 testes verdes.
- Mobile (`D:\f`) intocado (campos de `AppMeta` aditivos: cliente antigo simplesmente ignora `branding`). F5 mobile e F8 billing seguem fora desta release; wipe só depois dos gates F7.

## [0.25.0] - 2026-12-28

**Endurecimento multi-tenant — Fase F3 (NOT NULL, UNIQUEs por empresa, provisão e super-admin de plataforma)**

- Migration `0037`: `company_id` NOT NULL em todas as 43 tabelas de tenant (42 da F1 + `settings`; insert legado em `settings` sem `company_id` cai na empresa padrão), UNIQUEs reconstruídos por empresa (códigos de chamado/OS, SKU, siglas, nomes etc.), globais justificados preservados (`companies.slug`, `permissions.code`, `users.email`, `support_requests.token_hash`), trilha de auditoria intacta, `_bk_*` removidas, índices `idx_<tabela>_company_id` recriados e triggers de estoque lidos por empresa. Nenhum dado de negócio removido.
- **Super-admin de plataforma (D-84)**: `users.is_platform_admin`, empresa `cmp_platform` (slug `platform` reservado) e perfil `role_platform_admin`. Criado fora de banda por `scripts/create-platform-admin.mjs` (nenhuma credencial fixa na migration). `requireAuth` bloqueia a conta de plataforma em toda rota de tenant (403 auditado, `tenant_access_denied`); `requirePlatformAdmin` exige a conta e o perfil, cobre `/api/platform/*` e audita negativas (`platform_access_denied`).
- **Provisão transacional e idempotente** (`POST /api/platform/companies`): cria a empresa pelo slug (idempotente; segunda chamada devolve a existente sem nova senha), clona `settings` sem segredos nem identidade do titular, clona perfis/permissões com IDs novos, dados de referência (categorias, UOMs, tipos de local, bases legais, formas de pagamento), estrutura inicial (unidade MATRIZ + almoxarifado `ALM-01`) e o primeiro admin com senha temporária e troca obrigatória; tudo em um único `db.batch`, auditado com o `company_id` da nova empresa.
- **Auditoria de joins auxiliares**: joins de usuário/local/categoria/produto/UOM/fornecedor correlacionados ao `company_id` do registro pai em ativos, documentos, chamados, OS, LGPD, relatórios, compras, consumo, inventário, estoque e biblioteca de documentos; joins sem risco (sessões, perfis, permissões, árvores já escopadas) documentados como justificados.
- **Testes**: nova suíte `31-platform-provisioning.spec.ts` (bloqueio de plataforma em rotas de tenant + auditoria, negativa de usuário comum em `/api/platform`, provisão completa com idempotência e isolamento, rejeições de slug/fuso/e-mail, `NOT NULL` e ausência de `_bk_*`) e ajustes em `02`, `18`, `29`, `30` (sem `setCounter`; mesmo código de chamado/OS/SKU em duas empresas sem colisão). Suíte completa: 33 arquivos / 243 testes verdes.
- Limpeza/dados (F4+) e faturamento (F8) seguem fora desta release; wipe só depois dos gates F7.

## [0.24.0] — 2026-12-27

**Isolamento multi-tenant — Fase F2 (rotas e dados por empresa)**

- Migration `0036` aditiva: `counters` com PK composta `(company_id, name)` preservando todos os contadores; `idx_attachments_request_key` único em `(company_id, entity_type, entity_id, request_key)`; triggers `trg_stock_no_negative_insert/update` lendo `stock.allow_negative` de `settings.company_id = NEW.company_id`. Zero exclusão de dados de negócio; `company_id` segue nullable (NOT NULL e UNIQUEs compostos ficam para a F3).
- **Tenant derivado só da sessão no servidor** (`AuthUser.companyId` via `users.company_id`): toda leitura/escrita das rotas e helpers é escopada por `company_id`; detalhe, atualização e exclusão de registro de outra empresa respondem 404 (nunca 403 nem dado parcial); `UPDATE`/`DELETE` com 0 linhas → 404.
- **Fluxos públicos** resolvem a empresa pela linha/token (login pela conta, status de setup, suporte por token, intake por chave, setup) ou caem na empresa padrão `cmp_corpservices`; setup garante a empresa existente e grava settings nela.
- **Anexos**: novos uploads R2 gravam chave `t/{company_id}/...`; download/remoção checam `attachment.company_id` da sessão (cross → 404); chaves antigas sem prefixo continuam resolvidas pela `r2_key` gravada.
- **Settings, `/api/auth/me`, dashboard, relatórios e contadores** isolados por empresa; auditoria, outboxes e notificações gravam/leem com o `company_id` da sessão (`outbox-consumer` segue global — exceção documentada).
- Testes: nova suíte `30-tenant-isolation.spec.ts` (8 cenários cross-tenant: listas, detalhe 404, escritas com `company_id`, update/delete 404, anexos D1/R2, settings/me, dashboard/relatórios, contadores e triggers por empresa) + ajustes em `14-support-attachments` e `29-saas-foundation`. Suíte completa: 32 arquivos / 237 testes verdes.
- Limites aceitos nesta fase: UNIQUEs globais existentes (ex.: `tickets.code`, `units.code`, `products.sku`, `users.email`) permanecem — colisão de código/SKU entre empresas pode retornar 500 até a F3; isolamento de auth/provisão por tenant é a F3.
- Isolamento estrutural entre empresas: subiu o **minor**.

## [0.23.0] — 2026-12-26

**Fundação SaaS multi-tenant — Fase F1 (schema apenas, aditiva)**

- Migration `0035`: tabela `companies` (empresa padrão `cmp_corpservices`, slug `corpservices`, dados herdados de `company.*`/`CorpServices`), coluna nullable `company_id` + backfill em todas as tabelas de dados por empresa, índices `idx_<tabela>_company_id` e `settings` reconstruída com PK composta `(company_id, key)` preservando todas as linhas (coluna `key` mantida para os leitores legados).
- Classificação das tabelas: `permissions` segue catálogo global sem coluna; tabelas derivadas via FK (sessões, role_permissions, itens de consumo/inventário/compras, comentários/eventos etc.) seguem sem coluna (escopo vem do pai).
- Sem isolamento de rotas (F2), sem `NOT NULL`/UNIQUE composto novo, sem mudança de UI/branding. Único ajuste fora da migration: `ON CONFLICT(company_id, key)` no upsert de `company.name` do setup (`src/worker/routes/auth.ts`), necessário com a PK composta.
- Testes: `29-saas-foundation.spec.ts` (boot das migrations, empresa padrão, backfill, classificação, compatibilidade de settings/triggers).

## [0.22.0] — 2026-12-21

**Anexos idempotentes (suporte ao offline-first do app)**

- Migration `0034`: coluna nullable `attachments.request_key` + índice único parcial. `POST /api/attachments` aceita `requestKey` (form ou query): reenvio com a mesma chave devolve o anexo existente (`idempotentReplay: true`, HTTP 200) em vez de duplicar — mesmo padrão de `movements`/`consumption_records`.
- Sem mudança para o web (campo opcional; uploads atuais seguem iguais).

## [0.21.0] — 2026-12-21

**Suporte ao app Android do técnico (Facil Técnico)**

- **Login mobile por token (aditivo)**: `POST /api/auth/login` com `{ mobile: true }` devolve `{ token, user, app }` — a mesma sessão do cookie web, transportada via `Authorization: Bearer`. O `requireAuth` aceita Bearer ou cookie (Bearer tem preferência); o fluxo web não muda em nada. Senha errada, throttle e auditoria são os mesmos do login web.
- **Rota pública do APK**: `GET /downloads/facil-tecnico.apk` serve o objeto `downloads/facil-tecnico.apk` do bucket de anexos (instalação por link para teste interno, sem Play Store nesta fase); `run_worker_first` inclui `/downloads/*`.
- O aplicativo em si vive no projeto irmão `D:\DEV\Opencode\FacilTecnico` (Expo/React Native) e não entra neste repositório.
- Testes: `27-mobile-auth.spec.ts` (token válido, contrato web inalterado, senha errada).

## [0.20.3] — 2026-12-20

**Botão Voltar em linha própria, fora da frente do título**

- O `PageHeader` (componente único de todas as telas de detalhe) move o "Voltar" para uma linha discreta acima do título: o título e a descrição passam a ocupar a largura toda, sem o link disputando espaço ao lado.
- Mesma navegação, mesmo destino (`backTo`/`backLabel` inalterados) — só muda a posição. Desktop e mobile validados.

## [0.20.2] — 2026-12-20

**Central de Documentos só dentro de Configurações**

- O item "Central de Documentos" saiu do menu lateral; a área administrativa continua acessível pelo cartão na visão geral de Configurações (e pela URL `/documentos`, com a mesma permissão `documents.view` no backend).
- Menu lateral termina só em Configurações, como era antes da Central existir na lateral.

## [0.20.1] — 2026-12-20

**Menu lateral limpo: Estoque vira módulo único com 4 abas**

- **Um item só no menu** ("Estoque", nos 5 perfis que tinham os três separados), visível para quem tem qualquer uma das permissões do conjunto e destacado ao visitar qualquer rota do módulo. Consumo e Inventário saem do menu principal — nada é removido, só muda de lugar.
- **Quatro abas fixas dentro do Estoque** (componente `StockSubNav`, visual das abas existentes): Posição do estoque · Movimentações · Consumo · Inventário — as duas primeiras continuam sendo as abas internas de `/estoque?tab=...`; as outras duas linkam para as páginas que já existiam, agora com a barra presente também no detalhe do inventário.
- **Permissões preservadas por área**: cada aba só aparece para quem tem a permissão dela; quem não tem `stock.view` (recepção/limpeza) pousa direto no Consumo ao clicar em Estoque.
- **Rotas intactas**: `/estoque`, `/consumo`, `/inventario` e links antigos (dashboard, relatórios, favoritos) seguem funcionando; backend, banco e regras intocados.

## [0.20.0] — 2026-12-19

**Central de Documentos — administração (Etapa D)**

- **Renomear**: muda só o nome de exibição (`display_name`), sem tocar no binário nem nos vínculos; busca encontra pelo nome novo e a origem mostra o nome novo.
- **Arquivar/desarquivar**: sai da visão ativa da Central (filtro por status: ativos/arquivados/excluídos/todos), continua visível e baixável no registro de origem.
- **Exclusão consciente e reversível**: excluir exige confirmação explícita do vínculo (409 sem `force`); a exclusão é lógica (`deleted_at`, migration `0033` com backup prévio do D1) — o arquivo some de tudo, o binário é preservado e `restore` traz de volta. Nada de apagar evidência silenciosamente.
- **Download em lote (ZIP)**: seleção múltipla na Central gera `documentos-selecionados.zip` no servidor (respeitando origem e `documents.download`, teto de 64 MB), auditado como `document.download_batch`.
- **Permissão nova `documents.manage`** (renomear/arquivar/excluir/restaurar) para administração e gerência; todas as operações auditadas (`document.rename/archive/unarchive/delete/restore`).
- Estatísticas ganham arquivados, excluídos e espaço por armazenamento (D1/R2); o limite de anexos continua o de Configurações › Anexos já existente.
- Testes: `26-document-library-admin.spec.ts` (5 cenários) + contagem de permissões do admin em `01-auth` (70 → 71).

## [0.19.0] — 2026-12-19

**Central de Documentos — consulta (Etapa C)**

- **Catálogo somente-leitura** sobre a tabela `attachments` que já existe (`GET /api/document-library` + `/stats`): nenhum arquivo é copiado ou movido; os vínculos com chamados, OS, checklist, compras, inventário, consumo, patrimônio e suporte continuam funcionando como antes.
- **Permissões reais no backend**: novas `documents.view`/`documents.download` (migration `0032`, backup do D1 antes; só administração e gerência de facilities por padrão). A listagem aplica, linha a linha, a visibilidade do módulo de origem (permissão do módulo + vínculo com o registro + escopo de local); download é auditado (`document.download`) e a prévia não exige download.
- **Interface** (`/documentos`, no menu de Configurações): totais (arquivos, PDFs gerados, enviados, espaço), busca por nome e filtros por módulo, tipo, responsável e período; prévia de imagem/PDF/texto e download; origem clicável para o registro.
- Sem renomear/arquivar/excluir nesta etapa (Etapa D, após validação).
- Testes: `25-document-library.spec.ts` (permissões, filtros, download auditado e visibilidade por origem com concessão temporária).

## [0.18.0] — 2026-12-19

**Duplicação inteligente de chamados e ordens de serviço (Etapa B)**

- **Menu ⋮ ganha "Duplicar chamado"/"Duplicar OS"** com janela de confirmação em dois modos: **rápida** (cria agora com os dados compatíveis) e **personalizada** (revisa título, descrição, categoria/local/prioridade no chamado; título, descrição, local, responsável, prioridade, planejamento, material e observações na OS).
- **Endpoints** `POST /api/tickets/:id/duplicate` e `POST /api/workorders/:id/duplicate` reusam as validações de criação (categoria/local ativos, escopo, responsável válido) e as permissões próprias (`tickets.create`/`workorders.create` + visibilidade do original).
- **Cópia limpa**: código novo, estado inicial, sem histórico, comentários, consumo de estoque, evidências, vínculo com chamado/OS pai; checklist da OS renasce desmarcado com etapas novas. Origem registrada só na auditoria do registro novo (`ticket.duplicate`/`work_order.duplicate` com `sourceId`/`sourceCode`) — o original não muda.
- Anexos não são copiados nesta etapa. Sem migration.
- Testes: `24-duplication.spec.ts` (5 cenários: rápida/personalizada dos dois módulos, permissões, integridade do original).

## [0.17.1] — 2026-12-19

**Refinamento dos PDFs: documento operacional, não dump do registro**

- **Visual preservado** (cabeçalho institucional, logo, tipografia, cores, paginação, geração/salvamento/download idênticos); mudou só o conteúdo do corpo.
- **Fora do documento operacional**: histórico completo de eventos/auditoria, comentários de execução da OS e seções vazias ("Nenhum material...", checklist vazio, resultado ausente). Os dados continuam no sistema — só não são impressos.
- **OS reorganizada**: identificação com solicitante/unidade/local e relações (chamado pai/filhas) em linha discreta; "Descrição e escopo" em destaque; Planejamento × Execução efetiva separados; checklist só com a situação atual; materiais em **tabela** (Material/Qtd./Unidade/Local) só quando existem; nova seção final **Responsáveis e aceite** com linhas para assinatura manual (nada inventado).
- **Chamado**: unidade na identificação, responsável omitido quando não atribuído, "Descrição da solicitação", Atendimento só com conteúdo; histórico removido.
- **Anexos**: PDFs gerados anteriormente não se listam como evidência do documento atual (sem referência circular).
- Sem mudança de API/banco/regras; estrutura preparada para futuros Relatório de Conclusão/Auditoria separados.

## [0.17.0] — 2026-12-19

**Impressão profissional em PDF (Etapa A) — chamado e OS**

- **Geração real no servidor** (`src/worker/documents.ts`, pdf-lib): PDF estruturado com layout próprio — cabeçalho institucional, identificação, descrição, atendimento/execução, checklist, materiais, anexos, resultado/resolução, histórico e rodapé com paginação — nunca captura de tela. Endpoints `POST /api/documents/tickets/:id` e `/api/documents/workorders/:id` geram, **salvam a cópia como anexo do registro** e auditam (`document.generate`); prévia, download e impressão usam o download de anexos já existente.
- **Menu ⋮ ganha "Imprimir / PDF"** nas duas telas de detalhe: diálogo com prévia embutida, Baixar PDF e Imprimir (`DocumentPrintDialog` compartilhado). O PDF gerado aparece na seção Anexos.
- **Identidade institucional**: novas configurações `company.legal_name`, `company.trade_name`, `company.cnpj`, `company.address`, `company.phone`, `company.email` (Configurações › Geral, migration `0031` com backup prévio do D1) — campo vazio é omitido do documento; logo do sistema embutido quando o asset está disponível.
- **Segurança**: mesma visibilidade da tela de origem (ticket: solicitante/responsável/`view_all` + escopo de local; OS: `workorders.view` + escopo); comentário interno só entra no PDF para `tickets.view_all`; todo texto do usuário é escapado/sanitizado para o PDF.
- Testes: `23-documents.spec.ts` (3 cenários: chamado com interno oculto × gestão, permissão cruzada negada, OS com checklist/histórico/origem).

## [0.16.1] — 2026-12-19

**Cabeçalhos limpos nas telas de detalhe (chamado e OS)**

- **Ações contextuais no cabeçalho**: chamado mostra Gerar OS (principal) + Resolver (secundário) e o resto no menu ⋮; OS mostra a ação conforme a situação (Iniciar OS → Concluir OS + Pausar → Retomar execução), com Editar/Mudar situação/Cancelar no ⋮. Novo componente reutilizável `OverflowMenu` (fecha ao clicar fora/Esc/escolher; some quando não há item).
- **Ações junto ao conteúdo**: Atribuir/Alterar responsável saiu do cabeçalho para a ficha do registro; Registrar material virou "+ Adicionar" dentro da própria seção Material utilizado (chamado e OS). Nenhuma funcionalidade removida — mesmos diálogos, handlers e permissões.
- **Atalho recíproco reforçado**: na ficha da OS, "Chamado de origem" vira link para o ticket; na lista de ordens, o código do chamado também é clicável. Espelha o cartão de execução do chamado (0.16.0).
- Sem mudança de API, banco ou permissões; sem estados novos. Editar chamado/duplicar/imprimir não existem na UI atual e não foram inventados.

## [0.16.0] — 2026-12-19

**Chamado acompanha a ordem de serviço — e se encerra sozinho**

- **Acompanhamento no chamado**: ao converter um chamado em ordem de serviço, a tela do chamado ganha o cartão "Execução da ordem de serviço" com a OS principal e todas as filhas (situação, responsável, prioridade, datas, resultado/cancelamento, progresso do checklist) e a linha do tempo mesclada das movimentações. Quem tem `workorders.view` ganha atalho para a ordem completa; o solicitante — sem essa permissão — acompanha tudo sem sair do chamado (nada de API de ordens liberada: o payload continua preso à visibilidade do ticket).
- **Encerramento automático**: quando a OS principal e todas as filhas estão concluídas, o chamado sai de `converted` para `resolved` sozinho (resultado da OS, auditoria `ticket.auto_resolve`, aviso ao solicitante); se a execução é cancelada por completo, o chamado vai para `cancelled` (`ticket.auto_cancel`). Filha ainda aberta mantém o chamado convertido e visível.
- **Listas coerentes**: o filtro "somente abertos" e os contadores do painel passam a incluir `converted` (a execução continua aberta até terminar).
- Testes: 2 cenários novos em `05-tickets.spec.ts` (acompanhamento com filha + auto-resolução; auto-cancelamento). Sem migration.

## [0.15.6] — 2026-12-03

**Câmera da execução liberada**

- Causa raiz: o cabeçalho `Permissions-Policy: camera=()` bloqueava a câmera para qualquer origem — o navegador nem chegava a pedir permissão. Agora `camera=(self)` no Worker e nos `_headers`; microfone e localização continuam bloqueados.
- O diálogo “Tirar foto” pede a câmera ao abrir (`getUserMedia`), captura o quadro em JPEG e anexa à etapa do checklist (antes/durante/depois).
- Permissão negada ou contexto inseguro (HTTP) agora geram orientação clara no diálogo, em vez de falha silenciosa.
- Teste de segurança cobre o novo `Permissions-Policy`. Sem mudança de banco.

## [0.15.5] — 2026-12-01

**Logo ocupando todo o cabeçalho do menu**

- A marca completa passou de 104×32 para 196×67: ocupa a largura entre o respiro esquerdo e o botão de recolher (12 + 196 + 8 + 28 + 12 = 256px).
- Cabeçalho fixo em 88px nas duas larguras — o menu não pula ao recolher; a gaveta mobile usa a mesma marca grande.
- Símbolo recolhido continua 32×32; a troca animada da 0.15.4 não mudou.
- Sem mudança de API ou de banco.

## [0.15.4] — 2026-12-01

**Logo do menu: marca completa ↔ símbolo, com motion**

- Símbolo quadrado próprio (`logo-mark.webp` claro / `logo-mark-dark.webp` escuro), recortado da marca oficial — em vez de recortar o logo horizontal por CSS.
- Menu aberto mostra a marca completa; recolhido mostra o símbolo. A troca acompanha a coreografia da barra: some com os labels (150 ms), a barra fecha (350 ms) e o símbolo entra a 500 ms, como os ícones.
- Drawer mobile sempre com a marca completa; `prefers-reduced-motion` troca na hora.
- Sem mudança de API ou de banco.

## [0.15.3] — 2026-12-01

**Skeleton em tudo**

- `LoadingBlock` vira skeleton (barras shimmer + rótulo): vale nos ~60 pontos de uma vez; spinner fica só nos botões.
- Sem mudança de API ou de banco.

## [0.15.2] — 2026-12-01

**Progresso no envio de anexos**

- `apiUploadProgress` via XHR (0–100) + `ProgressBar` acessível.
- Barra nos cards de anexos (chamado/OS), na foto do checklist e no chat.
- Sem mudança de API ou de banco.

## [0.15.1] — 2026-11-30

**Offline de verdade (P-30)**

- `sw.js` com precache total injetado no build (shell + todos os chunks com hash): primeira visita offline abre qualquer tela.
- `RouteErrorBoundary` em todas as rotas-mãe: chunk que falhar vira tela "Sem conexão" com "Tentar de novo" — nunca mais tela branca em inglês.
- Sem mudança de API ou de banco.

## [0.15.0] — 2026-11-30

**PWA Fase 2: instalável + offline básico**

- Ícones 192 e 512 (+ maskable com zona de segurança) gerados do símbolo via ffmpeg.
- `sw.js`: navegação rede-primeiro com fallback ao shell; assets em cache; `/api/*` nunca interceptado.
- Manifest completo (180/256/192/512/maskable).
- Sem mudança de API ou de banco. Reversão: tag `pre-uikit`.

## [0.14.1] — 2026-11-30

**Auditoria total dos ícones (pesquisa Lucide oficial)**

- Menu: Estoque vira galpão (`warehouse`), Consumo vira pacote com baixa (`package-minus`), Patrimônio vira templo oficial (`landmark`), Chamados vira bilhete (`ticket`), Ordens vira chave oficial (`wrench`); Inventário/lista e demais mantidos.
- Configurações e cartões: Catálogo vira pacote (`package`), Estrutura vira rede (`network`), Categorias vira etiquetas (`tags`), Aparência/Anexos/Relatórios/Auditoria/Controle/Sair/Atualizar nas versões oficiais (`palette`, `paperclip`, `chart-column`, `shield-check`, `log-out`, `refresh-cw`).
- Gauge removido (sem uso); `HomeIcon`, `PackageIcon`, `StructureIcon`, `TagsIcon` novos.
- Sem mudança de API ou de banco. Reversão: tag `pre-uikit`.

## [0.14.0] — 2026-11-30

**Menu lateral no kit corporate**

- Painel vira home; Estoque pasta; Consumo arquivo; Inventário lista; Patrimônio cadeado; Chamados envelope; Ordens engrenagem; Suporte ajuda; Configurações engrenagem do kit.
- Customs restantes: gauge (card Estrutura), gráfico, escudo, paleta, clipe, refresh, sair, chevron.
- Sem mudança de API ou de banco. Reversão: tag `pre-uikit` + `cherry-pick c534e76`.

## [0.13.2] — 2026-11-30

**Configurações sem duplicação + `/` fora do cache**

- Barra de abas removida (duplicava os cards); navegação só pelos cards, volta por "Voltar às configurações" em cada seção.
- "Voltar ao painel" removido do cabeçalho (o menu lateral já leva ao painel).
- Regra `/` com `no-store` (P-29 complemento: o SPA serve o shell no path `/`).
- Sem mudança de API ou de banco.

## [0.13.1] — 2026-11-30

**Shell fora do cache (P-29)**

- `index.html`, `manifest.webmanifest` e `theme-boot.js` com `no-store`: o PWA instalado parava de abrir o pacote velho (rodapé novo, ícones antigos).
- Sem mudança visual, de API ou de banco.

## [0.13.0] — 2026-11-30

**Kit corporate aplicado (ícones + tokens + skeleton)**

- **Ícones (13 do ui-kit):** close, search, setas, cart, users, bell, menu, plus, download, check, message, send. 16 customs preservados (gauge, ticket, wrench, chart, shield, palette, paperclip, boia, sliders...). Todos os 29 aceitam `className`.
- **Tokens corporate-finance no tema Corporativo:** brand teal (era azul), slate padrão, cantos mínimos, traço 2 sharp.
- **Skeleton** nos 6 painéis + tela de guarda (era spinner genérico).
- Sem mudança de API/banco. Reversão: tag `pre-uikit`.

## [0.12.2] — 2026-11-30

**Remove aba "Administração" duplicada em Configurações**

- A aba mostrava exatamente o mesmo conteúdo da "Visão geral" (`AdministrationSection` só renderizava `OverviewSection`).
- Aba removida; a URL antiga `/configuracoes/administracao` redireciona para `/configuracoes` (favoritos preservados).
- Sem mudança de API/banco.

## [0.12.1] — 2026-11-30

**PWA instalável Fase 1 (manifest, sem service worker)**

- `manifest.webmanifest` (standalone, pt-BR, theme `#0f766e`, ícones 180 + 256).
- `index.html`: link do manifest + `mobile-web-app-capable` + status bar iOS.
- Sem SW nesta fase: prompt automático no Android exige ícone 512 (pendente Fase 2); iOS "Adicionar à Tela de Início" funciona.
- Sem mudança de API/banco.

## [0.12.0] — 2026-11-28

**Ícones novos + tooltip no modo recolhido**

- **Jogo de ícones refeito** (mesmo traço `1.6`, sem extravagância): Painel vira medidor (gauge), Consumo vira recibo, Inventário vira prancheta com check, Patrimônio vira templo (landmark), Chamados/Ordens/Compras/Estoque refinados (ticket, chave, carrinho, pacote), Suporte vira boia (life-buoy), Configurações vira ajustes (sliders).
- **Tooltip no recolhido**: passar o mouse no ícone mostra o nome do item (etiqueta fixa à direita da barra, some ao tirar o mouse, trocar de rota ou expandir). `aria-label` nos links para leitor de tela.
- Sem mudança de API/banco.

## [0.11.5] — 2026-11-28

**Símbolo puro no modo colapsado**

- Container da brand colapsada `32px` → `28px` (igual à altura do logo): o recorte mostra só o círculo "Corp", sem fiapo do texto "Services".
- Sem mudança de API/banco.

## [0.11.4] — 2026-11-28

**Nova coreografia da sidebar: fechar esconde tudo, ícones voltam em cascata**

- **Fechar**: tudo some junto (150ms) → barra recolhe (350ms) → ícones reaparecem em cascata de cima para baixo na barra já fechada (200ms cada, 60ms por posição), já clicáveis (link só arma junto com o próprio ícone).
- **Abrir**: inalterado — barra expande (350ms), depois palavras entram em cascata (250ms cada, 80ms por posição).
- **Ordem**: Configurações continua a numeração do menu principal (`--nav-order`) — entra por último nos dois sentidos (antes o `nth-child` a colocava primeiro).
- Sem mudança de API/banco.

## [0.11.3] — 2026-11-28

**Logo da sidebar sem distorção (proporção preservada)**

- **Causa**: `.brand-logo img` forçava `36×36` quadrado numa logo horizontal `1200×580` — esmagava a marca no modo expandido.
- **Expandido**: altura fixa `32px`, largura automática, `max-width 180px`, `object-contain` alinhado à esquerda — logo horizontal exibida por inteiro.
- **Colapsado**: container `32px` com `overflow hidden` mostra só o símbolo (círculo "Corp"), sem esticar; `28px` de altura.
- **Brand**: `Logo` usa `h-8 w-auto max-w-full object-left`; drawer mobile herda o modo expandido. Sem mudança de API/banco.

## [0.11.2] — 2026-11-28

**Ajuste fino da Brand colapsada: só logo, tamanho de ícone**

- **Brand no modo colapsado**: mantém **apenas o logotipo**, sem nome do sistema ("Facil") nem subtítulo ("Gestão de Facilities"). Logo reduzida ao tamanho dos ícones do menu (24px / `size-6`), centralizada na barra de 88px com padding simétrico. Sem espremer, deformar ou cortar (`object-contain`, `flex-shrink-0`, aspect-ratio preservado).
- **Modo expandido**: inalterado (logo 36px + "Facil" + "Gestão de Facilities").
- **Transição**: logo anima suavemente entre 36px ↔ 24px junto com a barra (350ms, mesma curva), sem alterar tempos/delays do fechar/abrir já aprovados.
- **Acessibilidade**: `alt`/`title` da logo mantidos; `prefers-reduced-motion` respeitado; mobile inalterado.

## [0.11.1] — 2026-11-28

**Sidebar colapsável: fechar espelha abrir + Brand/footer colapsados**

- **Fechamento da sidebar (desktop)**: espelha a abertura aprovada — **Fase 1**: labels somem em cascata reversa (último some primeiro) com fade + slide leve (250ms, gap 60ms), ícones **permanecem visíveis** o tempo todo; **Fase 2**: barra recolhe para 88px (350ms) só DEPOIS dos labels. Nav continua clicável no modo só-ícones (title nativo para tooltip). Sem `opacity: 0` brusco no nav inteiro, sem `display: none` seco nos labels.
- **Brand colapsada**: logo centralizado (h-9 w-9, `object-contain`, `flex-shrink-0`) sem deformação; textos (nome + subtítulo) somem com fade rápido; padding ajustado.
- **Cabeçalho da seção** ("Operação"/"Meu dia"): esconde com fade no colapsado.
- **Footer colapsado**: esconde company/timezone; mantém versão curta centralizada.
- **Velocidade**: fechar total ~1.4s (labels ~1s + barra 350ms), sutil e rápido — não demorado.
- **Abertura inalterada**: barra 350ms + labels cascata 250ms/80ms gap (~1.8s total).

## [0.11.0] — 2026-11-28

**Navegação consistente + sidebar colapsável desktop**

- **Botão "Voltar" universal** (`PageHeader.backTo` + `BackButton`): todas as rotas de detalhe (`:id`) e subseções (`/configuracoes/<secao>`, `/controle`, `/catalogo`, `/estrutura`, `/usuarios`, `/relatorios`, `/auditoria`, `/perfil`, `/ajuda/:id`, `/patrimonio/:id`, módulos LGPD) ganham botão de volta acessível (ícone `ArrowLeftIcon`, `aria-label`, fallback `history.back()` → `/`). Páginas-nível-topo do sidebar (`/`, `/estoque`, `/consumo`, `/inventario`, `/chamados`, `/ordens`, `/compras`, `/patrimonio`, `/ajuda`) não recebem Voltar (navegação via sidebar).
- **Sidebar desktop retrátil** (lg+): botão seta (`ChevronIcon`) colapsa/expande (256 px → 72 px, só ícones, labels com tooltip), motion 180–220 ms `ease-out-soft`, itens em cascata sutil (stagger ~30 ms, translate 6 px + fade), estado persistido em `localStorage.facil.sidebarCollapsed` (default expandido). Mobile drawer inalterado.
- **Motion reutilizado**: tokens `--motion-fast/base/slow`, `--ease-out-soft`, classes `facil-sidebar`, `facil-sidebar-nav`, `facil-sidebar-nav-item` — sem nova biblioteca, respeita `prefers-reduced-motion` (sem delay/stagger).
- **Acessibilidade**: foco visível, `aria-expanded`/`aria-label` no toggle, alvo ≥44 px, navegação por teclado funciona colapsado.
- **Nenhuma rota logada prende o usuário**: validação em 100% das rotas do router.tsx.

## [0.10.5] — 2026-11-28

Correção raiz de dialogs cortados no mobile (P-28): as animações usavam
`fill-mode: both`, que mantém `transform` no contêiner da rota e quebra todo
`position: fixed` dentro dele (diálogos abriam com o topo fora da tela). Troca
para `backwards` em todas as animações — visual idêntico, sem `transform`
retido. Sem mudança de API/banco.

## [0.10.4] — 2026-11-28

Painel de notificações responsivo (P-27): no mobile o dropdown da campainha
passa a ocupar a largura da tela (`fixed inset-x-3`) em vez de ancorar 352 px
à direita do ícone e sair pela borda esquerda; no desktop continua igual.
Sem mudança de API/banco.

## [0.10.3] — 2026-11-28

Cascata de entrada no conteúdo (D-67): cartões, stats, filtros e tabelas entram
um após o outro (8 px, 45 ms por item, teto no 8º) em todas as rotas do sistema
— mesmo gesto do login, mais discreto. Só CSS (`opacity` + `transform`), sem
biblioteca, sem mudança de API/banco. `prefers-reduced-motion` respeitado.

## [0.10.2] — 2026-11-28

Correção de responsividade mobile (P-26/D-66): 25 pontos em 9 arquivos sem
mudança de API/banco. Módulos LGPD empilham no mobile (`flex-col`/`grid-cols-1`,
tabs com scroll, footers com wrap), 4 tabelas de compras rolam dentro do diálogo
(`overflow-x-auto` + `min-w`), header do suporte e footers da estrutura ajustados,
`Pagination` empilha no mobile. `Dialog wide` mantido (já é bottom-sheet no mobile).

## [0.10.1] — 2026-11-28

Versão visível no produto (decisão D-65): o rodapé do login e o rodapé do
sistema mostram `· vX.Y.Z` lendo o `/build-info.json` público do build em
execução (hook `useAppVersion`, falha silenciosa). Sem mudança de banco.

## [0.10.0] — 2026-11-28

Motion de verdade no produto (decisão D-64): entrada animada da página de login
(cartão 420 ms + stagger de 70 ms por campo + logo com pop), transição curta
entre rotas (200 ms, só opacidade + subida) e `prefers-reduced-motion` sem
atrasos de stagger. Sem biblioteca nova: só CSS (`transform` + `opacity`).
Sem mudança de banco.

## [0.9.0] — 2026-10-24

Módulo **LGPD** completo (Lei 13.709/2018) para empresas de contabilidade:
registro próprio de bases legais, operações de tratamento, titulares de dados,
consentimentos, direitos do titular, encarregado (DPO), medidas de segurança e
incidentes. Seis migrations aditivas (`0024` a `0029`), nenhuma destrutiva;
sem tabelas existentes alteradas; não publicado ainda (pendente da decisão do
titular).

### Adicionado

- **LGPD — Base legal (Art. 7º)** (`src/worker/legal.ts`, `routes/legal.ts`,
  `client/pages/legal.tsx`): catálogo de bases legais (consentimento, contrato,
  obrigação legal, interesse legítimo etc.) e operações de tratamento vinculadas
  a exatamente uma base legal ativa, com finalidade, categorias de dados e
  titulares, prazo de guarda e controlador. Permissões `legal.view` /
  `legal.manage`. Migração `0024_legal_basis.sql`.
- **LGPD — Consentimento (Art. 8º)** (`src/worker/consents.ts`,
  `routes/consents.ts`, `client/pages/consents.tsx`): titulares de dados e
  consentimentos vinculados a uma operação e base legal 'Consentimento', com
  meio, versão do texto, cláusula destacada quando escrito, ônus da prova do
  controlador e revogação a qualquer momento (nunca apagado). Permissões
  `consent.view` / `consent.manage`. Migração `0025_consents.sql`.
- **LGPD — Encarregado (DPO) (Art. 41)** (`src/worker/dpo.ts`,
  `routes/dpo.ts`, `client/pages/dpo.tsx`): cadastro do encarregado com nome,
  contato, departamento, período de vigência e ativo/inativo; apenas um
  encarregado ativo por vez, desativação preserva o histórico. Permissões
  `dpo.view` / `dpo.manage`. Migração `0026_dpo.sql`.
- **LGPD — Direitos do titular (Arts. 18/19)** (`src/worker/data_subject_requests.ts`,
  `routes/dsr.ts`, `client/pages/data-subject-requests.tsx`): solicitações de
  acesso, correção, eliminação, portabilidade, revogação, informação e
  consequências, com prazo de 15 dias calculado automaticamente, status e
  resposta. Permissões `dsr.view` / `dsr.manage`. Migração
  `0027_data_subject_requests.sql`.
- **LGPD — Medidas de segurança (Arts. 46/49)** (`src/worker/security_measures.ts`,
  `routes/sec.ts`, `client/pages/security-measures.tsx`): inventário de medidas
  técnicas e administrativas com tipo, categoria, status de implementação,
  responsável, periodicidade de revisão e evidência; nunca apagadas, apenas
  desativadas com motivo. Permissões `sec.view` / `sec.manage`. Migração
  `0028_security_measures.sql`.
- **LGPD — Incidentes de segurança (Art. 48)** (`src/worker/security_incidents.ts`,
  `routes/incident.ts`, `client/pages/security-incidents.tsx`): registro de
  incidentes com os seis elementos da comunicação obrigatória (natureza dos
  dados afetados, titulares envolvidos, medidas de proteção, riscos, motivo da
  demora e medidas de reversão/mitigação), comunicação à ANPD e aos titulares,
  gravidade e status. Permissões `incident.view` / `incident.manage`. Migração
  `0029_security_incidents.sql`.
- **Rotas da API**: `/api/legal`, `/api/consent`, `/api/dpo`, `/api/dsr`,
  `/api/sec`, `/api/incident` com validação Zod e `requirePermission`; contrato
  de API confere 69 caminhos do cliente contra 178 rotas do worker
  (`check:api` OK).
- **Qualidade**: `npm run check` verde (typecheck, lint, `check:api`,
  69×178 rotas); `npm run build` verde; testes de unidade do D1 falham por erro
  pré-existing de FOREIGN KEY no setup de teste (não relacionado a estas
  migrations).

### Alterado

- `package.json`, `package-lock.json`: versão `0.8.0` → `0.9.0`.
- `src/shared/permissions.ts`: 12 novas permissões (`legal`, `consent`, `dpo`,
  `dsr`, `sec`, `incident` × view/manage); catálogo sobe para 60 permissões.
- `src/shared/types.ts`: novos tipos TypeScript para todas as entidades LGPD.
- `src/client/app/router.tsx`: novas rotas `/legal`, `/consent`, `/dpo`, `/dsr`,
  `/seguranca`, `/incidentes` com guarda de permissão.

## [0.8.0] — 2026-10-24

Módulo **Patrimônio** completo (a fundação com migration `0023` entrou na 0.7.1):
API `/api/assets`, telas `/patrimonio` e `/patrimonio/:id`, integração com a
Central de Controle e testes de integração. Ativos têm código sequencial
(`PAT-2026-000001`), etiqueta, categoria, local, responsável, aquisição, garantia,
fornecedor e dados técnicos; toda operação vira uma movimentação no histórico
com auditoria. Ativos **nunca são excluídos**: `baixado`/`descartado` são
terminais, exigem `assets.manage` e preservam o histórico. Categorias são criadas
e editadas em `/patrimonio`; a exclusão com prévia de impacto fica na aba
**Categorias de patrimônio** da Central de Controle (`asset_category`).

### Adicionado

- **API de patrimônio** (`src/worker/routes/assets.ts`): listagem com busca,
  filtros (categoria, situação, condição, criticidade, local, responsável),
  paginação e resumo; detalhe; criação/edição; opções para seletores; CRUD de
  categorias; transferência de local, atribuição de responsável, mudança de
  situação/condição, manutenção e conferência de inventário.
- **Escopo e permissões**: `assets.view`, `assets.manage` e `assets.move`, com
  restrição por local quando o usuário tem escopo; movimentações exigem
  `assets.move`, cadastro/edição e baixa exigem `assets.manage`.
- **Histórico auditável**: cada operação grava `asset_movements` e auditoria na
  mesma transação, com autor, motivo e resumo da mudança.
- **Interface** (`src/client/pages/assets.tsx`): lista com indicadores e
  filtros, detalhe com identificação, aquisição/garantia, histórico e anexos,
  formulário de ativo, diálogos de movimentação, gestão de categorias e card
  **Ações do ativo**.
- **Anexos de ativo**: entidade `asset` no módulo genérico
  `/api/attachments` (nota fiscal, termo, fotos e laudos).
- **Central de Controle**: entidade `asset_category` com prévia de impacto;
  categoria com ativos é arquivada, sem apagar o histórico.
- **Testes**: `tests/22-assets.spec.ts` (10 testes), total **204 testes em 24
  arquivos**.

### Corrigido

- Datas sem hora em movimentações são normalizadas para meio-dia UTC, evitando
  exibir o dia anterior no fuso do Brasil (UTC-3).
- Histórico e tabela de categorias ajustados para telas pequenas, sem rolagem
  horizontal nem ações cortadas no celular.

## [0.7.5] — 2026-10-23

Captcha como camada final (D-15): validação de Turnstile no login e na abertura
de chamados públicos (`/suporte`), desligado por padrão. O administrador ativa
em Configurações com `captcha.enabled` e as chaves `captcha.site_key` /
`captcha.secret_key`; sem elas, nada muda no fluxo atual.

### Adicionado

- **Validação de captcha no login** (`POST /api/auth/login`): quando habilitado,
  exige token válido antes de qualquer tentativa de autenticação; falha registra
  auditoria (`login_captcha_failed`).
- **Validação de captcha na abertura de chamado público** (`POST
  /api/support/requests`): quando habilitado e o solicitante não tem sessão,
  exige token válido; falha registra auditoria (`support.request.captcha_failed`).
- **Configurações**: `captcha.enabled` (boolean), `captcha.site_key` (string),
  `captcha.secret_key` (string secreta, não exposta na API).
- **Módulo de validação** (`src/worker/captcha.ts`): verifica o token junto ao
  provedor (Cloudflare Turnstile por padrão) com fallback seguro em caso de
  indisponibilidade.

### Configuração pendente (titular)

No painel de Configurações do sistema: `captcha.enabled = true`,
`captcha.site_key` (site key do Turnstile) e `captcha.secret_key` (secret key,
não exibida após gravada). Sem essas três, o captcha permanece desligado.

## [0.7.4] — 2026-10-23

Consumidor do `integration_outbox` (Fase 3 do plano de melhorias): um trigger
cron a cada 5 minutos processa os eventos pendentes (`pending`) e os envia para
o sistema de integração externo (ServiceNow/NetSuite/middleware), autenticado
por `TICKET_INTAKE_KEY` (secret do Worker). Endpoint `POST
/api/integrations/outbox/process` permite disparo manual pelo administrador.
Inclui idempotência (`idempotency_key`), marcação `processing` para evitar
execução duplicada, retry com backoff exponencial e `failed` após o limite de
tentativas. Como as chaves de integração ainda não foram informadas pelo
titular, o consumidor pula silenciosamente sem elas (não trava o Worker).

### Adicionado

- **Consumidor do outbox** (`src/worker/outbox-consumer.ts`, cron `*/5 * * * *`):
  lê eventos pendentes, envia com a chave de integração, confirma (`sent`) ou
  reagenda/falha (`failed`) com backoff.
- **Endpoint de disparo manual** (`POST /api/integrations/outbox/process`):
  admin pode forçar o processamento fora do ciclo do cron.
- **Testes:** `tests/16-outbox-consumer.spec.ts` (2 testes: sem chave pula sem
  processar; não altera o banco quando pula).

### Configuração pendente (titular)

Configurar no Cloudflare (Worker → Settings → Secrets/variáveis de ambiente):
`TICKET_INTAKE_KEY` (chave de autenticação do destino) e
`SERVICENOW_INSTANCE_URL` (URL base da instância). Sem elas, o outbox segue
gravando eventos mas ninguém os consome — mesmo comportamento de antes, sem
quebra.

## [0.7.3] — 2026-10-23

Anexos também em ordens de serviço (Fase 5 do plano de melhorias): a tela da OS
ganhou o card de anexos (upload/download/remoção) reutilizando o módulo genérico
`/api/attachments`, com controle de entidade, limite configurável
(`attachments.max_bytes`, padrão 20 MB), restrição de documentos
(`attachments.documents` para não-imagem) e auditoria de upload/remoção. Não
houve mudança de banco: a tabela `attachments` já suporta `entity_type =
work_order` desde o módulo original de anexos.

### Adicionado

- **Card de anexos na tela da OS:** upload de arquivo (imagem livre; documento
  exige `attachments.documents`), listagem, download e remoção com diálogo de
  confirmação, espelhando o card de chamados.
- **Testes:** `tests/15-workorder-attachments.spec.ts` (5 testes: upload de
  imagem e documento pelo gestor, imagem liberada/documento bloqueado para o
  técnico, remoção com auditoria, download exige permissão, gravação no D1).

## [0.7.2] — 2026-10-23

CI no GitHub Actions: cada push ou PR na `main` roda o pipeline completo de
qualidade antes de qualquer deploy manual.

### Adicionado

- **Workflow de CI (`.github/workflows/ci.yml`):** `npm ci`, `npm run check`
  (typecheck worker+cliente, ESLint, contrato de rotas da API e a suíte de
  testes com Miniflare) e `npm run build`, em Node 24 com cache de dependências,
  `permissions: contents: read` e limite de 20 minutos por execução. O deploy
  permanece manual (`npm run deploy`, com assinatura) — o CI é o gate de
  qualidade, não o publicador.

## [0.7.1] — 2026-10-23

Infraestrutura de anexos habilitada em produção e fundação do módulo de
Patrimônio. Única mudança visível para o usuário final: anexos do chat de
suporte deixam de responder 503 e passam a gravar/ler do R2.

### Adicionado

- **R2 em produção:** bucket `facil-attachments` criado e binding `ATTACHMENTS`
  habilitado no `wrangler.jsonc` (tipos regenerados com `npm run types`).
  Verificado ponta a ponta na URL publicada: criação do pedido de suporte,
  upload de anexo, listagem e download com conteúdo íntegro.
- **Fundação do Patrimônio (migration 0023):** categorias de patrimônio com 9
  padrões, tabela `assets`, histórico `asset_movements` e permissões
  `assets.view`/`assets.manage`/`assets.move` (admin e gerente de facilities),
  exibidas no catálogo de permissões. Constantes compartilhadas em
  `src/shared/assets.ts`. Rotas e interface do módulo ficam para release
  futura; nenhum código referencia as tabelas ainda.

### Corrigido

- Contagem de permissões do admin no teste de autenticação atualizada de 53
  para 56, acompanhando o catálogo com o grupo Patrimônio.

## [0.7.0] — 2026-10-22

Controle do sistema com exclusão segura e devolução da compra para ajuste do
solicitante. Administradores ganham uma tela única para excluir cadastros com
prévia de impacto; o histórico nunca é apagado. O gestor de Compras pode
devolver a solicitação ao solicitante, que corrige os dados e reenvia para a
mesma fila de aprovação.

### Adicionado

- **Controle do sistema (`/controle`):** tela administrativa com abas para
  locais, unidades, tipos de local, setores, categorias de produto, unidades de
  medida, fornecedores, produtos, centros de custo, formas de pagamento,
  categorias de chamado e usuários. Busca, filtro de excluídos e prévia de
  impacto antes de confirmar.
- **Exclusão segura:** o servidor recalcula o impacto e decide entre exclusão
  física (sem referências) e arquivamento (`deleted_at`/`deleted_by`) quando há
  histórico. Registros arquivados saem das listas e seletores, mas chamados, OS,
  compras e movimentações continuam exibindo o nome original com `(excluído)`.
- **Bloqueios e avisos:** saldo de estoque e registros filhos ativos impedem a
  exclusão; cada ação grava auditoria, motivo opcional e notifica os demais
  administradores ativos.
- **Múltiplos administradores:** o perfil Administrador do sistema pode ser
  atribuído pela tela de usuários; o sistema impede remover/rebaixar o último
  administrador e impede a autoexclusão.
- **Devolução para ajuste:** o gestor de Compras devolve a solicitação ao
  solicitante com motivo (mínimo 5 caracteres). A solicitação sai das filas, o
  solicitante vê o aviso, corrige cabeçalho/itens e reenvia; ela volta direto à
  fila do gestor, sem repetir a triagem.
- **Fila “Devolvidas para ajuste”** no painel e na tela de compras, com filtro
  `stage=returned` na API.
- **Ajuste do solicitante:** diálogo para editar local, data, prioridade,
  justificativa, observações e itens (produto, quantidade e unidade), com
  `PUT /api/purchases/:id/items` restrito a rascunho ou devolvida.
- **Migration 0022:** colunas de devolução e de arquivamento nos cadastros
  mestres, com índices para listas e impacto.

### Alterado

- Listas de estrutura, catálogo, usuários e setores ignoram registros
  arquivados; o histórico resolve o nome original e sinaliza a exclusão.
- Itens de compra sem `uom_id` explícito herdam a unidade do produto, inclusive
  no ajuste pós-devolução.
- O diálogo de decisão do gestor ganhou a opção **Devolver ao solicitante para
  ajuste**; o envio simples fica oculto enquanto a solicitação está devolvida.
- Contadores de fila excluem devolvidas; o painel do gestor mostra apenas o que
  realmente aguarda decisão.

### Corrigido

- Cabeçalho da solicitação devolvida agora exibe o selo **Devolvida ao
  solicitante** em vez de “Pendente de aprovação”, e a “Próxima etapa” não
  aponta para o gestor enquanto o solicitante precisa agir.
- Rótulos e acentuação do controle do sistema; contagem de referências exibida
  sem concordância incorreta (“1 chamados”).
- Botão de arquivamento usa a ação primária; vermelho fica reservado à exclusão
  definitiva.

### Testes

- `tests/21-control.spec.ts`: 7 cenários cobrindo múltiplos administradores e
  proteção do último admin, exclusão física versus arquivamento, preservação do
  histórico com `locationDeleted`, bloqueio por estoque, notificação aos
  administradores, devolução → ajuste → reenvio → fila do gestor, motivo
  obrigatório, filtro `stage=returned` e unidade resolvida no item.
- Suíte completa: **187 testes em 21 arquivos**.

## [0.6.0] — 2026-10-21

Fluxo de compras v3 completo: triagem do comprador, aprovação/refinamento do
gestor de Compras, execução pelo comprador e recebimento com normalização de
itens fora do catálogo.

### Adicionado

- **Triagem de Compras:** nova etapa entre o envio do solicitante e a aprovação
  do gestor de Compras. O comprador/analista ajusta nome, descrição, quantidade
  e unidade, vincula itens fora do catálogo a um produto existente, cadastra um
  produto novo ou remove itens. A solicitação só segue com ao menos um item.
- **Aprovação e refinamento do gestor de Compras:** o gestor revisa a
  necessidade, edita itens e quantidades, define o destino de cada item
  (cotação/compra direta), a forma de pagamento, o centro de custo e a conta
  contábil antes de liberar o comprador.
- **Solicitar alinhamento:** o gestor pode devolver a solicitação ao solicitante
  com uma observação (mínimo 5 caracteres) sem sair da etapa `purchasing`. A
  ação notifica solicitante e responsável pela triagem, registra auditoria,
  outbox e evento na linha do tempo, e a solicitação continua na fila de
  aprovação.
- **Normalização no recebimento:** itens de texto livre podem ser vinculados a
  um produto existente ou cadastrados na hora, com unidade de medida. O vínculo
  (`product_id` + `uom_id`) é permanente no item da solicitação e o recebimento
  gera movimentação de estoque para o produto normalizado.
- **Migration 0021:** colunas de triagem (`triage_completed_at`,
  `triage_completed_by`) e índice da fila; solicitações em voo no estágio
  `manager` são encaminhadas para a triagem.

### Alterado

- **Ordem do fluxo v3:** `submit → triage → purchasing → buyer → receipt`. A
  aprovação do gestor do setor e a etapa de direção deixam de existir no v3;
  solicitações v1/v2 continuam no fluxo anterior.
- **Modo de compra por item:** ao escolher cotação, orçamento ou compra direta,
  o destino dos itens acompanha a escolha; o gestor ainda pode ajustar item a
  item depois. Aprovações novas ficam consistentes entre o modo da solicitação
  e o dos itens.
- **Formulário do solicitante:** quantidade aceita vírgula decimal; itens
  manuais sem produto recebem o selo "Fora do catálogo"; o envio mostra a
  mensagem "enviada para Compras".
- **Detalhe da solicitação:** cabeçalho com badges de status, setor, etapa,
  prioridade, modo e pagamento; tabela densa em largura total, sem rolagem
  horizontal; ficha e linha do tempo preservadas.

### Corrigido

- `PageHeader` não envolve mais conteúdo rico em `<p>`, eliminando o aviso de
  hidratação `<div> cannot be a descendant of <p>` no detalhe de compras.
- Datas puras continuam formatadas em UTC; a data desejada não recua um dia.
- Edição de itens no recebimento não perde o produto/unidade selecionados ao
  alternar entre produto existente e cadastro novo.

### Validação

- `npm run check` verde: **180/180 testes em 20 arquivos**, typecheck, lint e
  contrato de API (53 caminhos do cliente × 135 rotas do worker).
- `npm run build` verde.
- Verificação Playwright ponta a ponta: criação com entrada em lote e itens
  fora do catálogo, triagem, pedido de alinhamento, aprovação com compra direta,
  pedido por fornecedor e recebimento com vínculo a produto existente e cadastro
  rápido com unidade, incluindo conferência de estoque e linha do tempo.

## [0.5.0] — 2026-10-21

Usabilidade de Compras: formulário do solicitante simplificado, entrada de itens
em lote e detalhe da solicitação sem rolagem horizontal.

### Adicionado

- **Entrada de itens em lote:** cole a lista completa, clique em "Processar lista"
  e revise quantidade/unidade em uma tabela editável antes de confirmar.
- **Vínculo automático com o catálogo:** cada linha é associada ao produto por
  nome, palavras-chave ou SKU; itens sem correspondência viram texto livre com o
  selo "Fora do catálogo" e seguem no fluxo normalmente.
- **Seleção de produto por linha:** o `ProductPicker` permite trocar ou limpar o
  produto associado sem perder a descrição da linha.

### Alterado

- **Formulário do solicitante (v3):** mostra apenas Local de destino, Data
  desejada, Prioridade, Justificativa (obrigatória), Observações e itens. Setor,
  forma de pagamento, modo de compra, centro de custo, conta contábil e
  observação de orçamento saem da criação — o setor vem do login e os demais
  campos são definidos por Compras na autorização.
- **Criação v3:** `purchaseMode` e `paymentMethodId` ficam nulos até a
  autorização do responsável de Compras; campos administrativos enviados por
  engano são ignorados nesse fluxo, preservando v1/v2.
- **Detalhe da solicitação:** cabeçalho com identificador, solicitante e data,
  seguido de badges de status, setor, etapa e prioridade; justificativa em
  destaque na faixa "Próxima etapa", acima dos itens. Grade lateral apenas a
  partir de `2xl`, colunas `min-w-0` e tabela densa para eliminar a rolagem
  lateral entre 1280 e 1536.
- **Justificativa** passou a usar área de texto e continua obrigatória no envio
  (rascunho pode ser salvo sem ela).

### Corrigido

- Datas puras (`YYYY-MM-DD`), como a data desejada, eram formatadas no fuso local
  e podiam recuar um dia; agora usam UTC na exibição.
- Itens de texto livre duplicavam o campo de descrição no formulário.

### Validação

- `npm run check` verde: **175/175 testes em 20 arquivos**, typecheck, lint e
  contrato de API (53 caminhos do cliente × 135 rotas do worker).
- Verificação visual em 1440×900 e 390×844: formulário simplificado, entrada em
  lote com itens de catálogo e texto livre, detalhe sem rolagem horizontal e
  fluxo ponta a ponta de criação/envio.

## [0.4.0] — 2026-10-21

Compras por setor (v3) com autorização de Compras e chat de suporte em tempo real.

### Adicionado

- **Compras v3 por setor:** o gestor do setor cria e envia; o responsável de
  Compras autoriza antes de qualquer cotação; o comprador monta, envia para
  aprovação e acompanha o pedido; o estoque confere e lança a nota fiscal.
- **Setores e gestores:** `departments` e `department_managers` permitem que um
  gestor responda por vários setores. A visibilidade é por setor, e a equipe de
  Compras vê a fila inteira.
- **Formas de pagamento:** `payment_methods` com `requires_authorization` e
  `requires_quote`; a forma bloqueia compra direta quando exige cotação.
- **Cotação e orçamento:** cotação exige pelo menos 2 propostas; orçamento
  aceita fornecedor único em fluxo separado. A aprovação da cotação v3 cria a
  adjudicação dos itens e envia ao comprador.
- **Compra direta v3:** o responsável de Compras autoriza sem cotação e envia
  direto ao comprador, respeitando a forma de pagamento.
- **Recebimento com nota fiscal:** número, série, data, total e local de entrega;
  o lançamento atualiza solicitação, pedido e itens.
- **Chat de suporte em tempo real:** Durable Object `SupportRoom` com
  WebSocket, indicador de digitação, presença e fallback de polling de 60s nas
  páginas de suporte interno e acompanhamento público (`/ajuda/:id` e
  `/suporte/acompanhar/:token`). As mensagens continuam persistidas no D1.
- **Próxima etapa explícita:** o detalhe da solicitação mostra a etapa, o
  responsável e a ação esperada.
- Permissões novas: `purchases.approve_department` (gestor/admin) e
  `purchases.receive` para o perfil de estoque.

### Alterado

- O fluxo v3 é o padrão; v1 e v2 continuam disponíveis por
  `workflow_version` + `flow_revision`.
- E-mails e notificações internas são gravados em `email_outbox` na mesma
  transação D1 e entregues após o commit.
- A ficha da solicitação v3 mostra “Aprovação de Compras” em vez do status
  corrente, evitando confundir a última decisão com o pedido.

### Validação

- `npm run check`: typecheck, lint, contrato de API e **175/175 testes** em 20
  arquivos (incluindo o fluxo v3 completo com gestor multi-setor e estoque, e o
  broadcast de mensagem/digitação do WebSocket).
- `npm run build` e `npm run verify` antes da publicação.
- Verificação visual no navegador do fluxo completo: gestor → Compras →
  2 propostas → aprovação → pedido → recebimento com nota fiscal.

## [0.3.0] — 2026-10-20

Solicitação de itens que ainda não existem no catálogo, sem bloquear a compra.

### Adicionado

- Alternativa **Item fora do catálogo** no formulário de nova solicitação, com
  descrição obrigatória, quantidade e unidade.
- Aviso explícito de que o item será cadastrado durante o processo de compra ou
  no recebimento.
- A busca de produto sem resultado oferece **Solicitar este item fora do
  catálogo**, aproveitando o texto digitado.
- Teste do fluxo v2 para solicitação apenas com descrição.

### Alterado

- Itens sem `product_id` seguem cotação, adjudicação e pedido usando a descrição
  informada; o recebimento cria o produto e o vincula ao item.

### Validação

- `npm run check`: typecheck, lint, contrato de API e **169/169 testes** em 18
  arquivos.
- `npm run build` e `npm run verify` antes da publicação.

## [0.2.0] — 2026-10-20

Fluxo corporativo de compras, preparação de ERP/chamados e identidade visual da
CorpServices Group.

### Adicionado

- Fluxo de compras **v2**: solicitante → gestor do setor → direção (necessidade
  e orçamento) → compras → comprador → recebimento.
- Caminho alternativo de envio direto do gestor para a triagem de compras.
- A triagem de compras pode devolver a solicitação à direção ou autorizar a
  compra direta.
- Autorização de **compra direta** sem cotação pelo gestor de compras.
- Centro de custo, conta contábil, observações de orçamento e situação
  financeira na solicitação.
- Adjudicação **item a item**, com fornecedores diferentes na mesma solicitação.
- Pedidos por fornecedor (`purchase_orders` / `purchase_order_items`) com total
  em centavos, centro de custo e conta contábil.
- Recebimento vinculado ao pedido, com atualização de saldo, status do pedido e
  conclusão automática da solicitação.
- Novos perfis `operations_director` (Diretor de Operações) e
  `purchasing_manager` (Gestor de Compras).
- Novas permissões: `purchases.view_all`, `purchases.authorize`,
  `purchases.award` e `purchases.direct`.
- Painel “Sua fila de compras” por permissão e atualização de permissões da
  sessão ao recuperar foco e a cada 60 segundos.
- Outbox transacional e idempotente (`integration_outbox`) para NetSuite,
  ServiceNow e integradores futuros.
- Interface administrativa do outbox (`/api/integrations/outbox` e ack).
- Intake externo de chamados (`/api/intake/tickets`) com chave de serviço,
  idempotência por `source + externalRef`, limite por IP e evento de outbox.
- Documentação `docs/COMPRAS.md`, `docs/INTEGRACOES.md` e README de handoff.
- Identidade visual CorpServices Group: logos, favicon, capa da home e papel de
  parede do login com as mídias fornecidas.

### Alterado

- Solicitações novas usam `workflowVersion: 2` por padrão; o fluxo v1 continua
  disponível com `workflowVersion: 1`.
- O perfil `manager` deixou de ter `purchases.order` e `purchases.receive`:
  aprovação de necessidade não se confunde com execução da compra.
- O catálogo de permissões passou de 48 para **52**.
- A instalação inicial ignora o usuário técnico `user_intake`, que não é conta
  de login e pode existir antes do primeiro administrador.
- A limpeza do banco de testes preserva a ordem das chaves estrangeiras das
  novas tabelas de compras e integrações.
- Cobertura de testes passou a incluir o fluxo v2 e o intake externo.

### Corrigido

- A autorização de compra direta agora força todos os itens ativos para
  `purchase_mode = 'direct'`, evitando item em cotação sem cotação.
- Decisões de gestor e direção sem detalhamento de item usam **cotação** como
  destino padrão; compra direta passa a ser uma escolha explícita.
- O pedido usa o preço da proposta adjudicada e recusa preço divergente.
- O centro de custo e a conta contábil da solicitação agora são gravados também
  no pedido, como o outbox e a exportação ao ERP esperam.
- O envio do gestor para a direção restaura o roteamento padrão.
- O intake trata chamadas concorrentes com o mesmo `externalRef` como duplicata,
  em vez de erro 500.
- Testes legados de relatórios e compras declaram explicitamente o fluxo v1.
- O reset de testes remove pedidos, recebimentos, adjudicações, outbox e eventos
  de intake na ordem correta.

### Validação

- `npm run check`: typecheck, lint, contrato de API e **168/168 testes** em
  **18 arquivos**.
- Migration `0019_purchase_workflow.sql` aplicada no D1 local e no D1 remoto
  `facil-db` (4 centros de custo, 52 permissões, 2 perfis novos).
- Backup lógico do D1 remoto gerado antes da migration.
- `npm run build` e release assinada com Ed25519.

### Limitações conhecidas

- R2 desativado: anexos do chat de suporte retornam `503 R2_UNAVAILABLE`.
- Sem domínio próprio e sem Cloudflare Access; URL `*.workers.dev`.
- `TICKET_INTAKE_KEY` não configurada em produção: intake retorna
  `503 INTAKE_DISABLED` até o segredo ser criado.
- Outbox sem consumidor automático; a confirmação é administrativa.
- Sem integração NetSuite homologada e sem mapeamento fiscal.
- Sem CI: o deploy oficial é `npm run deploy` (assina, valida, compila e publica).

## [0.1.2] — 2026-10-20

### Corrigido

- Rodapé do login passa a usar o nome configurado da empresa, em vez de um
  texto fixo. Com a configuração atual, exibe **CorpServices Group**.
- Metadados de autoria e documentação alinhados ao nome **CorpServices Group**.

## [0.1.1] — 2026-10-20

Auditoria completa de bugs, falhas e vulnerabilidades.

### Segurança

- Escopo de local aplicado de forma consistente em chamados, ordens de serviço,
  compras, inventário, consumo, movimentações, estrutura e relatórios.
- Gestores não podem mais remover o próprio escopo, alterar administradores ou
  conceder autoridade superior à sua.
- Anexos passam a validar a entidade de origem, e não apenas a permissão do
  módulo: conhecer o UUID de um chamado/OS alheio não permite listar ou baixar
  arquivos.
- Ações de chamado (`assign`, `resolve`, `cancel`, `convert`, materiais) e de
  ordem de serviço (edição, status, reatribuição, checklist, materiais,
  conclusão) revalidam visibilidade, escopo e responsável.
- Alteração de situação de chamado via `PATCH` exige a permissão do fluxo
  (`tickets.resolve`/`tickets.cancel`), não apenas leitura ampla.
- Conclusão de OS não pode mais ser feita pelo atalho genérico de status; usa a
  ação de conclusão com resultado e checklist. Cancelamento exige
  `workorders.cancel`.
- Uploads SVG/HTML bloqueados; anexos não visuais forçados a download;
  `Content-Type` normalizado; limites de tamanho no JSON, multipart e anexos.
- Credenciais de configuração mascaradas nas respostas e redigidas na auditoria;
  a interface usa ação explícita "Limpar credencial".
- Cabeçalhos de segurança e CSP no Worker e nos arquivos estáticos
  (`_headers`), HSTS, proteção contra enquadramento, `no-store` na API e
  verificação de mesma origem para escritas.
- Limite de senha no login e limitação de pedidos públicos de suporte
  (10 por hora por IP).

### Corrigido

- Escopo de local em relatórios, detalhes de compra, inventário, consumo,
  movimentação e local.
- Exibição de estoque por local no catálogo respeita o escopo do usuário.
- Transições de status da OS no cliente não oferecem mais `done` nem
  cancelamento sem permissão.
- Ajustes de testes de segurança, anexos e configurações.

### Validação

- `npm run check`: typecheck, lint, verificação de caminhos da API e
  **162/162 testes** em 17 arquivos.
- Auditoria de autorização com 12 achados corrigidos; relatório em
  `docs/SEGURANCA-AUDITORIA-2026-10-20.md`.
- Verificação de dados históricos no D1 de produção: nenhuma linha de
  `settings.update`, nenhum anexo armazenado e chaves de segredo vazias.
- `npm audit`: 0 vulnerabilidades.

### Limitações conhecidas

- R2 desativado: anexos do chat de suporte retornam `503 R2_UNAVAILABLE`.
- Sem domínio próprio e sem Cloudflare Access; URL `*.workers.dev`.
- Sem CI: o deploy oficial é `npm run deploy` (assina, valida, compila e
  publica).
- Proteção de força bruta é localizada (login e suporte público), não um WAF
  global.
