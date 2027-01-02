# Facil — Plataforma de Gestão de Facilities

Sistema interno de facilities da **CorpServices Group**: estrutura e locais,
estoque e consumo, inventário, chamados, ordens de serviço, compras com cotação
e adjudicação, relatórios, usuários/permissões e auditoria.

**Autor:** Allan Luiz Silveira Lima (Allanlugui)  
**Licença:** proprietária, todos os direitos reservados (ver `LICENSE`).  
**Assinatura:** cada release é assinada com Ed25519 (ver `docs/ASSINATURA.md`).  
**Versão atual:** `0.37.0` (publicada em 02/01/2027: ficha técnica por categoria no Patrimônio — migration aditiva 0044 `asset_spec_fields`/`asset_spec_values`, campos técnicos estruturados por categoria com modelos prontos (ar-condicionado, bomba, bebedouro, refrigeração, elevador, gerador, computador, monitor, periféricos, impressora, energia-nobreak), endpoints `GET/POST /api/assets/categories/:id/spec-fields`, `PATCH /api/assets/spec-fields/:fieldId` e `POST .../spec-fields/apply-template` (idempotente), `specValues` validados na transação de criar/editar ativo (obrigatórios, número/opção/data, obrigatoriedade sem linha parcial), `specs` nas respostas, filtro da lista por `specFieldId`+`specValue`, auditoria com mapa labels→valores e tabelas novas na exportação/eliminação de empresa; UI de Categorias (Campos técnicos/modelos), seção dinâmica no ativo, grade no detalhe e resumo na lista; Painel Plataforma 1.7.1; a 0.36.0 publicada em 01/01/2027: ajustes do Painel aprovados pelo titular — endpoints `GET/PATCH /api/platform/mail-settings` (resumo sem segredos; PATCH só Owner grava `mail.*` de `cmp_platform`, segredo em branco preservado, auditoria sem valores) e `POST /api/platform/me/change-password` (autoatendimento do operador logado, revoga as outras sessões, audita sem senhas), mailer lê `mail.from_name`/`mail.smtp_*` com settings de `cmp_platform` sobrepondo `PLATFORM_MAIL_*` do env; sem migration; Painel Plataforma 1.7.0; a 0.35.1 publicada em 01/01/2027: correção de conteúdo dos e-mails `platform_*` — assuntos enxutos e padronizados `[Facil] FAC-… — evento` sem repetir código/emoji, corpo texto puro curto com protocolo em linha própria, no máximo um link, assinatura de uma linha e sem copiar a mensagem do cliente; sem migration; Painel Plataforma 1.6.0; a 0.35.0 publicada em 01/01/2027: ajustes pós-teste da Fase 2 — fila/detalhe/KPIs do Painel com atualização automática visível (15s/12s/30s), anexo enviado pela equipe pelo Painel (multipart, R2 do tenant), encerramento/cancelamento do chamado pelo admin cliente na aba Suporte Facil (sem justificativa antes da 1ª resposta; obrigatória ≥10 após início da conversa; migration 0043 `cancel_*`), e-mails por movimentação nos dois sentidos com kinds `platform_*` entregues pela config de e-mail da plataforma (`cmp_platform` ou env/segredos `PLATFORM_MAIL_*` do Worker, nunca pela config do tenant), outbox/retry do tenant invisíveis aos kinds `platform_*` e banner "reconectando" sem oscilações espúrias; Painel Plataforma 1.5.0; a 0.34.0 publicada em 31/12/2026: Fase 2 — Central de Comunicação equipe ↔ clientes, D-104: canal "Suporte Facil" aberto pelo administrador da empresa cliente na aba extra de `/ajuda` (só admin; 403 para os demais papéis), sobre o suporte existente com migrations 0041/0042 (`audience`, `priority`, `category`, `platform_status`, `protocol` `FAC-<ano>-<seq6>` único global via contador de `cmp_platform`, `archived_at`, SLA em minutos úteis com pausa em `waiting_customer`), anexos do tenant, e-mail transacional e notas internas invisíveis ao cliente; Painel Plataforma 1.4.0 com fila por situação (Abertos/Pendentes/Em atendimento/Arquivados), protocolo, detalhe com resposta pública × nota interna, templates, SLA, anexos e ações rápidas; a 0.33.1 publicada em 31/12/2026: D-103 urgente — o link genérico do Facil (`/`, `/login`) exibe SOMENTE a identidade do produto Facil antes do login (`setup-status` público devolve apenas defaults; boot web não aplica marca de tenant; login genérico sem fetch de marca e sem fallback "CorpServices Group"; `?empresa=` ignorado); link personalizado do cliente `GET /acesso/<slug>` abre a mesma tela de login com a identidade visual da empresa cliente (endpoint allowlist `/api/branding/public?slug=` mantido só para essa rota, com `Cache-Control: no-store` e URLs de mídia assinadas de TTL curto ~30 min); `/branding-asset/:companyId/:file` exige URL assinada válida (`HMAC-SHA256` com segredo `BRANDING_ASSET_URL_SECRET`, comparação em tempo constante) ou sessão (cookie/Bearer) do mesmo tenant (anônimo 401, outro tenant 404, cache `private, max-age=31536000, immutable`); payloads autenticados (`/login`, `/me`, `/settings`) seguem com a marca do tenant e URLs assinadas de TTL longo (~30 dias) para o app mobile; logout/estado anônimo reseta ao produto; sem migration; Painel 1.3.0 intocado; a 0.33.0 publicada em 31/12/2026: Fase 1 do Painel Plataforma (D-100/D-101) - papéis fixos de operador da plataforma (`platform_owner|platform_admin|platform_support|platform_reader`, migration 0040, `requirePlatformRole` por rota no servidor: GETs = qualquer staff; mutações de empresa/segurança = owner+admin; eliminar empresa e gerir equipe = só owner), equipe de operadores (`/api/platform/operators` criar/editar/resetar só pelo Owner, senha temporária exibida uma vez, fora de auditoria/log), Empresa 360° (`GET /api/platform/companies/:id/detail`, só metadados), busca global (`GET /api/platform/search`, LIKE escapado), overview (`GET /api/platform/overview`), **trava D-101** (empresa `active` → preview e DELETE 409 `COMPANY_ACTIVE_PROTECTED`; só empresa suspensa elimina) e `reason` obrigatório (1-200) em suspender/exportar/eliminar; a 0.32.0 publicada em 30/12/2026: desbloqueios e resets auditados de segurança pela conta de plataforma, sem apagar auditoria — `GET /api/platform/security/blocked-logins` lista todos os usuários de clientes com o tempo de bloqueio correndo (empresa, nome, perfil com selo de administrador, falhas na janela de 15 min e última tentativa); `POST /api/platform/security/reset-login-throttle` zera a janela (restrito a usuários `roles.code = 'admin'`, 403 caso contrário) gravando `login_throttle_reset` na empresa do usuário e `login.throttle.reset` em `cmp_platform`; `POST /api/platform/security/reset-user-password` redefine a senha de um administrador de cliente gerando senha temporária `Fl-...` exibida uma vez (revoga sessões, exige troca no primeiro acesso, já libera o bloqueio e nunca grava a senha em auditoria/log); `GET /api/platform/security/find-admin?email=` busca administradores de clientes por e-mail; a contagem de 10 falhas/15 min do login passa a começar no instante do reset; botões e recuperação ficam no Painel Plataforma 1.1.0; sem migration; a 0.31.7 publicada em 30/12/2026: quatro campos independentes de logomarca em Configurações › Geral › Identidade Visual — "Logo do menu aberto (tema claro)", "Logo do menu aberto (tema escuro)", "Logo do menu fechado (tema claro)" e "Logo do menu fechado (tema escuro)" (PNG, JPG ou WebP, qualquer proporção, exibidas inteiras sem cortar nem distorcer; sem `.ico`), com o menu fechado usando a variante do tema atual e fallback entre variantes da mesma empresa; a 0.31.6 publicada em 30/12/2026: dois uploads separados de logomarca em Configurações › Geral › Identidade Visual — "Logo do menu aberto (tema claro)" e "Logo do menu aberto (tema escuro)" para o menu lateral aberto, e o novo campo "Logo do menu fechado" para o menu recolhido (PNG, JPG ou WebP, qualquer proporção, exibida inteira sem cortar nem distorcer; sem `.ico`); ao fechar o menu a logo do menu aberto sai na transição e a logo do menu fechado aparece quando o menu já está fechado (nunca a mesma logo comprimida); isolamento white-label por empresa comprovado em testes cross-tenant; a 0.31.5 publicada em 30/12/2026: ajuste visual pedido pelo titular — o menu lateral aberto no desktop agora tem largura automática ajustada ao conteúdo real, ocupando só o necessário: o maior valor entre o item mais largo do menu e o cabeçalho com a logo atual (altura 52px + seta de recolher), sem largura fixa, sem truncar rótulos e sem cortar a logo; o menu fechado continua 56px com a orelha externa e o drawer mobile segue inalterado; a 0.31.4 publicada em 30/12/2026: ajuste pontual na aba Estrutura › Tipos de local — ordenação automática em ordem alfabética pelo nome em português (ativos primeiro, acentos e caixa corretos via `localeCompare` pt-BR), com a coluna e o campo manuais "Ordem" removidos dessa aba e o `GET /api/structure/location-types` deixando de ordenar por `sort_order` (coluna mantida no banco/retorno por compatibilidade; nenhum outro módulo alterado); a 0.31.3 publicada em 30/12/2026 após revisão local completa e aprovação explícita do titular: pacote de UI com a tela Configurações sem cabeçalho externo nem barra de chips — visão geral em 3 grupos/15 cartões sem o selo "abre tela" e seções com título + Voltar —, remoção de `company.name` da interface e do catálogo editável (`GET /api/settings` com 26 chaves; o dado segue no banco só para uso interno), remoção do nome da topbar e do rodapé lateral, menu lateral recolhido de 56px com orelha externa de expandir e seta ← no aberto, logo reduzida do cliente no menu recolhido (`resolveEffectiveLogo` em `src/client/lib/logo-resolver.ts`: empresa que personalizou qualquer logo aparece com a própria marca nos dois temas — claro e Noturno —, símbolo do produto só quando nada foi personalizado) e Identidade Visual orientando cadastrar os dois tipos de logo (tema claro e tema escuro) com aviso do slot faltante e status real de personalização; a 0.31.2 tela Configurações restaurada por completo e reorganizada em grupos — Dados e aparência da empresa, Parâmetros operacionais e Módulos/cadastros/relatórios, com navegação por chips entre as 8 seções — mantendo `GET /api/settings` projetando o catálogo completo com defaults de runtime sem gravar dados; todos os cartões/seções/atalhos originais preservados e dados da CorpServices seguem limpos; a 0.31.1 ajuste fino da capa do dashboard: no desktop a janela usa `md:aspect-[47/10] md:h-auto` com `object-cover` para a logo aparecer completa com respiro acima e abaixo, sem exibir a arte inteira; a 0.31.0 migration 0039 reconcilia `legal.view`/`legal.manage` — 71 permissões — e concede o catálogo completo ao perfil Administrador, que agora é editável com a guarda mínima de `users.permissions`; Configurações enxuta com Geral, Identidade Visual e Usuários; provisão mínima de empresas novas só com `company.*`, perfil Administrador 100% e primeiro admin; assistente de primeira configuração em 3 passos exibido uma única vez por empresa via `setup.completed_at`; a 0.30.0 rota `GET /api/platform/audit` restrita à empresa de plataforma `cmp_platform` — proíbe filtro por empresa cliente — e correção do cron `*/5 * * * *` do outbox: o handler `scheduled` filtrava um rótulo inexistente e nunca processava, além do `.run()` ausente nas atualizações de status do consumidor; a 0.29.1 script `create-platform-admin` corrigido para Windows sem `npx.cmd`, minuta `docs/DPA-MODELO.md` Controlador × Operador — documento-modelo, não é parecer jurídico — e memória P-21 corrigida; sem migration; a 0.29.0 eliminação definitiva de empresa cliente pela conta de plataforma: prévia de impacto com contagens por tabela e objetos R2, `DELETE` só em empresa suspensa com confirmação slug + `ELIMINAR` + contagens revalidadas, exclusão atômica no D1 com as mesmas listas da exportação em ordem segura de FKs, R2 apagado depois e auditoria `company.delete` na plataforma; a 0.28.0 F6 LGPD tenant-aware: suspensão/reativação de empresa com bloqueio de login e revogação de sessões sem apagar dados, exportação completa de uma empresa em ZIP pela conta de plataforma com auditoria `company.export`, favicon sempre do produto Facil — fora da personalização por empresa — e documentação `docs/RETENCAO-LGPD.md` + `docs/RIPD-MODELO.md`; a 0.27.0 identidade visual do produto Facil aplicada: novos assets em `/branding/*` com os mesmos nomes, splash com o símbolo oficial fora de `#root` e `facilBootDone()` no primeiro commit; a 0.26.0 F4 identidade visual por empresa: nome, cor, logos claro/escuro, fundo do login e capa da home em Configurações › Geral, mídia versionada por tenant no R2 servida pelo Worker e login por `?empresa=<slug>` com endpoint público somente-leitura; a 0.25.0 F3 endurecimento multi-tenant: `company_id` NOT NULL, UNIQUEs por empresa, provisão transacional de novas empresas, super-admin de plataforma sem acesso a dados de tenant e auditoria de joins auxiliares; a 0.24.0 F2 isolamento multi-tenant: rotas e consultas escopadas por `company_id` da sessão, anexos R2 com prefixo por empresa, contadores/settings/triggers por empresa e suíte `30-tenant-isolation`; a 0.23.0 fundação SaaS F1: empresa padrão CorpServices + `company_id` nullable/backfill + `settings` por empresa; a 0.22.0 anexos idempotentes via request_key p/ o app offline-first; a 0.21.0 token mobile Bearer + rota pública do APK; a 0.20.3 botão Voltar em linha própria; a 0.20.2 Central só em Configurações; a 0.20.1 Estoque como módulo único com 4 abas; a 0.20.0 Central: renomear, arquivar, excluir/restaurar e ZIP em lote; a 0.19.0 Central em consulta somente-leitura; a 0.18.0 duplicação inteligente de chamados e OS; a 0.17.1 PDFs operacionais refinados; a 0.17.0 PDF profissional salvo como anexo + identidade institucional; a 0.16.1 cabeçalhos limpos com menu ⋮; a 0.16.0 chamado acompanha a OS e encerra sozinho; a 0.15.6 câmera da execução liberada; a 0.15.5 logo em toda a largura; a 0.15.4 símbolo do menu recolhido; a 0.15.3 skeleton em tudo; a 0.15.0 PWA instalável + offline básico; a 0.14.0 menu no kit; a 0.13.2 config sem abas + `/` no-store; a 0.13.1 shell fora do cache; a 0.13.0 kit corporate; a 0.12.2 remove aba duplicada; a 0.12.1 PWA Fase 1; a 0.12.0 ícones + tooltip; a 0.11.5 símbolo puro; a 0.11.4 coreografia; a 0.11.3 logo; a 0.11.2 brand só-logo; a 0.11.1 fechar espelha abrir; a 0.11.0 volta + sidebar; a 0.10.5 dialogs; a 0.10.4 notificações; a 0.10.3 cascata; a 0.10.2 mobile; a 0.10.1 versão; a 0.10.0 motion; a 0.9.0 LGPD; a 0.8.0 Patrimônio).

