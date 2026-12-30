# Plano SaaS Multi-tenant — Facil (26/12/2026)

**Estado: EM EXECUÇÃO — F1, F2, F3, F4 e F6 executadas e publicadas (0.23.0–0.28.0); F7 (corte/wipe em produção) executada em 30/12/2026 (D-87); F5 restante e F8 pendentes.**
Fila pós-F7 auditada em `TODO.md` (F5 restante → eliminar empresa → Painel Plataforma desktop separado, D-88 → F8 billing → anti-bot/domínio por último); decisões D-82 a D-88 em `DECISOES.md`; evidências em `STATUS.md`. A seção 1 abaixo é o diagnóstico histórico de 26/12/2026 (anterior à F1).

## 1. Diagnóstico atual (verificado no código em 26/12/2026)

- **Single-tenant total:** não existe `tenant`/`company_id` em `src/` (grep = 0). Todas as
  tabelas de `migrations/0001_schema.sql` (34 tabelas) e das migrations seguintes não têm escopo
  por empresa. `users`, `sessions`, `roles`, `settings` são globais.
- **Identidade global única:** `settings` com chaves `company.name/timezone` + `company.*`
  (migration 0031: legal_name, trade_name, cnpj, address, phone, email) — usadas nos PDFs.
- **Branding fixo no código:** pasta `branding/` (logo.png, logo-escuro.png, logo.svg, marca.png,
  capa.jpg, login-fundo.jpg, splash.png) compilada no build web; o app mobile usa nome/tema fixos
  do `app.json` e `AppMeta` (companyName/timezone/theme) vindo do `/api/auth/me`.
- **Anexos:** binários no R2 `facil-attachments` sem prefixo por empresa; metadados no D1.
- **Módulos LGPD já existem** (migrations 0024–0030: bases legais, operações, consentimento,
  encarregado, direitos do titular, medidas de segurança, incidentes) mas com escopo global.
- **Mobile:** cache SQLite local e fila offline sem escopo por empresa/usuário além da sessão.

## 2. Backup geral pré-SaaS — FEITO em 26/12/2026

