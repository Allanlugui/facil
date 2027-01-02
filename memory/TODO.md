# Tarefas Pendentes: Facil

Atualizado em 30/12/2026. Este é o **backlog oficial** do projeto (plano + pendências em um só lugar).

## URGENTE — Identidade visual de cliente vazando ANTES do login (31/12/2026, D-103)

- [x] Correção publicada na **0.33.1** (31/12/2026): link genérico `/login` sempre Facil;
      link personalizado `/acesso/<slug>` abre com a marca do cliente; assets de tenant
      exigem sessão do tenant ou assinatura válida (anônimo 401)
- [x] Layout de login lateral/flutuante implementado localmente, avaliado pelo titular e
      **REJEITADO** ("feio"); deploy 0.33.2 revertido via rollback para a 0.33.1 e tag removida
- [ ] **Validar (titular, aba anônima/InPrivate):** abrir `/login` (só Facil, sem CorpServices)
      e `/acesso/corpservices` (marca da CorpServices antes do login)

## VALIDAÇÃO DO TITULAR — Painel Plataforma 1.2.1 (TOTP) + desbloqueios (Facil 0.32.0 + Painel 1.1.0, 30/12/2026)

Publicado em produção (D-97, D-98 e D-99): Painel `https://facil-painel.cf-pilot-disposable.workers.dev`
versão **1.2.1** (login por autenticador TOTP; e-mail só na recuperação; redação desktop-first pela
regra D-99 — **o painel é para PC, nunca validado/desenvolvido para celular**) e Facil 0.32.0. Ficam
dependendo do titular logado com a senha dele, **no PC**:

- [x] **1ª entrada no painel em produção (pelo PC) — VALIDADO pelo titular em 30/12/2026:** "loguei
      no meu PC e fiz autenticação de forma super tranquila, funcionou perfeitamente". Senha →
      tela "Ative seu autenticador" (redação desktop-first D-99) → QR escaneado no Google
      Authenticator → código 6 dígitos → entrou. `totp:config` criado em produção.
- [x] Testar um segundo login (Sair → e-mail + senha → tela "Confirme com seu autenticador" →
      código do app) — **VALIDADO pelo titular em 30/12/2026**: "funcionou perfeitamente".
      Reconfirmado em 31/12/2026: "Pronto, fiz login e funcionou super bem".
- [ ] Opcional: **Trocar autenticador** pelo cartão "Autenticador do painel" na Visão geral (pede a
      senha de novo, mostra QR novo e só substitui o atual depois de confirmar o código do novo).
- [ ] Opcional: testar a **recuperação por e-mail** (na tela do código: "Perdi o acesso ao
      autenticador — receber código por e-mail"): chega um e-mail com a identidade visual do Facil
      (cabeçalho navy/teal, código em destaque, sem links); se não aparecer em 1 minuto, conferir
      a caixa de spam. Após confirmar o código, o autenticador antigo deixa de valer e a tela já
      mostra o QR do novo. (Só é possível validar a entrega real quando o titular pedir um código.)
- [ ] Entrar em **Acessos e bloqueios** (`/seguranca`): conferir a lista "Usuários com tempo de
      bloqueio correndo agora" (empresa, e-mail, nome, perfil com selo Administrador ou código,
      falhas nos 15 min, última tentativa), com "Zerar tempo"/"Redefinir senha" habilitados só nas
      linhas de administrador.
- [ ] Quando um cliente pedir desbloqueio: clicar em **Zerar tempo** na linha do admin bloqueado
      (confirmar) e conferir a mensagem verde + a linha sair da lista; o login do admin volta a
      funcionar sem apagar auditoria (a Auditoria da plataforma mostra `login.throttle.reset`).