> A autoria é registrada apenas pelo nome. CPF e e-mail pessoal do autor não são
> armazenados nem exibidos pelo sistema, pela documentação ou pelo repositório.

## O que o sistema faz

| Módulo | Entrega |
| --- | --- |
| Estrutura | Unidades, almoxarifados, salas, tipos de local e escopo por usuário |
| Catálogo | Produtos, SKUs, unidades, fornecedores, categorias e preços |
| Estoque | Saldos por local, entradas, saídas, transferências, ajustes e inventário |
| Patrimônio | Ativos com código/etiqueta, local, responsável, aquisição, garantia, movimentações auditadas, histórico e categorias |
| Consumo | Consumo por equipe, centro de custo e período |
| Chamados | Abertura, triagem, atribuição, prioridade, categoria, SLA e anexos |
| Ordens de serviço | Checklist, materiais, responsável, execução e conclusão |
| Compras v1 | Fluxo legado: aprovação única, cotação, pedido e recebimento |
| Compras v2 | Gestor → direção → compras, envio direto, compra direta, adjudicação por item, pedidos por fornecedor e itens fora do catálogo |
| Compras v3 | Por setor: triagem do comprador → gestor de Compras → comprador → pedido → estoque recebe, com devolução para ajuste do solicitante |
| Controle do sistema | Exclusão/arquivamento de cadastros com prévia de impacto, preservação do histórico e aviso aos administradores |
| Suporte | Chat em tempo real (WebSocket + fallback de polling), digitação, presença e acompanhamento público por token |
| Relatórios | Estoque, movimentos, consumo, chamados, ordens, compras e exportação |
| Administração | Usuários, perfis, permissões, configurações, auditoria e notificações |
| Integrações | Outbox transacional para NetSuite/ServiceNow e intake externo de chamados |