Pasta: `D:\backups\facil-saas-20261226\` (manifesto com SHA-256 em `MANIFEST.txt`).
Conteúdo **CONFIDENCIAL** (contém keystore definitiva e `credentials.json` do mobile — não compartilhar):

| Item | Tamanho | SHA-256 |
|---|---|---|
| `d1-remoto.sql` (export D1 produção `facil-db`) | 57.617.197 | `D78BCDC0...F5683` |
| `d1-local.sql` (export D1 local) | 454.450 | `6DE2A98B...57B4D` |
| `web-git.bundle` (HEAD `a3818f8`) | 40.321.813 | `AEDD02A5...E24A` |
| `mobile-git.bundle` (HEAD `cab2506`) | 772.055 | `8EA1FF79...177` |
| `web-tree/` (518 arquivos, sem node_modules/dist/.wrangler/.git) | — | — |
| `mobile-tree/` (93 arquivos, sem node_modules/android/dist/.expo/.git; **com `.secrets/`**) | — | — |
| `dist-apks/` (APKs 0.3.0 e 0.4.11–0.4.14) | — | hashes no manifesto |

Pendente antes de qualquer wipe: **teste de restore** do `d1-remoto.sql` num D1 local temporário.

## 3. Arquitetura alvo SaaS

### 3.1 Modelo de dados
- Nova tabela `companies` (tenant): id, slug único, razão social, nome fantasia, cnpj,
  status (`trial|active|suspended`), plano, criado em.
- `company_id` em **todas** as tabelas operacionais e em `settings` (chave composta
  `(company_id, key)`), `users`, `roles`/`role_permissions` (seed por empresa na provisão).
- Evolução **aditiva primeiro**: coluna nullable → backfill (dados atuais viram a empresa
  padrão) → NOT NULL + índices compostos `(company_id, ...)` por tabela quente.

### 3.2 Isolamento (a parte crítica)
- **Tenant sempre derivado no servidor a partir da sessão** (`users.company_id`) — nunca de
  header/body/query do cliente (padrão SGA-D01 do Subconsciente).
- Middleware de escopo obrigatório em toda rota (deny-by-default): toda query leva
  `WHERE company_id = :sessao`; resource de outra empresa responde **404 consistente**
  (não vaza existência — regra anti-IDOR/BOLA das regras globais).
- Anexos: objetos R2 com prefixo `t/{company_id}/...`; download/action checa a empresa do
  attachment antes de servir (padrão SGA-P02 adaptado ao R2).
- Super-admin da **plataforma** (nós) separado do admin de cada empresa: por padrão **sem**
  acesso a dados de cliente; break-glass auditado se um dia existir (decisão humana abaixo).
- **Testes cross-tenant obrigatórios por módulo** (usuário da empresa A tentando ler/escrever/
  anexar/exportar/auditar dados da B) **antes** de vender a primeira licença.

### 3.3 Provisão de nova empresa (onboarding)
**Revisado em 30/12/2026 (release 0.31.0, decisão do titular):** a empresa nasce **mínima** e
o administrador configura o resto pelo assistente de primeira configuração
(`/configuracao-inicial`, exibido uma vez por empresa via `setup.completed_at`).
Transacional (`db.batch`): `companies` + settings apenas com a identidade `company.*` + UM
perfil `admin` ("Administrador do sistema") com TODAS as permissões do catálogo (71) + usuário
admin inicial com `must_change_password`. NÃO semeia os demais perfis, unidade/almoxarifado,
categorias, UOMs, formas de pagamento nem bases legais — estrutura/perfis são opcionais no
assistente (unidade inicial e perfis sugeridos desmarcados) ou criados depois em
Estrutura/Usuários. Idempotente e auditada (chaves `company`, `created`,
`temporaryPassword`, `admin`, `ids` preservadas para o Painel Plataforma).

### 3.4 Identidade visual por cliente (Configurações > Geral)
**Duas camadas (decisão do titular, 28/12/2026):** (1) **Identidade do produto Facil** — fixa e
padrão para todos os clientes: logotipo do Facil, favicon, nome do app e assets estáticos de
`/branding/*` (`BRANDING_DEFAULTS`); ela **nunca é removida**. (2) **Personalização por empresa**
— somente nos slots de exibição: logo do menu da empresa (claro/escuro), papel de parede do
login, capa do cabeçalho do dashboard, nome de exibição, cor primária e tema. Todo o restante
das configurações permanece como identidade visual do Facil. Ajuste fino: `favicon` sai do upload
por empresa (fica o do produto) — executar dentro da F6, sem redesenho.
Nova seção **“Identidade Visual”** dentro de Configurações › Geral (sem redesenho):
- Campos personalizáveis por empresa: nome de exibição, logo claro, logo escuro, papel de parede
  do login, capa das homes, cor primária. (Favicon/ícone = identidade do produto, não editável.)
- Upload com validação (tipo/tamanho reais, sem SVG com script), arquivo no R2 com prefixo do
  tenant, servido com cache imutável versionado; preview antes de publicar.
- Web: aplicar via variáveis CSS/tema já existentes (5 temas) + troca da marca nos slots atuais
  (`brand.tsx`/login). Sem logo cadastrada, vale o padrão Facil/CorpServices.
- **Login personalizado:** a página de login resolve a marca por **slug público da empresa**
  (subdomínio próprio quando houver domínio; até lá `?empresa=<slug>` ou seletor por e-mail).
  O slug serve **só para exibição pré-login** — a autorização continua vindo da sessão.

### 3.5 Mobile (impacto direto)
- `AppMeta` estendido no `/me`/login: slug, nome de exibição, logos (URL), cor primária → o app
  aplica nome/cor/logo em header, perfil e tela de login.
- Cache SQLite e fila offline **escopados por empresa+usuário**: trocar de empresa no mesmo
  aparelho nunca mistura dados/fila (chaves com `company_id` ou limpeza total na troca).
- Limitação declarada: o **ícone do APK é único** para todos os clientes (ícone por empresa só
  com build/loja dedicada — fora de escopo).

### 3.6 Decisões de desenho pendentes (titular)
1. E-mail único global por pessoa (fase 1, recomendado) **ou** mesmo e-mail em empresas distintas?
2. Super-admin da plataforma pode acessar dados de cliente? (recomendado: não; break-glass auditado)
3. Domínio/subdomínio por empresa já no lançamento ou slug no login primeiro?
4. Ícone único do APK aceito para todos os clientes?

## 4. LGPD (Lei nº 13.709/2018)

Fonte de pesquisa: cópia local JURBR (Lei nº 13.709 de 14/08/2018, URN
`urn:lex:br:federal:lei:2018-08-14;13709`, snapshot capturado em 2026-10-21).
**Vigência/redação atual não certificada nesta cópia** — validar em fonte oficial e com
advogado antes do lançamento comercial. Isto é planejamento, não parecer jurídico.

- **Papéis:** empresa cliente = **controlador** (art. 5º, VI); Facil = **operador** (art. 5º, VII).
  Exigir contrato/DPA com instruções documentadas do controlador, confidencialidade e
  sub-operadores listados (Cloudflare D1/R2/Workers).
- **Princípios (art. 6º):** finalidade, necessidade (minimização), segurança, prevenção e
  responsabilização/prestação de contas — o isolamento por tenant é a medida central. Os módulos
  LGPD existentes (arts. 7º bases legais, 8º consentimento, 18/19 direitos, 37 registro,
  41 encarregado, 46 segurança, 48 incidentes) passam a ser **escopados por tenant**.
- **Direitos do titular (art. 18):** acesso/correção/eliminação/portabilidade só dentro da
  própria empresa; exportação completa por tenant ao desligamento.
- **Segurança e incidentes (arts. 46/48):** plano de resposta; comunicação à ANPD/titulares é do
  controlador, com suporte do operador; auditoria com `company_id` e retenção definida.
- **Transferência internacional (art. 33):** D1/R2 rodam na Cloudflare (região atual ENAM) —
  avaliar garantias/cláusulas contratuais antes de comercializar (decisão jurídica pendente).
- **RIPD** (relatório de impacto) antes do lançamento a terceiros.

## 5. Limpeza do banco para começar do zero (ordem segura)

1. **L0 Backup — FEITO** (seção 2). Falta: teste de restore em D1 local temporário.
2. **L1 Confirmar escopo do wipe** com o titular: somente local/dev, ou produção remota
   (`facil-db`) também — e em que momento (recomendado: depois da Fase F2 com testes
   cross-tenant verdes, para não perder a base de teste do isolamento).
3. **L2 Wipe:** export final datado → encerrar sessões → recriar do zero
   (migrations 0001–0034 + seed mínimo: roles/permissions/settings) **ou** `DELETE` ordenado
   mantendo schema aplicado + reset de `counters`. Decidir na execução; nunca `DROP` sem export.
4. **L3 Recriação:** admin da plataforma + primeira empresa (CorpServices) + smoke de login.
5. **Regra:** nenhum wipe em produção antes de L0-restore testado + backup final + OK explícito.

## 6. Plano de execução por fases (cada fase publica: check + build + deploy + tag)

- **F1 Schema:** `companies` + `company_id` nullable → backfill empresa padrão → índices.
- **F2 Isolamento servidor:** middleware de escopo em todas as rotas + suíte cross-tenant por módulo.
- **F3 Auth/provisão:** usuários/sessões por tenant, criar empresa (seed transacional), super-admin separado. _(EXECUTADA na 0.25.0: migration 0037, provisão em `/api/platform`, super-admin D-84.)_
- **F4 Branding (próxima):** Configurações › Geral › Identidade Visual (upload R2 prefixado) + login/web por slug.
- **F5 Mobile:** AppMeta com branding, escopo de cache/fila por tenant, login multi-empresa se aplicável.
- **F6 LGPD tenant-aware:** escopar módulos 0024–0030, DPA/modelos, RIPD, retenção/export por tenant.
- **F7 Limpeza definitiva + corte:** wipe conforme L2/L3, smoke com 2 empresas de teste isoladas, deploy final.
- **F8 Pós-lançamento:** planos/limites/billing, domínio por empresa, telas de cobrança.

## 7. Critérios de aceite globais

- Suíte cross-tenant verde (zero vazamento A→B em leitura, escrita, anexo, exportação e auditoria).
- `npm run check` (typecheck+lint+check:api+testes) e `npm run build` verdes por fase; release
  assinada, deploy e tag conforme a regra de publicação do projeto; mobile idêntico via EAS.
- Restore do backup testado antes de qualquer limpeza; rollback = bundle/export desta data.

## 8. Retenção, eliminação segura e proteção contra perda (decisão do titular, 26/12/2026)

Preocupação registrada: cancelar uma assinatura **não** apaga os dados na hora — há prazo legal/
contratual de guarda; depois dele, os dados devem ser eliminados. E nenhuma eliminação (nem por
desligamento, nem por espaço) pode perder dado de cliente ainda em período de guarda.

### 8.1 Matriz de retenção (definir com advogado/contador antes do lançamento comercial)
- Por tipo de dado/tabela: fiscais/contábeis, trabalhistas, operacionais, auditoria, anexos e
  backups têm prazos distintos (ex.: obrigação fiscal costuma ser de anos — **validar com
  profissional habilitado; isto não é parecer jurídico**).
- Base LGPD (cópia local Lei 13.709/2018, snapshot JURBR 2026-10-21): término do tratamento e
  eliminação após a finalidade (art. 15), ressalvadas as hipóteses de conservação do art. 16.
- Backups também têm prazo: rotação com expiração datada (ex.: 90 dias, a definir) — dado de
  empresa purgada sai dos backups por **expiração da rotação**, nunca por edição retroativa.

### 8.2 Ciclo de vida da empresa (desligamento sem perda acidental)
`active → suspended` (login bloqueado, dados intactos) `→ janela de exportação` (cliente baixa
tudo: banco + anexos) `→ eliminação` (prévia com contagens por tabela + confirmação digitando
o slug + auditoria do ato; `DELETE` sempre filtrado por `company_id`) `→ backups expiram pela
rotação`. Nada é apagado “para liberar espaço” sem esse rito.

### 8.3 Defesa contra vazamento entre empresas (F2, obrigatório)
- `company_id` **NOT NULL** + FK após backfill; índices compostos por empresa.
- Tenant derivado **só da sessão**; middleware de escopo em toda rota; IDs de outra empresa → 404.
- Jobs/filas tenant-aware: `integration_outbox`, `email_outbox`, cron, chat Durable Objects e
  qualquer fila processam linhas com `company_id` e nunca misturam empresas.
- Anexos R2 com prefixo `t/{company_id}/`; download confere a empresa do attachment.
- Testes automatizados com **2 empresas** em cada módulo (leitura, escrita, anexo, relatório,
  auditoria, busca por ID) como gate de release; auditoria de código procurando query sem escopo.
- Acesso da plataforma a dados de cliente: nenhum por padrão (break-glass auditado, se existir).

### 8.4 Proteção contra perda
- Backup antes de toda migration (protocolo já usado nas migrations 0019–0034) e exportação
  completa da empresa antes de qualquer eliminação; restore testado (feito em 26/12/2026).
- Exclusão de empresa é a única operação destrutiva em massa do sistema — tratada como evento
  crítico: dupla confirmação, contagem conferida contra a exportação, registro imutável em auditoria.