- [ ] Para admin que esqueceu a senha: **Redefinir senha** (na lista ou em "Buscar administrador por
      e-mail"); copiar a senha temporária `Fl-...` do modal (aparece uma única vez), entregar pelo
      canal seguro e confirmar que o admin entra com ela e é obrigado a trocar no 1º acesso. A senha
      antiga e as sessões antigas param de valer.
- [ ] Confirmar que um administrador de cliente NÃO tem nenhuma rota/tela de desbloqueio dentro do
      Facil (protocolo de segurança do sistema: só a conta de plataforma libera tempo/password de
      admin; usuários comuns continuam sendo redefinidos pelo admin do próprio cliente em Usuários).

## PLANO — Painel Plataforma completo (gestão total do SaaS, 31/12/2026)

Pedido do titular (31/12/2026, após validar login/TOTP no PC): o Painel atual (4 páginas) está
**fraco para gestão de um SaaS** — buscar referências, criar plano e entregar **projeto completo**
antes de implementar. Escopo confirmado pelo titular: a **central de comunicação equipe de gestão
↔ clientes** (cliente abre chamado no Facil, equipe responde no Painel) é **um** dos módulos —
há **muito mais** a implementar (visão executiva, empresas/360°, usuários, LGPD, auditoria,
saúde/operação, billing/planos/limites, comunicações, busca global, equipe/papéis do painel).
Desktop-only (D-99) vale para tudo. Auditoria local feita em 30/12: Painel 1.2.1 tem Visão Geral,
Empresas, Auditoria e Acessos e bloqueios; o suporte atual do Facil (`support_requests`) é interno
da empresa cliente — o canal cliente→equipe da plataforma é módulo novo a desenhar.

- [x] Plano/projeto completo do Painel entregue ao titular em 31/12/2026
      (`FacilPainel\docs\PLANO-PAINEL-COMPLETO.md`, commit `b7d884f`; registro D-100)
- [x] **Aprovação do titular do plano — APROVADO em 31/12/2026** ("Aprovado"), com a trava
      D-101: cliente ativo/em uso NÃO pode ser removido (eliminação bloqueada enquanto
      `status='active'`). Premissas aprovadas: ordem Fases 1→2→3, eliminar só Owner,
      canal estendendo `support_requests`; equipe inicial só o titular.
- [x] Implementar **Fase 1** do plano (fundação) e publicar — Facil 0.33.0 + Painel 1.3.0 em
      produção (31/12/2026, D-102); trava D-101 provada em teste+E2E+produção read-only
- [ ] **Validar no PC (titular):** Ctrl+F5 no Painel → login com senha + **mesmo autenticador de
      hoje** → conferir Visão Geral (KPIs), Empresas → Ver 360° (CorpServices), menu Equipe
      (sua conta como Titular/Owner), Ctrl+K, e tentar Eliminar na empresa ativa (deve bloquear)
- [x] **Fase 2 — Comunicação equipe↔clientes PUBLICADA em 31/12/2026 — Facil 0.34.0 +
      Painel 1.4.0** (migrations 0041/0042 aplicadas, backup pré-migration registrado,
      tag `v0.34.0`; situação/Arquivados/protocolo FAC no ar; D-104)
- [x] **Ajustes pós-teste real da Fase 2 PUBLICADOS em 01/01/2027 — Facil 0.35.0 +
      Painel 1.5.0**: refresh ao vivo no Painel, anexo enviado pelo Painel,
      Encerrar/Cancelar do cliente com justificativa, e-mails por movimentação via
      canal da plataforma (migration 0043, tag `v0.35.0`)
- [ ] **Correções do chat do Painel (apontadas pelo titular em 01/01/2027, preview antes de
      publicar):** conversa com o mesmo visual da área de suporte do Facil (bolhas/composer fixo),
      **abrir anexo funcionando** (link hoje aponta `/api/platform/...` no domínio do Painel → 404;
      corrigir via BFF `/api/panel/...`), botão de enviar anexo visível/encontrável, e tempo real
      robusto (mensagem do cliente aparece no Painel aberto sem F5, inclusive ao voltar à aba)
      — **PUBLICADA em 01/01/2027 (Facil 0.35.1 + Painel 1.6.0, sem migration)**
- [ ] **Testar ao vivo (titular):** Painel aberto no chamado → enviar mensagem como admin
      no Facil → deve aparecer no Painel sem F5 (≤20s ou ao voltar o foco à aba) →
      clicar num anexo do cliente (deve abrir/baixar, nunca `Rota não encontrada`)
- [ ] **Titular: cadastrar o envio da plataforma no Worker `facil`** (Cloudflare →
      Settings → Variables and Secrets): `PLATFORM_MAIL_ENABLED=true`,
      `PLATFORM_MAIL_PROVIDER=gmail`, `PLATFORM_MAIL_FROM`/`PLATFORM_MAIL_SMTP_USER`
      (conta Gmail) e segredo `PLATFORM_MAIL_SMTP_PASS` (senha de app) — sem isso os
      avisos `platform_*` ficam `pending` (invisíveis ao tenant)
- [x] **Identidade visual do Painel = Facil (pedido do titular em 01/01/2027):** mesmo logo
      (sidebar/login), banner/lateral e tela de login do sistema, usando os assets default
      do produto Facil (nunca marca de tenant) — **preview pronto em 01/01/2027 e conferido
      pelo primário (prints em `D:\backups\verificacao-identidade-painel\`); titular pediu
      AJUSTAR MAIS antes de publicar em 01/01/2027 (ajustes detalhados: login abre SEM
      e-mail pré-preenchido — app não persiste e-mail, travar com teste/print vazio;
      remover busca do menu lateral e o bloco e-mail/Titular/Sair do rodapé da sidebar;
      usuário no canto superior direito como no sistema; remover botão Atualizar sem
      função clara; criar página **Configurações** do Painel (conta/sessão/allowlist/
      remetentes/e-mail da plataforma) para ajustar pela interface, sem banco nem código)
      — **ajustes aplicados no preview em 01/01/2027 e conferidos pelo primário (prints em
      `D:\backups\verificacao-painel-ajustes\`); publicação APROVADA pelo titular em
      01/01/2027 (Facil 0.36.0 + Painel 1.7.0, sem migration) — **PUBLICADA em 01/01/2027**
- [ ] **Testar ao vivo (titular):** login do Painel abre **vazio** (sem seu e-mail impresso)
      → menu do usuário no canto superior direito → Configurações: salvar um ajuste de
      teste (ex.: timeout) e conferir; trocar a própria senha encerra a sessão (esperado)
- [ ] **Ficha técnica por categoria no Patrimônio (pedida pelo titular em 01/01/2027):**
      informações técnicas do equipamento conforme o tipo (ar-condicionado, bomba,
      bebedouro etc.) — desenho: campos técnicos definidos por categoria (modelos prontos +
      campos do admin do cliente), valores no cadastro do ativo com exibição/filtro;
      clientes diversos (manutencoras, hotéis, pousadas) — preview antes de publicar.
      Escopo ampliado pelo titular em 01/01/2027: **sem se restringir a facilities** —
      de equipamentos industriais a computadores, teclados, mouses e headsets, qualquer
      ativo pode ter sua ficha técnica relevante por categoria. **Decisão do titular:
      juntar tudo antes** — o patch do avatar (Painel) segura no preview junto desta
      feature; publica tudo junto após nova aprovação) — **preview conferido pelo primário
      em 01/01/2027 (EAV+11 modelos, prints em `D:\backups\verificacao-ficha-tecnica\`),
      produção segue 0.36.0/1.7.0 — **publicação do pacote junto APROVADA pelo titular
      em 02/01/2027 (Facil 0.37.0 migration 0044 + Painel 1.7.1 avatar), release em
      execução**
- [ ] **Entregabilidade dos e-mails da plataforma (apontada pelo titular em 01/01/2027):**
      avisos `platform_*` estão caindo em **spam** (Outlook/Gmail) — corrigir remetente/autenticação
      (SPF/DKIM/DMARC alinhados, ideal subdomínio próprio em provedor transacional
      Resend/Brevo/SES já suportado pelo override `PLATFORM_MAIL_*`), assunto/corpo enxutos com
      o mínimo de links (domínio `workers.dev` provavelmente pesa), e headers adequados;
      titular cogita servidor próprio/self-hosted em vez de Resend/Brevo e questiona custo —
      esclarecido que provedor não hospeda o domínio (só envia com DNS autenticado);
      **titular exige 100% gratuito e achou o prazo do eu.org inviável** (aprovação manual
      longa) — alternativa imediata em avaliação: Gmail otimizado como ponte + subdomínio
      instantâneo FreeDNS (afraid.org, TXT/CNAME) com Brevo free em paralelo para teste de
      entrega; DuckDNS eliminada (um TXT só, sem CNAME para DKIM). **Decisão do titular em
      01/01/2027: manter como está por enquanto** — Gmail otimizado (conteúdo enxuto já
      publicado na 0.35.1) segue como canal; FreeDNS+Brevo e eu.org ficam registrados
      nos runbooks (`docs/email-freedns-brevo-gratis.md`,
      `docs/email-dominio-gratuito-eu-org.md`) **sem criar contas nem trocar nada agora**;
      retomar só por ordem nova do titular
- [ ] **Validar em produção (titular):** login no Painel com o mesmo autenticador (valida
      Fase 1 + 1.4.0) → como admin da CorpServices abrir 1 chamado de teste em
      Facil → Suporte → aba Suporte Facil (recebe protocolo `FAC-...`) → responder no
      Painel em Comunicação (pública chega ao Facil; nota interna não) → finalizar e
      conferir na pasta Arquivados + histórico do cliente
      - Progresso 01/01/2027: login vazio, menu topo e Configurações validados pelo titular
        ("funcionou perfeitamente"); **único defeito: iniciais do avatar** — nome da conta
        "Allan Lima (Plataforma)" gerou "A(" na bolinha (inicial da palavra entre parênteses);
        correção conferida em preview em 01/01/2027 (bolinha AL no print); titular sinalizou
        **mais um ajuste a detalhar** antes de publicar o patch do Painel
      - Progresso 31/12: login nos dois sistemas OK e chamado real criado com protocolo;
      **gap encontrado:** a fila do Painel não atualiza em tempo real (só aparece após
      refresh) — ajustes pedidos: refresh ao vivo da fila/detalhe, **enviar anexo pelo
      Painel**, botão do cliente **cancelar/encerrar** (justificativa após atendimento
      iniciado) e **e-mail a cada movimentação** nos dois sentidos (canal da plataforma)
      Regra do titular: só **administrador do cliente** abre chamado para a plataforma
- [ ] Fases aprovadas implementadas em ordem, cada uma publicada/verificada (regra de publicação)

## SAAS MULTI-TENANT (26/12/2026) — F1-F4/F6 executadas; F7 EXECUTADA (30/12/2026); fila pós-F7 abaixo

Plano completo em `memory/PLANO-SAAS.md` (decisão D-81 em `memory/DECISOES.md`).

- [x] **Backup geral pré-SaaS** em `D:\backups\facil-saas-20261226\` (D1 remoto/local,
      bundles git, árvores, APKs, manifesto SHA-256). Confidencial: contém keystore.
- [x] **Teste de restore VALIDADO (26/12/2026):** `d1-remoto.sql` restaurado via SQLite
      (o importador local do wrangler falhou por lote num arquivo de 57 MB — limitação da
      ferramenta, não do dump); `integrity_check=ok`, FK limpa e contagens idênticas às da
      produção remota (users 13, tickets 6, OS 7, settings 22, departments 7, products 10,
      movements 20, audit_log 711, attachments 42).
- [x] **Escopo da limpeza decidido pelo titular (26/12/2026): DEPOIS do isolamento (F2).**
      Nenhum banco será limpo antes dos testes cross-tenant verdes. Nenhum dado apagado até aqui.
- [x] **F1 Schema:** tabela `companies` + `company_id` (nullable → backfill → NOT NULL + índices).
      _F1 executada (migration `0035`, 0.23.0): empresa padrão `cmp_corpservices`, backfill em todas
      as tabelas de dados por empresa e `settings` com PK `(company_id, key)`; NOT NULL/únicos
      compostos e isolamento de rotas seguem para F2/F3. Evidências em `STATUS.md`._
- [x] **F2 Isolamento:** middleware de escopo por tenant em todas as rotas + suíte cross-tenant.
      _F2 executada (migration `0036`, 0.24.0): `counters` PK `(company_id, name)`, índice único
      de `attachments.request_key` por empresa+entidade e triggers de estoque por empresa;
      tenant derivado só da sessão (`AuthUser.companyId`) em todas as rotas/helpers (cross → 404),
      anexos R2 `t/{company_id}/...`, fluxos públicos resolvidos por linha/token ou empresa
      padrão; suíte `30-tenant-isolation.spec.ts` (8 cenários cross-tenant), 32 arquivos / 237
      testes verdes. UNIQUEs globais seguem para a F3 (colisão de código/SKU cross pode dar 500).
      Evidências em `STATUS.md` e D-83._
- [x] **F3 Auth/provisão:** usuários/sessões por tenant, criar empresa com seed, super-admin separado.
      _F3 executada (migration `0037`, 0.25.0): `company_id` NOT NULL em 43 tabelas + UNIQUEs por empresa;
      super-admin `is_platform_admin`/`cmp_platform`/`role_platform_admin` (fora de banda por
      `scripts/create-platform-admin.mjs`, 403 auditado em rotas de tenant); provisão transacional e
      idempotente em `POST /api/platform/companies`; joins auxiliares auditados; suíte
      `31-platform-provisioning.spec.ts` + ajustes `02/18/29/30`, 33 arquivos / 243 testes verdes.
      Evidências em `STATUS.md` e D-84._
- [x] **F4 Branding:** Configurações › Geral › Identidade Visual (upload R2 `t/{company_id}/...`)
      + login web personalizado por slug.
      _F4 executada (migration `0038`, 0.26.0): chaves `brand.*` no `settings` por empresa (vazias =
      padrão estático atual); upload/remoção por slot (`logo-light`, `logo-dark`, `favicon`,
      `login-background`, `home-cover`) com sniffing binário + teto por slot + chave
      `t/{company_id}/branding/{slot}-{hash}.{ext}` e auditoria na mesma operação; rota pública
      versionada `/branding-asset/...`; `GET /api/branding/public?slug=` só apresentação com 404
      uniforme; login `?empresa=<slug>`; suíte `32-branding.spec.ts` (8 cenários), 34 arquivos / 251
      testes verdes. Evidências em `STATUS.md` e D-85. Mobile `D:\f` não alterado (só servidor/web)._
- [x] **F6 LGPD:** escopar módulos 0024–0030 por tenant, DPA/RIPD/retenção (validar texto legal
      em fonte oficial; cópia local JURBR é snapshot de 2026-10-21).
      _F6 executada (0.28.0, sem migration): módulos LGPD já escopados por `company_id` desde
      F3 (43 tabelas + 16 filhas cobertas na exportação); `PATCH /api/platform/companies/:id/status`
      (suspender revoga sessões, bloqueia login 403 auditado e sessões em `resolveUser`; dados
      intactos; reativar devolve acesso); `GET /api/platform/companies/:id/export` (ZIP com
      manifest, dados, anexos D1/R2 e objetos `t/{company_id}/`, excluindo sessions/globais/hashes
      de senha e redigindo segredos; auditoria `company.export`); `buildZip` em `src/worker/zip.ts`;
      favicon sai da personalização por empresa; `docs/RETENCAO-LGPD.md` e `docs/RIPD-MODELO.md`
      (prazos a validar com advogado/contador — sem parecer jurídico); suíte
      `33-company-lifecycle.spec.ts`, 35 arquivos / 254 testes verdes. Evidências em `STATUS.md`
      e D-86. **Ressalva:** prazos legais não validados por advogado; texto legal não certificado
      em fonte oficial._
- [x] **F7 Corte:** limpeza definitiva do banco (L2/L3 do plano) + smoke com 2 empresas teste
      + matriz de retenção/eliminação por tipo de dado (seção 8 do plano; validar prazos com
      advogado/contador) e ciclo suspended → exportação → eliminação → expiração de backups.
      _F7 executada (30/12/2026): backup final em `D:\backups\facil-f7-20261230\` (D1 remoto +
      19 objetos R2 + manifesto); conta real de plataforma em `cmp_platform`
      (`allanestq@gmail.com`); wipe de produção mantendo `companies` 2, `permissions` 69,
      `roles` 15, `role_permissions` 312, `settings` 39 (`brand.*` zeradas), 3 usuários (2 admins
      CorpServices + conta de plataforma), `d1_migrations` 38; estrutura mínima CorpServices
      reseminada (unidade `MATRIZ`, local `ALM-01` almoxarifado, categorias/UOMs/formas/bases
      de referência); R2 só com `downloads/facil-tecnico.apk`; pós-wipe `/api/health` 200 0.28.0,
      anônimos 401, APK 200 31.567.051 bytes. Sem código alterado/deploy. Evidências em
      `STATUS.md` e D-87. **NÃO VALIDADO:** login real dos mantidos em produção e restore do
      backup de 30/12 (só o de 26/12 testado)._
- [x] **F5 restante (mobile `D:\f`):** escopar o cache SQLite e a fila offline do app por
      empresa+usuário + commitar a árvore mobile.
      _F5 executada (30/12/2026, APK 0.4.19/vc28): escopo por `user.id` em `src/db.ts` (cache
      `${userId}:${key}` e `queue_ops.user_id` em todas as leituras), fail-closed sem usuário,
      `setScopeUserId` síncrono no render do `AuthProvider` + `queryClient.clear()` na troca;
      commits `a1820fb` e `add30f0` (árvore mobile limpa); APK 0.4.19 publicado no link
      (SHA-256 `9C27A6E2…A61`). Evidências em `STATUS.md`. **NÃO VALIDADO:** aparelho real._

### Fila pós-F7 (auditada contra `PLANO-SAAS.md` + código + banco, 30/12/2026)

Ordem confirmada pelo titular ("antes de avançar para qualquer nova etapa, concluímos o que
estamos fazendo e o que ficou pendente"):

1. [x] **F5 restante** (acima): escopo por empresa+usuário de cache/fila do app + commit da
       árvore mobile. _Concluída em 30/12/2026 (APK 0.4.19)._
2. [x] **Eliminar empresa:** endpoint de plataforma com prévia de impacto + confirmação +
       auditoria (fecha o ciclo `suspended → export → eliminação` da seção 8.2 do plano; hoje
       só existem suspender/exportar em `routes/platform.ts`).
       _Concluída em 30/12/2026 (release 0.29.0, sem migration): `GET /api/platform/companies/:id/deletion-preview`
       (contagens 43 tabelas + 16 filhas + sessions, totalRows, attachmentCount, r2ObjectCount sem baixar
       binários) e `DELETE /api/platform/companies/:id` (só empresa suspended; confirmSlug + frase ELIMINAR +
       expectedTotalRows revalidado; batch atômico D1 reusando COMPANY_TABLES/CHILD_TABLES da exportação em
       ordem segura de FKs; R2 apagado depois por `t/{id}/` + r2_key de anexos da empresa; auditoria
       `company.delete` em cmp_platform). Suíte `34-company-deletion.spec.ts` (6 cenários); check 36
       arquivos / 260 testes verdes; docs `RETENCAO-LGPD.md` §5.2. Evidências em STATUS.md e D-89.
       **Ressalva:** eliminação real em produção não exercitada (só testes locais); prazos legais seguem
       a validar. Próximo da fila: item 3 (Painel Plataforma, sistema web desktop separado)._
3. [x] **Painel Plataforma — sistema web desktop separado:** fase nova (D-88, decisões do
       titular de 30/12/2026 — D-90) — projeto/deploy próprio fora do site Facil,
       desktop-first, sem APK/app nativo e sem relação com `D:\f`. **Acesso:** sem Cloudflare
       Access e sem domínio próprio — endereço próprio `*.workers.dev` separado do site
       Facil; 2 fatores: login com a conta de plataforma (e-mail + senha) MAIS OTP de 6
       dígitos enviado por e-mail via Gmail SMTP, restrito à allowlist do titular. **Escopo
       v1:** lista de empresas clientes (sem misturar `cmp_platform`), criar empresa,
       suspender/reativar, prévia + exportar ZIP, prévia + eliminar definitivo, saúde do
       sistema e trilha de auditoria das ações da plataforma. Métricas v2 e anti-bot ficam
       para depois. _v1 CONSTRUÍDO, TESTADO E PUBLICADO em 30/12/2026 (release web 0.30.0 +
       Painel v1): projeto `D:\DEV\Opencode\FacilPainel` (Worker `facil-painel`,
       `https://facil-painel.cf-pilot-disposable.workers.dev`, KV `PANEL_KV`
       `33d693d3244a4907aa62d0910b7579e4`, BFF com Bearer só no servidor KV, cookie
       `HttpOnly/Secure/SameSite=Strict` 2h, OTP com pepper/hash/TTL 10 min/5 tentativas/uso
       único/rate limit, troca de senha obrigatória no painel, `cmp_platform` separada,
       deny-by-default, 10 testes verdes, commit local `63923c9` sem remote). Facil 0.30.0
       entregou `GET /api/platform/audit` (só `cmp_platform`, recusa `companyId`) e o fix do
       cron `*/5 * * * *` do outbox. Evidências em `STATUS.md` e D-91._
4. [ ] **Ativação real do acesso ao Painel pelo titular (PENDENTE — só ele pode fazer):**
       falta configurar `PANEL_SMTP_PASS` em `D:\DEV\Opencode\FacilPainel` (`npx wrangler
       secret put PANEL_SMTP_PASS`, senha de app do Gmail) e fazer o 1º login/OTP real
       (troca da senha temporária da conta de plataforma + receber o código). Até lá o login
       do painel responde `503 PANEL_MAIL_NOT_CONFIGURED` e o envio real de OTP não foi
       validado.
5. [ ] **F8 billing.**
6. [ ] **Anti-bot/domínio por empresa** (por último, decisão do titular).

### Pacote 0.31.0 (aprovado pelo titular em 30/12/2026) — EXECUTADO

- [x] **Permissões `legal.view`/`legal.manage` + Administrador 100% editável:** migration
      `0039` reconcilia as duas permissões ausentes (causa raiz do bug "LGPD - Base legal") e
      concede 71/71 a todo `role_admin`; `PUT/PATCH /roles/:id` liberam o Administrador com
      guarda mínima `users.permissions`; UI de perfis atualizada. Evidências em `STATUS.md` e
      D-92.
- [x] **Configurações enxuta (ERRO DE ESCOPO — corrigido e PUBLICADO na 0.31.2):** a 0.31.0
      removeu cartões/seções da tela por interpretação indevida; o titular pediu apenas
      limpeza de dados. A 0.31.2 publicada restaura todos os campos/cartões/atalhos originais
      (com ícones próprios) e reorganiza por grupos, mantendo os dados limpos e o GET de
      settings projetando o catálogo; regra permanente em `memory/AGENTS.md` e D-93. Ver
      `STATUS.md` (0.31.2). Aguardando validação do titular no navegador após Ctrl+F5.
- [x] **Limpeza dirigida da CorpServices:** mantidos `company.*` (idênticos ao backup),
      `brand.*` válidos (sem `brand.favicon`), os 2 admins e `role_admin` com 71 permissões;
      removidos demais perfis/settings/estrutura/cadastros de referência; `cmp_platform` e
      `legal_bases` (10) preservados. Backup + contagens em
      `D:\backups\facil-saas-20261230-pre-0039\`.
- [x] **Provisão mínima + assistente de primeira configuração:** empresa nova nasce com
      `company.*`, 1 perfil admin (71) e 1º admin; `/configuracao-inicial` em 3 passos aparece
      uma única vez (`setup.completed_at`), com estrutura e perfis opcionais.
- [x] **Release 0.31.0 publicada:** `npm run check` 38 arquivos / 267 testes verdes;
      `/build-info.json` e `/api/health` 0.31.0; commit `2eeb262`, tag `v0.31.0`. **Ressalva:**
      visual do assistente/Configurações e login real em produção ficam para o titular.
4. [ ] **F8 billing.**
5. [ ] **Anti-bot/domínio por empresa** (por último, decisão do titular).

- **Decisões do titular — resolvidas na auditoria de 30/12/2026:** e-mail único global
  (implementado: `users.email UNIQUE` desde a F3); super-admin sem acesso a dados de cliente
  exceto exportação auditada (D-84 + exceção documentada na F6, D-86); ícone único do APK
  (limitação aceita na prática). **Pendente de decisão formal:** domínio/subdomínio por
  empresa e anti-bot (último item da fila).

### Pendências da varredura de 30/12/2026 — RESOLVIDAS na 0.29.1

- [x] **`scripts/create-platform-admin.mjs` no Windows (D-87):** corrigido para executar o
      entrypoint JS do Wrangler instalado via `process.execPath` (`createRequire` →
      `wrangler/package.json` → `bin.wrangler`), sem `npx`/`npx.cmd`/`shell`; guardas e formato
      PBKDF2-SHA256 100.000 iterações preservados; testado localmente (conta criada e apagada).
      Evidências em `STATUS.md` (0.29.1) e no CHANGELOG.
- [x] **`memory/PROBLEMAS.md` P-21 desatualizado:** marcado RESOLVIDO pela release 0.7.4 com
      cron `*/5 * * * *` (`wrangler.jsonc`) e endpoint `POST /api/integrations/outbox/process`
      conferidos no código; ressalva operacional mantida (secrets `SERVICENOW_INSTANCE_URL`/
      `TICKET_INTAKE_KEY` + homologação do integrador são configuração externa). Anotada a
      observação técnica do guard `event.cron === "outbox-consumer"` divergente do gatilho
      (alinhar quando o destino externo for ativado; runtime fora da 0.29.1).
- [x] **`docs/DPA-MODELO.md` criado (modelo DPA Controlador × Operador):** minuta de trabalho
      com 12 cláusulas + Anexo I (tratamento por módulo) e Anexo II (suboperadores), alinhada
      ao produto real e a `docs/RETENCAO-LGPD.md`. **Documento-modelo — NÃO é parecer jurídico;
      continua exigindo revisão e aprovação de advogado habilitado antes de qualquer uso
      comercial.**

### Validações do titular pendentes (só ele pode fechar)

- [ ] Login web CorpServices pós-wipe (usuários mantidos em produção).
- [ ] Instalar o APK 0.4.20 e conferir visual do fundo/teclado/layout; ativar biometria e
      entrar sem senha no aparelho.
- [ ] Troca de conta com pendência offline (F5 0.4.19, já contida na 0.4.20).
- [ ] Revisão de advogado/contador para os prazos de retenção (`docs/RETENCAO-LGPD.md`) e
      para o modelo de DPA (`docs/DPA-MODELO.md`).
- [ ] Teste de restore do backup F7 de 30/12.
- [ ] Ativar o e-mail do Painel Plataforma: `PANEL_SMTP_PASS` em `D:\DEV\Opencode\FacilPainel`
      (`npx wrangler secret put PANEL_SMTP_PASS`) + 1º login/OTP real na conta de plataforma.
- [ ] Fazer o 1º login web na CorpServices pós-0.31.0 e concluir o assistente de primeira
      configuração (aparece só 1 vez por empresa; dados da companhia já vêm preenchidos).
- [ ] Conferir o perfil Administrador (editar permissões e salvar) e o módulo Base Legal LGPD
      salvando normalmente (`legal.view`/`legal.manage` presentes no catálogo).
- [ ] Após a publicação da 0.31.2: abrir Configurações na CorpServices (Ctrl+F5) e conferir a
      tela completa (todos os cartões/8 seções/7 atalhos com ícones próprios + campos com
      dados limpos projetados) e o assistente de primeira configuração no 1º login.
- [ ] Conferir a 0.31.3 no navegador com Ctrl+F5 (Configurações limpa sem chips/cabeçalho,
      menu 56px + orelha, logos clara/escura em tema claro e Noturno).
- [ ] Subir as versões da "Logo do menu fechado (tema claro)" e "Logo do menu fechado (tema
      escuro)" em Identidade Visual (0.31.7, Ctrl+F5) e testar abrir/fechar o menu lateral
      nos temas claro e Noturno; o primário confere o D1/R2 de produção junto com o titular
      após o envio.

## PLANO DE MELHORIAS DE INFRAESTRUTURA (23/10/2026) — TODAS AS FASES PUBLICADAS

Plano aprovado pelo titular em 23/10/2026 (5 fases), todas entregas publicadas:

- [x] **Fase 1 — R2 para anexos de suporte (release 0.7.1):** bucket
      `facil-attachments` criado, binding `ATTACHMENTS` habilitado no
      `wrangler.jsonc`, `worker-configuration.d.ts` regenerado e verificação
      ponta a ponta em produção (upload e download íntegros no chat de
      suporte; fim do 503 `R2_UNAVAILABLE`). A mesma release publicou a
      fundação do Patrimônio (D-56).
- [~] **Fase 2 — CI no GitHub Actions (release 0.7.2; EXECUÇÃO BLOQUEADA NA CONTA):**
      workflow `.github/workflows/ci.yml` publicado e registrado como ativo
      (`npm ci` → `npm run check` → `npm run build`, Node 24). **Causa confirmada
      em 24/10/2026: lock de billing da conta GitHub** — anotação oficial "The job
      was not started because your account is locked due to a billing issue"
      (run público `SecureFind`, 03/10/2026); reproduzido em repo privado novo e
      com workflow mínimo. **Fallback ativo (24/10/2026):** hook local
      `.githooks/pre-push` + `git config core.hooksPath .githooks` roda
      `typecheck + lint + check:api` antes de todo push (rápido, sem a suite;
      bypass `git push --no-verify`). A suite completa (204 testes) fica no
      `npm run check` manual. Sem cartão/suporte por decisão do titular; o CI
      no Actions continua bloqueado, sem custo.
- [x] **Fase 3 — Consumidor do `integration_outbox` (release 0.7.4):** trigger
      cron `*/5 * * * *` + endpoint `POST /api/integrations/outbox/process`.
      Idempotência, marcação `processing`, retry com backoff e `failed` após
      o limite. Pulando silenciosamente sem `TICKET_INTAKE_KEY`/
      `SERVICENOW_INSTANCE_URL` — titular configura as secrets do Worker para
      ativar.
- [x] **Fase 4 — Captcha (D-15, release 0.7.5):** Turnstile no login e na
      abertura de chamados públicos, desligado por padrão. Titular ativa em
      Configurações com `captcha.enabled` / `captcha.site_key` /
      `captcha.secret_key`.
- [x] **Fase 5 — Anexos em ordens de serviço (release 0.7.3):** card de anexos
      na tela da OS (upload/download/remoção), reutilizando o módulo genérico
      `/api/attachments`, com `attachments.documents` para documentos.
- [x] **Patrimônio — módulo completo (release 0.8.0, 24/10/2026):** API
      `/api/assets` (lista/detalhe/criação/edição, resumo, opções, categorias e
      movimentações), telas `/patrimonio` e `/patrimonio/:id`, anexos de ativo,
      aba **Categorias de patrimônio** no `/controle` e testes
      (`tests/22-assets.spec.ts`, 10 testes). Ativos não são excluídos:
      `baixado`/`descartado` são terminais e preservam o histórico; cada
      operação grava `asset_movements` + auditoria. `npm run check`
      **204/204 em 24 arquivos**, release assinada, commit `0414554` e tag
      `v0.8.0`.

## ETAPA 7 — CONCLUÍDA (22/10/2026)

- [x] **Controle do sistema (`/controle`):** tela administrativa com 12 cadastros
      mestres (locais, unidades, tipos de local, setores, categorias, unidades de
      medida, fornecedores, produtos, centros de custo, formas de pagamento,
      categorias de chamado e usuários), busca, “mostrar excluídos” e prévia de
      impacto recalculada no servidor.
- [x] **Exclusão segura:** sem referências → exclusão física; com histórico →
      arquivamento (`deleted_at`/`deleted_by`), some das listas/seletores e o nome
      original continua no histórico com `(excluído)`. Bloqueios para saldo de
      estoque e registros filhos ativos; auditoria, motivo e aviso aos demais
      administradores.
- [x] **Múltiplos administradores:** perfil Administrador atribuível pela tela de
      usuários, com proteção do último admin e bloqueio de autoexclusão.
- [x] **Devolução para ajuste:** gestor de Compras devolve com motivo ≥5
      (`return_to_requester`), sem mudar o CHECK de `status`; solicitante ajusta
      cabeçalho e itens (`PUT /:id/items`) e reenvia direto à fila do gestor.
- [x] **Filas e painel:** `queues.returned`, `stage=returned`, chips “Devolvidas
      para ajuste” no painel e em compras; unidade do item herdada do produto.
- [x] **Qualidade:** `npm run check` **187/187 em 21 arquivos**, typecheck, lint,
      contrato de API (140 rotas); `npm run build`; verificação Playwright
      desktop/mobile (controle, impacto, arquivamento, tombstone, devolução,
      ajuste e reenvio).
- [x] **Documentação:** `CHANGELOG.md`, `README.md`, `docs/COMPRAS.md`,
      `docs/VERSIONAMENTO.md` e memória atualizados para **0.7.0**.
- [x] **Release 0.7.0:** assinatura Ed25519 (tree
      `2dd0d06d6af3501c3496f148d55d0885b9b1e23588b6d2f807513f81cf8ef335`, 178
      arquivos, 22/10/2026 21:40:17 −03:00), migration `0022` aplicada no D1 remoto,
      Worker `fdf4ec85-8e4c-4f07-a9a4-0410820b7dba`, publicada em
      `https://facil.cf-pilot-disposable.workers.dev` (tag `v0.7.0`).

## ETAPA 4 — CONCLUÍDA (21/10/2026)

- [x] **Compras v3 por setor:** gestor do setor cria/envia → responsável de Compras
      autoriza (cotação, orçamento ou compra direta) → comprador cota e envia para
      aprovação → responsável de Compras aprova e adjudica → comprador pede →
      responsável pelo estoque confere e lança a nota fiscal.
- [x] **Setores e gestores:** `departments`/`department_managers`; um gestor pode
      responder por vários setores; visibilidade por setor e fila única para a
      equipe de Compras.
- [x] **Formas de pagamento:** `payment_methods` com `requires_authorization` e
      `requires_quote`; cotação bloqueia compra direta quando exige cotação.
- [x] **Cotação/orçamento/compra direta:** mínimo de 2 propostas na cotação, 1 no
      orçamento, compra direta autorizada pelo responsável de Compras; aprovação da
      cotação cria a adjudicação e envia ao comprador.
- [x] **Recebimento com nota fiscal:** número, série, data, total e local; atualiza
      solicitação, pedido e itens.
- [x] **Notificações direcionadas:** internas + `email_outbox` na mesma transação,
      apenas para quem precisa agir; erro de permissão nomeia o responsável.
- [x] **Chat de suporte em tempo real:** Durable Object `SupportRoom` (WebSocket) com
      digitação, presença e fallback de polling de 60s em `/ajuda/:id` e
      `/suporte/acompanhar/:token`; mensagens persistidas no D1.
- [x] **Qualidade:** `npm run check` **175/175 em 20 arquivos**, typecheck, lint,
      contrato de API; `npm run build`; verificação visual do fluxo completo.
- [x] **Documentação:** `CHANGELOG.md`, `README.md`, `docs/COMPRAS.md` e memória
      atualizados para a release **0.4.0**.
- [x] **Release 0.4.0:** assinatura Ed25519 (tree
      `709ac6a2d36cf8eddcb84010caf993eacebe7f24b7a36ab99f01c962bfdbc9e6`, 172 arquivos,
      21/10/2026 06:48:25 −03:00), migration `0020` aplicada no D1 remoto, Worker
      `f0d3af42-bdfd-45f8-b7fe-39b739c8ef42`, publicada em
      `https://facil.cf-pilot-disposable.workers.dev` (tag `v0.4.0`).

## ETAPA 3 — CONCLUÍDA (20/10/2026)

- [x] **Item fora do catálogo:** formulário com alternativa explícita, descrição livre obrigatória,
      quantidade/unidade e aviso de que o cadastro será feito durante o processo ou no recebimento.
- [x] **Descoberta:** busca de produto sem resultado oferece "Solicitar este item fora do catálogo",
      aproveitando o texto digitado; detalhe exibe o selo "Fora do catálogo".
- [x] **Backend e recebimento:** item v2 aceito com `product_id = NULL` + `description`; cotação,
      adjudicação e pedido usam a descrição; recebimento mantém o cadastro rápido do produto.
- [x] **Qualidade:** `npm run check` **169/169 em 18 arquivos**, typecheck, lint, contrato de API;
      `npm run build`; verificação visual desktop/mobile do formulário e do detalhe.
- [x] **Documentação:** `CHANGELOG.md`, `README.md`, `docs/COMPRAS.md`, `docs/IMPLANTACAO.md` e
      `docs/VERSIONAMENTO.md` atualizados para a release **0.3.0**.
- [x] **Release 0.3.0:** assinatura Ed25519, tree
      `8757a04ed013ff3425f69837af402007b1a9c1f27a0c07154dde64dfc85a9c10`, Worker
      `cf468e3f-7a2f-4b06-96c2-948e6b38243e`, publicada em
      `https://facil.cf-pilot-disposable.workers.dev`.

## ETAPA 2 — CONCLUÍDA (20/10/2026)

- [x] **Fluxo corporativo de compras v2:** solicitante → gestor do setor → direção (necessidade e
      orçamento) → compras → comprador cota → superior adjudica item a item → comprador pede e
      recebe. Caminho alternativo gestor → compras, com devolução à direção ou compra direta.
- [x] **Permissões e perfis:** `purchases.view_all`, `purchases.authorize`, `purchases.award` e
      `purchases.direct`; papéis `operations_director` e `purchasing_manager`; 48 → 52 permissões.
- [x] **Dados:** migration `0019_purchase_workflow.sql` com centros de custo, orçamento, conta
      contábil, adjudicação, pedidos por fornecedor, recebimentos vinculados, outbox e intake.
- [x] **Integrações preparadas:** outbox transacional idempotente, intake ServiceNow autenticado,
      inspeção/confirmação em `/api/integrations`; consumo real fica para o integrador.
- [x] **Interface:** fila por perfil, detalhe com progresso, diálogos de decisão/cotação/adjudicação/
      pedido/recebimento, formulário com centro de custo e orçamento, branding CorpServices.
- [x] **Qualidade:** `npm run check` **168/168 em 18 arquivos**, typecheck, lint e contrato de API;
      `npm run build`; correções de destino padrão de cotação, preço adjudicado e dados financeiros
      do pedido.
- [x] **Documentação:** README de handoff, `docs/COMPRAS.md`, `docs/INTEGRACOES.md`,
      `docs/IMPLANTACAO.md`, `docs/VERSIONAMENTO.md`, `CHANGELOG.md` e relatório executivo externo.
- [x] **Release 0.2.0:** assinatura Ed25519, tree
      `c19025940127c05cbb4bf172a706868a306e983694df7a5d183034a6a4e121f7`, Worker
      `ab266118-20a8-4fc5-a0bd-c245a79c9462`, publicada em
      `https://facil.cf-pilot-disposable.workers.dev`.

Pendências externas (não bloqueiam o protótipo):

- [ ] Configurar `TICKET_INTAKE_KEY` em produção para habilitar o intake ServiceNow.
- [ ] Implementar o consumidor do outbox (NetSuite/ServiceNow) e confirmar os eventos.
- [ ] Ativar R2 para anexos de suporte (`503 R2_UNAVAILABLE` enquanto desativado).
- [ ] Definir domínio customizado e Cloudflare Access, se o piloto exigir.
- [ ] Adicionar CI dedicada para `npm run check` e `npm run verify` antes de cada release.

## ETAPA 1 — ENCERRADA (20/10/2026)

- [x] **Auditoria completa de bugs, falhas e vulnerabilidades:** 12 achados corrigidos (escopo por
      local, autoridade de usuários, anexos por entidade, ações de chamado/OS, segredos, uploads,
      cabeçalhos); nenhum crítico/alto aberto. Relatório em
      `docs/SEGURANCA-AUDITORIA-2026-10-20.md`.
- [x] **Endurecimento:** CSP/HSTS/COOP/frame-options/no-store, bloqueio de SVG/HTML, limites de
      JSON/anexos, Origin guard, máscara/limpeza de credenciais e throttle do suporte público.
- [x] **Testes:** `npm run check` **162/162 em 17 arquivos**, typecheck, lint e `check:api`
      50×119; `npm audit` 0 vulnerabilidades.
- [x] **Versionamento:** política em `docs/VERSIONAMENTO.md` e histórico em `CHANGELOG.md`;
      toda alteração futura sobe a versão.
- [x] **Release 0.1.2:** 160 arquivos, tree
      `7e4433f6448566ae5bf6f0df97d03ec0d0fe14fbbc839e9f332745609d1ae13c`, assinada em
      20/10/2026 01:31:40 −03:00; Worker `14b4a87b-ec15-4b70-8175-f55ef6943a6f`.
- [x] **Produção verificada:** `/api/health` 0.1.2, CSP/HSTS/COOP/`no-store`, `_headers` estático,
      cache imutável dos assets, Origin guard 403 e login exibindo **CorpServices Group**.
- [x] **Git:** commit `062ea85`; tags `v0.1.0` (histórica) e `v0.1.2` (fechamento). A 0.1.1 foi
      release intermediária, substituída pela 0.1.2 e não tagueada.
- [x] **Dados históricos:** 0 `settings.update`, 0 anexos e segredos `mail.*` vazios no D1 de
      produção; nenhum SVG histórico armazenado.

## FASE 0 — Preparação e inicialização (16/10/2026) — CONCLUÍDA

- [x] Diretório oficial, memória global e regras lidas; Serena ativo com memória `core`.
- [x] Inconsistências registradas (`PROBLEMAS.md`), decisões registradas (`DECISOES.md`).

## FASE 1 — Planejamento (17/10/2026) — CONCLUÍDA

- [x] PROMPT MESTRE (22 seções) lido integralmente e transformado em plano de execução.
- [x] Stack decidida e registrada (D-04): Workers + Hono + D1 + React 19 + Vite 7 + Tailwind v4
      + React Router 7 + Zod 4; rejeições justificadas (D-05).
- [x] Arquitetura registrada (`ARCHITECTURE.md`): milli-units, dinheiro em centavos, datas ISO UTC,
      movimentos como fonte de verdade, `db.batch` como primitiva de atomicidade.
- [x] Divergências do `padroes-codigo.md` documentadas (sem Next.js; sem ORM; sem multi-tenant).
- [x] Deploy mantido como PLANEJADO (D-10): sem credenciais e sem autorização, nada é publicado.

## FASE 2 — Implementação (17/10/2026) — CONCLUÍDA

Backend (16 módulos de rota Hono + migrations 0001–0006):

- [x] Setup, auth (PBKDF2 + sessão opaca + cookie HttpOnly), usuários/perfis/permissões, escopo por local.
- [x] Estrutura (unidades/locais), catálogo (produtos/categorias/UMs/fornecedores).
- [x] Motor de estoque (movimento único, reversão, saldo derivado, trigger anti-negativo, idempotência).
- [x] Consumo (com regra de reposição de água sem dupla dedução) e inventário cíclico.
- [x] Chamados, ordens de serviço (materiais no motor), compras (requisição → decisão → recebimento).
- [x] Painel, relatórios (7 visões) + exportação CSV, auditoria, configurações, anexos, notificações.

Frontend (React Router 7, SPA com chunks por página):

- [x] Libs: `api`, `format` (fuso), `session`, `hooks`, `ui` (design system único), `lookups`.
- [x] Shell com navegação por permissão, painel de notificações da campainha, tema/estado vazio/erro.
- [x] 20 rotas: setup, login, troca de senha, painel, estoque, consumo, inventário (+detalhe),
      chamados (+detalhe), ordens (+detalhe), compras (+detalhe), catálogo, relatórios, auditoria,
      usuários, configurações, perfil e 404.

## FASE 3 — Validação (17/10/2026) — CONCLUÍDA (local)

- [x] `eslint .` limpo; `tsc --noEmit` (worker) e `tsc -p tsconfig.client.json` limpos.
- [x] **107/107** testes em 9 spec files (D1 isolado por spec).
- [x] `vite build` + `wrangler deploy --dry-run` (bundle validado sem publicar).
- [x] `scripts/smoke.ps1` 11/11 — duas vezes: instalação existente e **reset de fábrica** (setup real).
- [x] Seeds: `npm run seed` (demo) e `npm run db:reset` testados no D1 local.
- [x] Playwright: desktop + mobile, 14 rotas sem overflow, drawer mobile, um fluxo E2E real
      (movimentação → saldo → painel → auditoria).

## FASE 4 — Correções do uso real (17/10/2026) — CONCLUÍDA

- [x] P-07: cliente de inventário chamava `/api/inventories` (worker monta `/api/inventories`) —
      10 chamadas corrigidas; fluxo criar/encerrar inventário verificado pela interface.
- [x] P-08: anexos existiam só no backend — implementado card Anexos no chamado (enviar, listar,
      baixar, remover) com verificação E2E real (upload → download 200 → remoção auditada).
- [x] Guard permanente `npm run check:api` (`scripts/check-api-paths.mjs`): 41 caminhos do cliente
      × 99 rotas do worker; teste negativo comprovou detecção.
- [x] Varredura de conteúdo: 14 rotas sem "Nao foi possivel carregar"/"Rota nao encontrada" e sem
      overflow (desktop e mobile); pipeline completo verde (**107/107**).

## Backlog (pendências abertas)

- [x] **P-12 (RESOLVIDO 17/10/2026):** painel vazava dados globais (tickets/OS/compras/estoque/
      inventário/movimentações) para quem só tem `dashboard.view` (ex.: solicitante) — risco LGPD.
      Corrigido com escopo por permissão no servidor + gating no cliente + teste novo. 109/109.
- [x] **F-12 (RESOLVIDO 17/10/2026):** cadastro rápido de produto no recebimento (apenas nome;
      `catalog_status = 'incomplete'`; alerta no painel + notificação para `catalog.manage` até
      completar o cadastro). Migration `0007`; teste de ponta a ponta em `07-purchases.spec.ts`.
- [x] **Revisão UX/UI completa (RESOLVIDO 17/10/2026):** acentuação pt-BR integral (código + dados
      demo), pluralização (~47 pontos), P-14 (links de notificação quebrados) corrigido, limpeza do
      rastro de smoke no D1. Relatório `memory/REVISAO-UX-2026-10-17.md`; capturas
      `ux-shots/v2-*.png`. Pipeline verde após tudo (109/109).
- [x] **P-15/P-16 (RESOLVIDO 17/10/2026, vídeo do usuário):** menu lateral fixo (rolagem interna do
      conteúdo; rodapé sempre visível — `layout.tsx`) e polimentos (setas fantasma nas abas; rótulos
      "De/Até" na Auditoria). Capturas `ux-shots/v3-*.png`; pipeline verde (109/109).
- [x] **F-17 (FEITO 17/10/2026):** Central de Suporte — `/suporte` público (redefinição de senha e
      ajuda geral, sem sessão; link na tela de login), acompanhamento por token com conversa e
      posição discreta na fila, `/ajuda` interno (central de ajuda, meus pedidos, fila de
      atendimento, conteúdo, e-mails; abas de gestão restritas ao perfil admin via
      `support.manage`), artigos/informativos, notificações internas e fila de e-mails. Migration
      `0008`; `10-support.spec.ts` (7 testes); capturas `ux-shots/v4-*.png`; pipeline verde
      (118/118).
- [x] **P-17 (RESOLVIDO 17/10/2026):** `partial()` do zod v4 reaplicava defaults em PATCH
      (categoria de chamado apagava tipo padrão/ordem; status do chamado rebaixava a prioridade;
      OS reaplicava prioridade/material) — schemas de atualização explícitos + 3 testes de
      regressão (`05-tickets`, `06-workorders`, `08-settings`). Pipeline verde (118/118).
- [x] **F-18 (FEITO E VERIFICADO 18/10/2026):** Configurações reorganizadas (grupo "Gestão" saiu da
      barra lateral; Catálogo, Estrutura, Relatórios, Auditoria e Usuários dentro de Configurações,
      URLs inalteradas; menu por seção) + **5 temas** (Clássico, Corporativo, Noturno, Violeta,
      Âmbar): padrão do sistema pelo admin (`settings['ui.theme']`, seção "Aparência") e escolha
      pessoal no perfil (`users.theme`; "Tema do sistema" = segue o admin). Migration `0009`;
      `11-preferences.spec.ts` (3 testes); verificação visual desktop/mobile; pipeline verde
      (121/121). Detalhes em D-17.
- [x] **Guard do typecheck (18/10/2026):** `npm run typecheck` era no-op (tsconfig raiz
      solution-style) — agora checa worker + cliente de verdade; 3 erros latentes do módulo de
      suporte corrigidos. Detalhes em D-19.
- [x] **F-13 (FEITO E ATIVADO 18/10/2026):** envio de e-mail para **qualquer destinatário** com
      custo zero, **duas vias**: provedor `relay` (Web App do Google Apps Script; guia
      `docs/email-relay-gmail.md`) e provedor `gmail` (**SMTP direto com senha de app** — sem
      script no Google; guia `docs/email-gmail-senha-app.md`). Migrations `0010_mail_relay` e
      `0011_gmail_smtp`; `12-mail-relay.spec.ts` (3) + `13-smtp.spec.ts` (4). **Via ativa na conta
      do usuário: `gmail`** — 4 e-mails reais entregues em 18/10 (1 de teste + os 3 do pedido
      SUP-2026-000002), status "Enviado" no banco. Pipeline verde (128/128). Detalhes em D-20 e
      D-21. Observação: `sent` = SMTP aceitou; devolução (bounce) chega depois na caixa do
      remetente — e-mails internos falsos (ex.: `admin@facil.local`) devem virar endereços reais
      no deploy.
- [x] **F-19 (FEITO E VERIFICADO 18/10/2026):** anexos no chat de suporte — solicitante (token) e
      staff enviam print/PDF/documento pelo chat; **binário no Cloudflare R2**
      (`facil-attachments`, binding `ATTACHMENTS`; simulado no dev/testes) com metadados no D1.
      Padrão **20 MB por arquivo** configurável (`attachments.max_bytes`, catálogo até 50 MB);
      token anônimo com teto próprio (5 MB, 3 arquivos, tipos reduzidos); 40 anexos por pedido.
      Download por sessão ou token; remoção só pelo staff com auditoria; BLOBs antigos do D1
      intactos. Migration `0012` (reconstrução da tabela `attachments` + novo padrão);
      `14-support-attachments.spec.ts` (6 testes); verificação visual real (SUP-2026-000003:
      print do solicitante + PDF do staff + remoção auditada); capturas `ux-shots/f19-*.png`;
      guia `docs/anexos-suporte.md`. Pipeline verde (134/134). Detalhes em D-18.
- [ ] **Captcha (decisão do usuário, 17/10/2026 — D-15):** implementar SOMENTE como camada final,
      depois de o processo de suporte/senha estar 100% validado em uso real; valerá também para os
      logins.
- [x] **Dados de demonstração no D1 local — REMOVIDOS (22/10/2026):** ver a entrada de limpeza em
      `STATUS.md`. O banco local ficou com catálogo, estrutura, settings e os 7 usuários demo;
      todo o conteúdo operacional foi zerado (suporte, compras, movimentos, saldos, notificações,
      outboxes e auditoria) e os sequenciais voltaram a zero. O histórico abaixo fica como rastro
      do que existia antes da limpeza. Antes: pedido `SUP-2026-000001` (Carlos Pereira) deixado "Em
      atendimento" para o usuário conhecer o fluxo — marcar como resolvido ou remover quando não
      for mais útil. A linha da caixa de saída com erro "Relay respondeu 404…" é rastro explicado da
      verificação da F-13 (URL de teste); "Reenviar" resolve com o relay real configurado.
      **Depois da ativação do Gmail (18/10):** os 3 e-mails para `allanestq@gmail.com`
      (SUP-2026-000002) foram entregues de verdade; sobraram pendentes os avisos para endereços
      falsos (`admin@facil.local`, `qa.admin@demo.local`) — **não reenviar**: o Gmail aceita e devolve
      (bounce) para o remetente. **Verificação da F-19 (18/10):** pedido `SUP-2026-000003`
      ("Solicitante F-19") com 1 anexo real no R2 e 8 e-mails **pendentes** (o envio ficou desligado
      durante o teste) — reenviar só se quiser receber os e-mails de teste.
      **Verificação dos perfis (19/10):** `TCK-2026-000004` (liderança de limpeza), `TCK-2026-000005`
      (recepção) e `CON-2026-000002` (consumo da recepção, com baixa de 2 un de café do
      Almoxarifado Central) são conteúdo de demonstração — manter ou remover quando não forem mais
      úteis.
      **Verificação do F-01/F-02 (19/10):** `SC-2026-000004` (compra mista — água sanitária em
      cotação + café em compra direta; propostas `COT-2026-000001` HigieneMax e `COT-2026-000002`
      Construforte; pedido com preço herdado R$ 11,80) é conteúdo de demonstração — manter ou
      remover quando não for mais útil.
      **Verificação do F-03..F-06 (19/10):** o café da `SC-2026-000004` foi recebido em **uso
      direto** (`REC-2026-000004` — entrada + saída no livro-razão com a justificativa "Café
      entregue direto à copa…"), fechando os dados de demonstração da compra; pode ser removido
      junto com a solicitação quando não for mais útil.
- [x] **Contas de verificação no D1 local — REMOVIDAS (22/10/2026):** a única conta de verificação
      existente era `usr_qa_v3` (`qa.v3@demo.local`, admin) — as citadas abaixo
      (`qa.admin@demo.local`, `recepcao.demo@demo.local`, `limpeza.lider@demo.local`) não existiam
      mais no banco real. Como ela era a única administradora local, foi recriada uma conta oficial:
      `admin@facil.local` / senha `FacilDev#2026` (`usr_local_admin`, perfil admin, sem troca
      obrigatória). Histórico: `qa.admin@demo.local` (admin, senha `Demo@Facil2026`)
      criada em 18/10/2026; `recepcao.demo@demo.local` (recepção) e `limpeza.lider@demo.local`
      (liderança de limpeza), mesma senha, criadas na verificação da F-20 fase 2 — remover quando
      não forem mais úteis (o seed demo não as recria).
- [x] **F-20 fase 2 + F-16 (FEITOS 18/10/2026):** painéis e menus por perfil para comprador,
      estoquista, limpeza (líder e equipe) e recepção; `purchases.awaitingOrder`/`toReceive` no
      resumo com gate por permissão; seletores exibem `Local — Unidade` via helper
      `locationLabel`. Pipeline verde **146/146** (15 arquivos); capturas `ux-shots/f20-2-*.png`
      e `ux-shots/f16-local-unidade.png`; decisões em D-25..D-29.
- [x] **Ajustes dos perfis operacionais (19/10/2026):** liderança/equipe de limpeza e recepção
      abrem chamados de manutenção (teste de regressão no painel por perfil + verificação real
      `TCK-2026-000004`/`TCK-2026-000005`); **recepção lança consumo do posto** (migration `0015`,
      item "Consumo" no menu e ação/indicador no painel; `CON-2026-000002` real com baixa de
      estoque). Detalhes em D-30/H-15.
- [x] **F-01/F-02 (FEITOS 19/10/2026):** compras com **divisão item a item** (compra direta ×
      cotação, definida na análise do gestor) e **ciclo de cotação por propostas de fornecedor com
      valor por item** — status "Em cotação" → "Cotação retornada" → "Cotação aprovada", aprovação
      da vencedora pelo gestor (demais propostas "Não escolhida"), pedido vinculado ao fornecedor e
      com **preço herdado** da proposta aprovada; migration `0016_purchase_quotes`;
      `07-purchases.spec.ts` +2 cenários; pipeline verde **148/148** (15 arquivos); verificação
      visual real (`SC-2026-000004` + `COT-2026-000001`/`0002`) com capturas `ux-shots/f02-*.png`.
      Detalhes em D-31.
- [x] **F-03..F-06 (FEITOS 19/10/2026):** compras fechadas — **linha do tempo** derivada do
      `audit_log` (F-05), **uso direto no recebimento** com justificativa única e entrada+saída no
      mesmo lote (F-06), **fornecedor do pedido no relatório** (F-03) e **relatório de compras
      ampliado** com cotações por situação, pedidos por fornecedor e "Ciclo das solicitações" com
      filtro e exportação nova (F-04). `07-purchases.spec.ts` +2 e `09-reports.spec.ts` +2 cenários;
      pipeline verde **151/151** (15 arquivos); verificação visual real (linha do tempo da
      `SC-2026-000004`, `REC-2026-000004` com uso direto, relatório com o dia de hoje e filtro
      2/0/2) com capturas `ux-shots/f05-1-timeline.png`, `f06-1-recebimento-uso-direto.png` e
      `f03-f04-relatorios-compras.png`. Detalhes em D-32.
- [x] **F-07/F-08 (FEITOS 19/10/2026):** **foto somente por câmera na execução** — o checklist da OS
      abre o diálogo de câmera (`getUserMedia` + quadro para JPEG no canvas,
      `src/client/lib/camera.tsx`) e não tem mais seletor de arquivo; horário no nome do arquivo e no
      anexo. **Documento (PDF/planilha) em chamado/OS só pela gestão** — permissão nova
      `attachments.documents` (migration `0017`; admin e gerente) checada no servidor por tipo de
      arquivo (403 fora dela); imagem segue livre (evidência de campo); card de anexos do chamado vira
      "Anexar foto"/"Anexar arquivo" conforme a permissão; catálogo com 48 permissões.
      `05-tickets.spec.ts` +1 cenário (`01-auth` atualizado para 48); pipeline verde **152/152**
      (15 arquivos); verificação real com câmera simulada (`canvas.captureStream` — JPEG 640×480
      conferido) e as duas faces do card; capturas `ux-shots/f07-*.png` e `f08-*.png`. Detalhes em
      D-33.
- [x] **F-10 (FEITO 19/10/2026):** **OS filha** — `parent_work_order_id` (migration `0018`)
      definido na criação (pai inexistente → 404; pai cancelada → 409); árvore pai/filha na tela da
      OS (link para a pai, lista de filhas e "Abrir OS filha" com local herdado) **só para a visão
      de gestão** (servidor devolve neutro para os demais); evento de origem na linha do tempo e
      vínculo na auditoria. `06-workorders.spec.ts` +1 cenário; pipeline verde **153/153**;
      verificação real (OS-2026-000008 filha da OS-2026-000007); capturas `ux-shots/f10-*.png`.
      Detalhes em D-34.
- [x] **P-19 (RESOLVIDO 19/10/2026):** filtros de período com data do calendário escondiam o
      próprio dia (comparação de texto entre `YYYY-MM-DD` e instantes ISO) — normalização
      `normalizeRangeBound` no servidor (fuso da aplicação) e `dayRangeParams`/`toIsoDayBound` no
      cliente; relatórios, consumo e movimentações corrigidos; teste de regressão em
      `09-reports.spec.ts`. Detalhes em `PROBLEMAS.md`.
- [x] **F-14 (FEITO 19/10/2026):** **usabilidade da estrutura** — aba **Locais** com **árvore
      visual como visão padrão** (seletor Árvore|Tabela; expandir/recolher; ações no nó e
      "+ Sublocal" com pai pré-selecionado) e diálogo enxuto (Código/Observações sob "Mais opções");
      filtro "Todos os pais" removido por ser auto-referente. Sem mudança de API/banco; pipeline segue
      **153/153**; verificação real (Palco e Camarim criados pela tela em dois níveis); capturas
      `ux-shots/f14-*.png`. Detalhes em D-35 (pendente: aceite do usuário da nova UX).
- [x] **Fase de identidade visual — marca aplicada (19/10/2026 — D-36/D-37):** logo no menu e no login
      (variante clara no tema Noturno), papel de parede do login, favicon/Apple touch, tela de
      abertura e **capa no topo das homes por perfil** (desktop + mobile). Pipeline **153/153**;
      capturas `ux-shots/vi-*.png`. **D-37 (correção do logo):** as duas variantes foram
      **reconstruídas do original de alta resolução** (`branding/logo.png`) por extração
      geométrica em canvas — fundo transparente real, **ponto laranja preservado** e variante
      invertida para o tema escuro (`logo.webp` / `logo-dark.webp`); antes o logo **sumia** no
      Noturno e o claro vinham sem o ponto laranja. **Falta:** ícones internos, motion e aceite
      do usuário.
- [x] **Plano de complementos:** **fechado** (F-01 a F-20 resolvidos em
      `memory/PLANO-COMPLEMENTOS.md`);
      **feitos: F-09, F-11, F-12, F-13, F-14, F-15, F-16, F-18, F-19, F-20 (fases 1 e 2), F-01 a F-10**.
      **Concluído depois:** fase visual (D-40), chat (D-41), deploy (D-39) e fechamento da etapa 1
      na release **0.1.2** (20/10/2026).
- [x] **Fase de identidade visual (preparação 18/10/2026 → aplicada 19/10/2026):** depósito de
      imagens em `branding/` (com `README.md`) e plano em `memory/PLANO-IDENTIDADE-VISUAL.md`;
      decisões D-25 (fechar o funcional antes), D-28 (capas nos painéis iniciais + login) e
      D-36/D-37 (marca aplicada e logo reconstruído). **Concluída** — ver o item acima.
- [x] **Ícones internos + motion (20/10/2026 — D-40):** glifos `←`, `✕` e `▸/▾` trocados por
      `ArrowLeftIcon`, `CloseIcon` e `ChevronIcon`; tokens de movimento (120/180/260 ms) e animações
      de diálogo, gaveta, popover e toast; `prefers-reduced-motion` respeitado; validado no
      navegador real (1440×900 e 390×844). Falta só o **aceite visual do usuário**.
- [x] **P-03 (RESOLVIDO 17/10/2026):** predecessor arquivado por decisão do usuário como
      `D:\DEV\Opencode\_arquivo-facilities-management` (nada apagado; timestamp preservado).
- [x] **P-10 (RESOLVIDO 17/10/2026):** relatório `/api/reports/inventory-variances`
      corrigido — colunas SQL renomeadas; endpoint retorna 200. Verificado via API.
- [x] **P-11 (RESOLVIDO 17/10/2026):** UI de gestão de estrutura criada
      (`structure.tsx` com 3 abas: Unidades, Tipos de local, Locais). Rota `/estrutura`
      e link no menu adicionados. Build + typecheck + lint verdes.
- [x] `git init` + commits locais e **push para o GitHub privado** (20/10/2026):
      `Allanlugui/facil`, branch `main`, commit `4c878a8`; `.gitattributes` força LF para a
      verificação da assinatura funcionar em qualquer SO.
- [x] **Publicação Cloudflare (20/10/2026 — D-39):** `facil-db` real
      (`10365b4d-7ed0-4e8e-8aba-65ebf354cb25`, ENAM) com migrations 0001–0018; Worker `facil`
      publicado em **https://facil.cf-pilot-disposable.workers.dev**; release 0.1.0 assinado
      (Ed25519, 152 arquivos), `/api/health` com bloco `release` e cabeçalhos `X-Facil-*`.
      **R2 desligado** (binding comentado; anexos do suporte em 503 claro).
- [x] **Chat do suporte (20/10/2026 — D-41):** mensagem otimista nos fluxos público e interno
      (`useOptimisticChat` + dedupe por id), painel `ChatThread` (bolhas com avatar/horário,
      separadores de dia, rolagem própria) e composer com Enter/anexos; releitura a cada 20 s.
      Release 153 arquivos / tree `074474e0…`, Worker `e490f47e…`; Playwright com POST
      desacelerado provou bolha "enviando" antes da resposta e ausência de duplicata.
- [x] **Aceite visual (titular):** fase visual D-40, chat D-41 e correção do nome da empresa
      considerados aceitos no fechamento da etapa 1; melhorias futuras entram em nova versão.
- [x] **Instalação inicial (titular):** admin **Allan Lima** criado pelo titular na URL publicada;
      `needsSetup: false`. Sem e-mail pessoal, CPF ou outro dado do autor no sistema.
- [x] **(Opcional para o titular) Habilitar R2 — FEITO (23/10/2026, release 0.7.1):**
      bucket `facil-attachments` criado via wrangler, binding descomentado,
      `npm run types`, deploy e verificação ponta a ponta em produção
      (`SUP-2026-000003` com upload/download íntegro). Fase 1 do plano de
      melhorias.
- [ ] (Opcional) Domínio próprio na Cloudflare para habilitar Cloudflare Access na frente do login.
- [x] **P-06 (RESOLVIDO 18/10/2026):** `@types/node` instalado (dev) e `npm run types` regenerou
      `worker-configuration.d.ts` — agora com o binding `ATTACHMENTS: R2Bucket` da F-19; sem
      avisos do wrangler.
- [ ] (Opcional) Anexos também em ordens de serviço — **Fase 5 do plano de melhorias** (backend já suporta `entityType: work_order`).
- [ ] (Opcional, cosmético) remover o registro antigo `facilities-management` no dashboard do Serena.
- [ ] (Opcional, sem prioridade declarada) CI no GitHub Actions espelhando `npm run check` — **Fase 2 do plano de melhorias**.

## NOVA FASE — CONCLUÍDA: Melhorias de Usabilidade em Compras (21/10/2026)

### 1. Correções de Layout no Painel de Detalhe da Solicitação
- [x] Eliminar compressão horizontal e rolagem lateral forçada — grade `minmax(0,1fr) 320px` só em `2xl`, colunas `min-w-0` e tabela densa; sem rolagem em 1280, 1440 e 1536
- [x] Reorganizar cabeçalho: status, etapa e prioridade como badges organizados (não botões soltos)
- [x] Manter ficha principal e linha do tempo (funcionais)

### 2. Novo Formulário de Solicitação (Visão Solicitante) — Simplificado
- [x] **Remover campos:** Setor (auto pelo login), Forma de pagamento, Como comprar, Centro de custo, Conta contábil, Observação de orçamento
- [x] **Manter campos:** Local de destino, Data desejada, Prioridade, Justificativa (obrigatória, textarea), Observações, Lista de itens
- [x] **Ação:** Botão "Enviar para aprovação" / "Salvar rascunho"

### 3. Inclusão Inteligente de Itens em Lote
- [x] Área de texto para colar/digitar lista completa (ex: "10 Teclados modelo X", "5 Monitores 24 polegadas")
- [x] Botão "Processar lista" → interpreta texto, extrai itens, sugere quantidades
- [x] Tabela editável para ajustar quantidade e unidade de medida
- [x] Vínculo automático com catálogo (ProductPicker interno)
- [x] Itens fora do catálogo: badge informativo "Fora do catálogo" (não bloqueia envio)

### 4. Backend: Ajustes de Validação e Schema
- [x] Fluxo v3 ignora `departmentId`, `purchaseMode`, `paymentMethodId`, `paymentTerms`, `costCenterId`, `glAccount`, `budgetNotes` no create; schema mantém os campos opcionais apenas para compatibilidade v1/v2
- [x] Validação: `justification` obrigatória no submit; `departmentId` preenchido automaticamente pelo `user.departmentId`
- [x] `purchaseMode` e `paymentMethodId` definidos depois pelo Responsável de Compras na autorização

### 5. Testes e Validação
- [x] Testes de regressão: criação, envio, aprovação, cotação, pedido, recebimento (v1/v2/v3)
- [x] Verificação visual: formulário simplificado, batch entry, painel de detalhe responsivo (1440×900 e 390×844)
- [x] `npm run check` verde: **175/175 testes em 20 arquivos**, typecheck, lint e contrato de API
- [x] Correção extra: datas puras (`YYYY-MM-DD`) formatadas em UTC para não deslocar um dia no fuso local

### 6. Auditoria do requisito (21/10/2026)

- [x] Layout sem rolagem horizontal também em 1280–1440: colunas laterais só a partir de `2xl`; tabela de itens em largura total abaixo disso. Medido sem overflow em 1280, 1440 e 1536.
- [x] Cabeçalho com identificador, solicitante e data antes dos badges de status/setor/etapa/prioridade.
- [x] Justificativa visível na faixa "Próxima etapa", acima dos itens, para a leitura do gestor.
- [x] Permissões conferidas e inalteradas: `purchases.create` para líder de limpeza, gestor, comprador, responsável de estoque, responsável de Compras e admin; solicitante comum sem criação.
- [x] **Ordem do fluxo pós-envio definida e implementada (0.6.0):** solicitação → triagem do comprador → aprovação/refinamento do gestor de Compras → comprador → recebimento. A etapa `manager`/direção deixa de existir no v3; v1/v2 preservados. Migration `0021_purchase_triage.sql`.
- [x] **UI de centro de custo/conta contábil na formalização:** o diálogo do gestor de Compras expõe modo, forma de pagamento, condições, centro de custo e conta contábil (GL) antes de autorizar.
- [x] **Ação "solicitar alinhamento":** `request_alignment` exige observação ≥5 caracteres, mantém `pending_approval`/`purchasing`, notifica solicitante e responsável pela triagem, grava auditoria/outbox/linha do tempo.
- [x] **Entrada manual de item:** mantida como fallback do lote; o fluxo principal recomendado continua sendo colar a lista.
- [x] **Mensagem do item fora do catálogo:** badge curto na lista/detalhe e explicação completa no lote e no recebimento; a normalização agora pode ser feita na triagem ou no recebimento.
- [x] **Normalização no recebimento:** vincular a produto existente (`productId`) ou cadastrar produto novo (`newProduct` + `uomId`), com vínculo permanente em `purchase_request_items` e movimentação de estoque.
- [x] `npm run check` verde: **180/180 testes em 20 arquivos**, typecheck, lint e contrato de API; `npm run build` verde.
- [x] Verificação Playwright ponta a ponta: lote com itens fora do catálogo, triagem, alinhamento, autorização em compra direta, pedido com preços e recebimento com produto existente + cadastro rápido.
- [x] Corrigido aviso de hidratação do `PageHeader` (`<div>` dentro de `<p>`).

- [x] **Módulo LGPD — registro de base legal e operações de tratamento (24/10/2026):** migration
      `0024_legal_basis.sql` (tabelas `legal_bases` e `data_processing_operations`,
      permissões `legal.view`/`legal.manage`), worker `src/worker/legal.ts`, rotas
      `src/worker/routes/legal.ts`, página `src/client/pages/legal.tsx`, tipos em
      `src/shared/types.ts`, montado em `src/worker/index.ts` (`/api/legal`) e
      `src/client/app/router.tsx` (`/legal`). Primeiro requisito de Alta prioridade do mapeamento
      LGPD (Art. 7º) — fundacional, desacoplado e de baixo esforço. `npm run check` verde
      (typecheck, lint, check:api 50×119); build do cliente OK. Publicado em produção
      (Worker v0.9.0, `https://facil.cf-pilot-disposable.workers.dev`). Detalhes em
      `memory/DECISOES.md` (D-58).
- [x] **Módulo LGPD — consentimento para tratamento de dados (24/10/2026):** migration
      `0025_consents.sql` (tabelas `data_subjects` e `consents`,
      permissões `consent.view`/`consent.manage`), worker `src/worker/consents.ts`, rotas
      `src/worker/routes/consents.ts`, página `src/client/pages/consents.tsx`, tipos em
      `src/shared/types.ts`, montado em `src/worker/index.ts` (`/api/consent`) e
      `src/client/app/router.tsx` (`/consent`). Segundo requisito de Alta prioridade do mapeamento
      LGPD (Art. 8º) — depende da base legal (D-58), desacoplado e de baixo esforço. `npm run check`
      verde (typecheck, lint, check:api 64×165); build do cliente OK. Publicado em produção
      (Worker v0.9.0). Detalhes em `memory/DECISOES.md` (D-59).
- [x] **Módulo LGPD — encarregado (DPO) (24/10/2026):** migration
      `0026_dpo.sql` (tabela `data_protection_officers`,
      permissões `dpo.view`/`dpo.manage`), worker `src/worker/dpo.ts`, rotas
      `src/worker/routes/dpo.ts`, página `src/client/pages/dpo.tsx`, tipos em
      `src/shared/types.ts`, montado em `src/worker/index.ts` (`/api/dpo`) e
      `src/client/app/router.tsx` (`/dpo`). Terceiro requisito de Alta prioridade do mapeamento
      LGPD (Art. 41) — depende apenas da infraestrutura de usuários, desacoplado e de baixo
      esforço. `npm run check` verde (typecheck, lint, check:api 66×169); build do cliente OK.
      Publicado em produção (Worker v0.9.0). Detalhes em `memory/DECISOES.md` (D-60).
- [x] **Módulo LGPD — direitos do titular (24/10/2026):** migration
      `0027_data_subject_requests.sql` (tabela `data_subject_requests`,
      permissões `dsr.view`/`dsr.manage`), worker `src/worker/data_subject_requests.ts`, rotas
      `src/worker/routes/dsr.ts`, página `src/client/pages/data-subject-requests.tsx`, tipos em
      `src/shared/types.ts`, montado em `src/worker/index.ts` (`/api/dsr`) e
      `src/client/app/router.tsx` (`/dsr`). Quarto requisito de Alta prioridade do mapeamento
      LGPD (Arts. 18/19) — depende dos titulares (D-59) e operações (D-58), desacoplado e de
      médio esforço. `npm run check` verde (typecheck, lint, check:api 67×172); build do cliente
      OK. Publicado em produção (Worker v0.9.0). Detalhes em `memory/DECISOES.md` (D-61).
- [x] **Módulo LGPD — medidas de segurança (24/10/2026):** migration
      `0028_security_measures.sql` (tabela `security_measures`,
      permissões `sec.view`/`sec.manage`), worker `src/worker/security_measures.ts`, rotas
      `src/worker/routes/sec.ts`, página `src/client/pages/security-measures.tsx`, tipos em
      `src/shared/types.ts`, montado em `src/worker/index.ts` (`/api/sec`) e
      `src/client/app/router.tsx` (`/seguranca`). Quinto requisito de Alta prioridade do mapeamento
      LGPD (Arts. 46/49) — inventário de medidas técnicas/administrativas com status,
      responsável, revisões e evidência. `npm run check` verde (typecheck, lint, check:api
      68×176); build do cliente OK. Publicado em produção (Worker v0.9.0).
      Detalhes em `memory/DECISOES.md` (D-62).
- [x] **Módulo LGPD — incidentes de segurança (24/10/2026):** migration
      `0029_security_incidents.sql` (tabela `security_incidents`,
      permissões `incident.view`/`incident.manage`), worker
      `src/worker/security_incidents.ts`, rotas `src/worker/routes/incident.ts`,
      página `src/client/pages/security-incidents.tsx`, tipos em `src/shared/types.ts`,
      montado em `src/worker/index.ts` (`/api/incident`) e `src/client/app/router.tsx`
      (`/incidentes`). Último requisito de Alta prioridade do mapeamento LGPD (Art. 48) —
      registro com os seis elementos da comunicação obrigatória rotulados artigo por artigo,
      comunicação à ANPD e aos titulares. `npm run check` verde (typecheck, lint, check:api
      69×178); build do cliente OK. Publicado em produção (Worker v0.9.0).
      Detalhes em `memory/DECISOES.md` (D-63).

## MELHORIA MOBILE — PWA Fase 2 (pendente, sem prioridade declarada)

- [ ] Ícone 512×512 (maskable de preferência) para o prompt automático de instalação no Android.
- [ ] Service worker + offline básico (só estáticos, nunca `/api`).
- [ ] Bottom nav mobile + safe-area + alvos 44px (alternativa/complemento avaliado em 30/11/2026).

## Regras permanentes de execução

- Nunca declarar pronto sem: funcional + validado + limpo + rastreável + sem resíduos conhecidos.
- Toda pendência resolvida sai desta lista junto com a evidência (arquivo + execução + teste).