## Stack

- **Cloudflare Workers** (runtime) + **Hono 4** (API)
- **D1** (banco SQLite gerenciado, plano gratuito) + **R2** (anexos do suporte, opcional)
- **React 19 + Vite 7 + Tailwind v4 + React Router 7** (interface)
- **Zod 4** (validação) + **Vitest 5** (204 testes em 24 arquivos)
- **Durable Objects** (`SupportRoom`) para chat de suporte em tempo real, com
  D1 como fonte da verdade e polling de 60s como fallback
- **Wrangler 4** (desenvolvimento, migrations e deploy)
- **Ed25519** (assinatura de release, chave privada fora do repositório)

Não há serviço pago obrigatório. O sistema foi desenhado para rodar no plano
gratuito da Cloudflare e em qualquer rede com acesso HTTPS.

## Rodar localmente

```bash
npm install
npx wrangler d1 migrations apply facil-db --local
npm run seed            # opcional: dados demo (*@demo.local / Demo@Facil2026)
npm run dev             # API em http://127.0.0.1:8787
npm run dev:client      # interface em http://localhost:5173
```

No Windows, use a interface pela porta **5173** (o watcher de assets do
`wrangler dev` pode falhar com EPERM após o build).

## Verificações

```bash
npm run check           # typecheck + lint + contrato de API + 204 testes
npm run build           # build da interface + Worker
npm run verify          # confere a assinatura da release atual
```

O `npm run check` cobre:

- TypeScript do Worker e do cliente;
- ESLint;
- contrato entre as rotas chamadas pelo cliente e as rotas registradas na API;
- testes de integração no runtime real do Workers (`workerd` + Miniflare) com
  D1 isolado por arquivo e migrations reais.

## Publicar

```bash
npx wrangler d1 create facil-db          # uma vez; cole o id no wrangler.jsonc
npx wrangler d1 migrations apply facil-db --remote
npx wrangler r2 bucket create facil-attachments   # opcional (anexos do suporte)
npm run deploy                           # assina a release + checks + build + deploy
```

Ordem recomendada para esta versão:

1. Confirmar as migrations no D1 remoto com `npm run db:migrate:remote` (a
   `0023_assets.sql` já foi aplicada na 0.7.1; o comando é idempotente).
2. Configurar `TICKET_INTAKE_KEY` com `wrangler secret put` (sem colocar no repo).
3. Rodar `npm run deploy`.
4. Abrir a URL e validar o login; em instalação nova, concluir a **Instalação
   inicial** (empresa, administrador e senha).
5. Validar `/api/health`, `/build-info.json` e os cabeçalhos `X-Facil-*`.

Guia completo para a equipe de TI: **`docs/IMPLANTACAO.md`**.

## Multi-tenant e administração da plataforma

O Facil opera várias empresas no mesmo D1, com todos os dados escopados por
`company_id` (NOT NULL desde a 0.25.0). A empresa padrão é `cmp_corpservices`.

### Identidade visual por empresa (F4, 0.26.0)

Cada empresa personaliza a própria marca em **Configurações › Geral › Identidade
Visual**: nome de exibição, cor principal, as imagens de logo (tema claro e
escuro), fundo da tela de login e capa da home. Sem personalização, o
sistema mantém exatamente os arquivos estáticos de `src/client/public/branding/`.
O favicon é sempre o do produto Facil (desde a 0.28.0 não há upload por empresa).

- Imagens são validadas pela assinatura binária no Worker (PNG/JPG/WebP),
  com teto por slot, e gravadas no R2 em
  `t/{company_id}/branding/{slot}-{hash}.{ext}`; o D1 guarda só a chave.
- A leitura pública usa `/branding-asset/{company_id}/{arquivo}` (cache
  imutável); o login aceita `?empresa=<slug>` e consulta
  `GET /api/branding/public?slug=`, que devolve somente dados de apresentação e
  responde 404 uniforme para slug inexistente.

A conta de plataforma (super-admin, decisão D-84) gerencia empresas mas nunca
lê nem escreve dados de empresa cliente. Ela é criada fora de banda, nunca por
migration:

```bash
node scripts/create-platform-admin.mjs --email plataforma@exemplo.com --name "Administrador da Plataforma"
```

O script imprime a senha temporária uma única vez (troca obrigatória no primeiro
login) e grava SQL para `wrangler d1 execute --file`; use `--remote` para
produção. Com a sessão de plataforma:

- `GET /api/platform/companies` lista as empresas;
- `POST /api/platform/companies` provisiona uma empresa completa (empresa,
  settings sem segredos, perfis/permissões, dados de referência, estrutura
  inicial e primeiro admin com senha temporária), de forma transacional e
  idempotente pelo slug.

Qualquer tentativa da conta de plataforma em rota de tenant é negada (403) e
auditada; usuários comuns recebem 403 em `/api/platform`.

### Ciclo de vida da empresa cliente (F6/F7, 0.28.0–0.29.0)

Desligamento sem perda acidental (`docs/RETENCAO-LGPD.md`, `docs/RIPD-MODELO.md`):

- `PATCH /api/platform/companies/:id/status` com `{"status":"suspended"}` suspende
  a empresa: revoga as sessões ativas, bloqueia o login (403 após validar a
  senha, auditado em `auth/login_company_suspended`) e **não apaga nenhum dado**;
  `{"status":"active"}` reativa. A empresa de plataforma não pode ser suspensa.
- `GET /api/platform/companies/:id/export` devolve um ZIP somente-leitura com o
  manifest e os dados da empresa (43 tabelas com `company_id` + 16 filhas,
  anexos D1/R2 e demais objetos `t/{company_id}/`), sem `sessions`, sem hashes
  de senha e com segredos de `settings` redigidos; cada chamada é auditada
  (`company.export`). É uma das exceções documentadas à regra da plataforma não
  ler dados de tenant.
- `GET /api/platform/companies/:id/deletion-preview` (0.29.0) mostra o impacto
  da eliminação sem apagar nada: `tableCounts` (43 tabelas + 16 filhas +
  `sessions`), `totalRows`, `attachmentCount` e `r2ObjectCount`.
- `DELETE /api/platform/companies/:id` (0.29.0) elimina definitivamente uma
  empresa **suspensa** com confirmação explícita do super-admin (`confirmSlug`,
  `confirmPhrase: "ELIMINAR"` e `expectedTotalRows` igual ao recalculado no
  servidor); apaga no D1 num batch atômico (filhas → `sessions` → tabelas do
  tenant em ordem segura de FKs → `companies`) e depois as chaves R2 do
  prefixo `t/{company_id}/` e dos anexos da empresa; audita `company.delete`
  na empresa de plataforma. Nunca é automática.

## Fluxo corporativo de compras

O fluxo **v3** é o padrão para solicitações novas: é por setor e tem
autorização do responsável de Compras antes de qualquer cotação. O v1 e o v2
continuam disponíveis para solicitações antigas e integrações que declarem
`workflowVersion: 1` ou `2`.

```text
Solicitante
  └─ cria e envia (setor vem do login; local, prioridade e itens)
       └─ Triagem de Compras (comprador/analista) ajusta itens e encaminha
            └─ Gestor de Compras aprova/refina (modo, pagamento, centro de custo)
                 ├─ devolve ao solicitante para ajuste → solicitante corrige e reenvia
                 └─ autoriza (cotação, orçamento ou compra direta)
                      └─ Comprador registra propostas e emite pedido por fornecedor
                           └─ Estoque confere e lança a nota fiscal
```

Caminhos alternativos do v3:

- **Devolução para ajuste:** o gestor de Compras devolve a solicitação ao
  solicitante com um motivo (mínimo 5 caracteres). O status continua
  `pending_approval`, a solicitação sai das filas e o solicitante recebe um
  aviso; ao corrigir itens/cabeçalho e reenviar, ela volta direto à fila do
  gestor de Compras (a triagem já foi concluída).
- **Cotação:** exige pelo menos 2 propostas registradas antes de devolver para
  aprovação.
- **Orçamento:** fornecedor único, fluxo separado, mesma aprovação da cotação.
- **Compra direta:** o responsável de Compras autoriza sem cotação; só é
  possível quando a forma de pagamento não exige cotação.
- **Formas de pagamento:** cada método define se exige autorização e se exige
  cotação; a UI e o backend aplicam as duas regras.

Caminhos do v2 (legado, mantido):

- **Envio direto a compras:** o gestor do setor envia a solicitação direto para
  a triagem de compras, sem passar pela direção. A triagem pode devolver à
  direção ou autorizar a compra direta.
- **Compra direta:** compras autoriza a compra sem cotação; os itens são
  marcados como `purchase_mode = direct` e seguem para o pedido.
- **Adjudicação dividida:** fornecedores diferentes podem ganhar itens
  diferentes da mesma solicitação, gerando um pedido por fornecedor.
- **Item fora do catálogo:** o solicitante pode descrever o produto quando ele
  ainda não existe. A compra segue normalmente e o cadastro pode ser concluído
  durante o processo ou no recebimento, com revisão dos dados.

Regras que o backend garante:

- quem solicita não aprova a própria solicitação;
- o gestor só decide nos setores que gerencia (ou em todos, se administrador);
- a autorização e a aprovação de Compras são de quem tem a permissão do setor;
- cotação exige pelo menos 2 propostas e orçamento aceita apenas 1;
- compra direta respeita a forma de pagamento (sem cotação quando proibido);
- o pedido inclui todos os itens aprovados e respeita o fornecedor adjudicado;
- o recebimento exige nota fiscal, atualiza solicitação, pedido e linha do pedido;
- excluir um cadastro com histórico **arquiva** o registro (não apaga), mantém o
  nome original com a marca `(excluído)` e bloqueia a exclusão quando há saldo de
  estoque ou registros filhos;
- cada operação grava auditoria, notificação interna, e-mail em outbox e evento
  de integração.

Detalhes de estados, permissões, payloads e erros: **`docs/COMPRAS.md`**.

## Controle do sistema

Administradores acessam **Configurações → Controle do sistema** (ou `/controle`).
A tela concentra a exclusão dos cadastros mestres — locais, unidades, tipos de
local, setores, categorias de produto, unidades de medida, fornecedores,
produtos, centros de custo, formas de pagamento, categorias de chamado e
usuários. Criação e edição continuam nas telas de cada módulo.

Antes de executar, o servidor recalcula o impacto (nunca confia no cliente) e a
confirmação mostra exatamente o que será afetado:

- **Sem histórico:** exclusão física definitiva.
- **Com histórico:** arquivamento (`deleted_at` + `deleted_by`); o registro sai
  das listas e seletores, mas chamados, OS, compras e movimentações continuam
  exibindo o nome original com a marca `(excluído)`.
- **Com bloqueio:** saldo de estoque ou registros filhos ativos impedem a ação
  até que sejam resolvidos.
- **Aviso:** cada exclusão/arquivamento grava auditoria e notifica os demais
  administradores ativos (o autor não recebe o próprio aviso).

Outros administradores são criados em **Usuários**, atribuindo o perfil
**Administrador do sistema**. O sistema impede remover ou rebaixar o último
administrador e impede que alguém exclua a própria conta.

## NetSuite e ServiceNow

A integração é preparada, não concluída:

- **Saída:** `integration_outbox` grava eventos na mesma transação da compra.
  Um integrador futuro consome, envia ao NetSuite e confirma por API.
- **Entrada:** `POST /api/intake/tickets` recebe chamados do ServiceNow com
  chave de serviço e idempotência por `externalRef`.
- **Administração:** `GET /api/integrations/outbox` e
  `POST /api/integrations/outbox/:id/ack` permitem inspecionar e confirmar.
- **Sem chamadas externas no caminho crítico:** nenhuma aprovação ou
  recebimento depende de NetSuite/ServiceNow disponível.

Contrato completo, eventos, mapeamento proposto e configuração de segredo:
**`docs/INTEGRACOES.md`**.

## Mapa do repositório

```text
src/worker/                 API Hono e regras de negócio
  index.ts                 montagem das rotas, segurança e estáticos
  auth.ts                  sessão, permissões e escopo
  audit.ts                 trilha de auditoria
  control.ts               motor de impacto, exclusão segura e arquivamento
  db.ts                    helpers D1 e statements
  errors.ts                formato único de erro
  notify.ts                notificações internas
  outbox.ts                eventos idempotentes de integração
    purchase-access.ts       visibilidade de compras por perfil/local/setor
  support-room.ts           Durable Object da sala de suporte (WebSocket)
  routes/
    auth.ts                login, setup, sessão, perfil
    structure.ts           unidades, locais e salas
    users.ts               usuários, perfis e permissões
    catalog.ts             produtos, fornecedores e unidades
    stock.ts               saldos e movimentações
    consumption.ts         consumo
    inventories.ts         inventários
    tickets.ts             chamados
    workorders.ts          ordens de serviço
    purchases.ts           compras v1/v2/v3, cotação, orçamento, compra direta, adjudicação, pedidos e recebimentos
    control.ts             controle do sistema: impacto, exclusão/arquivamento e notificações
    dashboard.ts           resumo e alertas
    reports.ts             relatórios e exportação
    settings.ts            configurações e credenciais
    audit.ts               consulta de auditoria
    attachments.ts         anexos (R2 opcional)
    notifications.ts       notificações
    support.ts             suporte público e interno (tempo real)
    intake.ts              entrada externa de chamados
    integrations.ts        inspeção e confirmação do outbox

src/client/                 interface React
  app/                     layout, guardas, rotas e tema
  pages/                   login, painel, compras, chamados, OS, relatórios etc.
  components/              componentes reutilizáveis
  lib/                     API, sessão, marca, tema e utilitários
  public/branding/         logo, capas, favicon e wallpaper

src/shared/                 tipos, permissões e contratos usados nos dois lados
migrations/                 migrations D1 (0001..0022)
seeds/                      dados demo e reset local
tests/                      testes de integração (Worker + D1)
scripts/                    contrato de API, assinatura e release
docs/                       implantação, assinatura, compras, integrações e versão
memory/                     decisões, status, histórico, problemas e TODO
```

## Dados e migrations

- 38 migrations aplicadas em sequência; a última é
  `0038_branding_settings.sql`.
- Tabelas centrais do fluxo novo: `cost_centers`, `purchase_awards`,
  `purchase_orders`, `purchase_order_items`, `integration_outbox`,
  `ticket_intake_events`, `departments`, `department_managers` e
  `payment_methods`.
- A migration 0019 é **aditiva**: adiciona colunas e tabelas, marca solicitações
  antigas como versão 1 e não remove dados.
- A migration 0020 também é **aditiva**: cria setores, gestores de setor,
  formas de pagamento e as colunas do fluxo v3 (`workflow_version`,
  `flow_revision`, `purchase_mode`, `payment_method_id`, `payment_terms`,
  nota fiscal no recebimento e permissões do setor de Compras).
- A migration 0021 é **aditiva**: adiciona `triage_completed_at` e
  `triage_completed_by` para separar a triagem do comprador da aprovação do
  gestor de Compras.
- A migration 0022 é **aditiva**: adiciona `returned_at`, `returned_by` e
  `returned_reason` (devolução para ajuste) e `deleted_at`/`deleted_by` nos
  cadastros mestres (arquivamento com histórico preservado). `deleted_by` é
  `TEXT` sem FK para não travar reset/recriação de usuário.
- A migration não cria o usuário `user_intake` em banco novo antes da
  instalação inicial; ele é criado no primeiro intake.
- Centros de custo iniciais: `CC-ADM`, `CC-OPE`, `CC-MAN`, `CC-LIM`.

## Decisões que não devem ser desfeitas sem migração

1. **v1 e v2 convivem.** Remover o v1 quebra histórico e integrações antigas.
2. **Permissões separadas.** `view_all`, `authorize`, `award` e `direct` não
   podem voltar a ser um único `purchases.approve`.
3. **Adjudicação por item.** O vencedor é por item, não por solicitação.
4. **Pedido por fornecedor.** Um pedido por fornecedor; o recebimento pode ser
   parcial e por pedido.
5. **Outbox na mesma transação.** Evento e operação precisam continuar juntos.
6. **Idempotência do intake.** `(source, external_ref)` é único.
7. **Valores em centavos.** Não usar float para dinheiro.
8. **Segredo fora do repositório.** Chaves só por `wrangler secret put`.
9. **Exclusão com histórico é arquivamento.** Cadastros referenciados por
   chamados, OS, compras ou movimentações nunca são apagados fisicamente;
   `deleted_at` esconde das listas e o nome original continua resolvendo no
   histórico com a marca `(excluído)`.

## E-mail da plataforma (Suporte Facil — kinds `platform_*`)

Os avisos do canal "Suporte Facil" (`platform_operator_notify` e
`platform_customer_notify`) usam primeiro as configurações `mail.*` da empresa
`cmp_platform`; se estiverem ausentes/desabilitadas, o Worker usa variáveis de
ambiente/segredos próprios (nomes exatos; **nenhum valor fica no repositório**):

| Nome | Formato | Segredo |
| --- | --- | --- |
| `PLATFORM_MAIL_ENABLED` | texto `true` para habilitar (qualquer outro valor = desligado) | não |
| `PLATFORM_MAIL_PROVIDER` | `resend`, `brevo`, `gmail` ou `relay` (mesmos provedores do `mail.provider`) | não |
| `PLATFORM_MAIL_FROM` | e-mail remetente (ex.: `nao-responda@seudominio.com`) | não |
| `PLATFORM_MAIL_FROM_NAME` | nome exibido do remetente (opcional; padrão `Facil`) | não |
| `PLATFORM_MAIL_API_KEY` | chave de API (provedores `resend`/`brevo`) | **sim** |
| `PLATFORM_MAIL_SMTP_USER` | conta SMTP (provedor `gmail`; opcional, padrão `PLATFORM_MAIL_FROM`) | não |
| `PLATFORM_MAIL_SMTP_PASS` | senha de app do Gmail (provedor `gmail`) | **sim** |
| `PLATFORM_MAIL_SMTP_HOST` | host SMTP (opcional; provedor `gmail` padrão `smtp.gmail.com`) | não |
| `PLATFORM_MAIL_SMTP_PORT` | porta SMTP numérica (opcional; provedor `gmail` padrão `465`) | não |
| `PLATFORM_MAIL_RELAY_URL` | URL HTTPS do Web App do relay (provedor `relay`) | não |
| `PLATFORM_MAIL_RELAY_SECRET` | segredo compartilhado com o relay (provedor `relay`) | **sim** |

Cadastre no Worker `facil` (Cloudflare → Settings → Variables and Secrets):
variáveis simples como texto e os itens marcados como **segredo**. Sem o
`PLATFORM_MAIL_ENABLED=true` (ou sem `mail.*` em `cmp_platform`), os e-mails do
canal ficam `pending` na fila e invisíveis ao tenant; o restante do canal
(chamados, tempo real, anexos, cancelamento) funciona normalmente.

## Segurança e privacidade

- Sessão por cookie `HttpOnly`, `SameSite` e expiração; senhas com hash e salt.
- Permissões verificadas no Worker, não apenas na interface.
- Escopo de local aplicado em chamados, OS, compras, estoque e relatórios.
- Cabeçalhos de segurança, CSP, HSTS, `no-store` na API e proteção de mesma
  origem para escritas.
- Uploads com validação de tipo e limite; SVG/HTML bloqueados.
- Credenciais de configuração mascaradas e redigidas na auditoria.
- Nenhum segredo de produção no repositório ou no manifesto assinado.
- CPF/e-mail do autor não são armazenados nem exibidos; a autoria é só o nome.
- O repositório deve permanecer privado.

## Erros conhecidos e limitações

| Situação | Efeito | Contorno |
| --- | --- | --- |
| R2 não configurado | Anexos do suporte retornam `503 R2_UNAVAILABLE` | Configurar bucket R2 ou operar sem anexos |
| `TICKET_INTAKE_KEY` ausente | Intake externo retorna `503 INTAKE_DISABLED` | Configurar o segredo antes de habilitar o ServiceNow |
| Sem domínio próprio | URL permanece `*.workers.dev` | Configurar domínio e Cloudflare Access |
| Sem CI | Deploy é local e assinado | Rodar `npm run check` e `npm run deploy` |
| Força bruta | Limitação localizada no login/suporte, não WAF global | Ativar Cloudflare Access/WAF se exposto |
| NetSuite | Outbox pronto, consumidor não | Construir integrador e homologar mapeamento fiscal |
| Centros de custo | Seed fixo na migration; a UI só exclui pelo Controle do sistema | Criar tela administrativa de centros de custo |
| Alçada por valor | Não há aprovação automática por faixa de valor | Definir regra antes de produção ampla |

## Operação e recuperação

- **Backup:** exportar D1 periodicamente (`wrangler d1 export`) e guardar fora da
  Cloudflare. A chave de assinatura também precisa de backup próprio.
- **Atualização:** aplicar migrations antes do deploy; nunca editar uma release
  já publicada.
- **Rollback:** o Worker pode voltar para a release anterior, mas migrations
  aditivas não são revertidas automaticamente. Faça backup antes.
- **Assinatura:** `npm run sign` gera `SIGNATURE.json`; `npm run verify` confere
  versão, árvore e autor.
- **Produção atual:** `https://facil.cf-pilot-disposable.workers.dev`
  (release 0.7.0; `/api/health` informa o hash da árvore em execução).

## Memória e continuidade

- `memory/STATUS.md` — estado real, validações e pendências.
- `memory/DECISOES.md` — decisões arquiteturais e de produto.
- `memory/TODO.md` — próximos passos priorizados.
- `memory/PROBLEMAS.md` — problemas conhecidos e contornos.
- `memory/HISTORICO.md` — linha do tempo das etapas.
- `memory/INDEX.md` — índice da memória.
- `docs/COMPRAS.md` — fluxo v3 por setor em detalhe (v2 e v1 documentados junto).
- `docs/INTEGRACOES.md` — outbox, NetSuite e ServiceNow.
- `docs/IMPLANTACAO.md` — implantação corporativa, domínio, backup e atualização.
- `docs/ASSINATURA.md` — assinatura digital e custódia da chave.

## Handoff para a próxima equipe

1. Ler `memory/STATUS.md`, `docs/COMPRAS.md` e `docs/INTEGRACOES.md`.
2. Rodar `npm install`, `npm run check` e `npm run build`.
3. Aplicar a migration 0019 no D1 de destino e configurar
   `TICKET_INTAKE_KEY`.
4. Validar o fluxo v2 com os perfis reais (gestor, direção, compras,
   comprador) antes de abrir para a empresa.
5. Homologar centros de custo, plano de contas e alçadas com a controladoria.
6. Construir o consumidor do outbox e o mapeamento NetSuite.
7. Configurar domínio, Cloudflare Access, backup e rotação de credenciais.
8. Subir a versão, assinar, publicar e registrar a validação em `memory/`.

## Estrutura de documentação

- `docs/IMPLANTACAO.md` — implantação corporativa, domínio, backup, atualização.
- `docs/ASSINATURA.md` — assinatura digital, verificação e custódia da chave.
- `docs/COMPRAS.md` — fluxo corporativo de compras.
- `docs/INTEGRACOES.md` — outbox, NetSuite e ServiceNow.
- `docs/VERSIONAMENTO.md` — regra de versão e release.
- `docs/SEGURANCA-AUDITORIA-2026-10-20.md` — auditoria de segurança.
- `docs/anexos-suporte.md` — anexos do suporte (R2).
- `docs/email-gmail-senha-app.md` / `docs/email-relay-gmail.md` — e-mail.
- `memory/` — decisões, status e histórico do projeto.
