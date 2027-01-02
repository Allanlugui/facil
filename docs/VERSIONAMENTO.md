# Versionamento e releases

## Regra

O Facil usa **SemVer** adaptado ao estágio pré-1.0:

- **patch** (`0.1.1` → `0.1.2`): correções, segurança, ajustes de interface,
  documentação do produto e qualquer alteração em arquivo assinado;
- **minor** (`0.1.x` → `0.2.0`): funcionalidade nova ou mudança de
  comportamento relevante;
- **major** (`1.0.0`): primeira versão estável, com compatibilidade e
  operação consideradas maduras.

Enquanto o produto estiver em `0.x`, mudanças incompatíveis também podem subir
o **minor**. O número nunca é reutilizado.

## O que exige bump

Exige incremento de versão:

- código do Worker, cliente, migrations, seeds, scripts, testes;
- `docs/`, `CHANGELOG.md`, arquivos de marca e configuração publicada;
- qualquer arquivo incluído no manifesto assinado.

Não exige bump:

- `memory/` (notas operacionais) e `ux-shots/` (evidências), que ficam fora do
  manifesto assinado;
- alterações apenas locais que não serão publicadas.

Na dúvida, suba o patch. Uma release publicada nunca é reescrita.

## Fluxo oficial

1. Implementar e validar a mudança.
2. Atualizar `CHANGELOG.md` com a versão, a data e o resumo.
3. Rodar `npm version patch --no-git-tag-version` (ou `minor`/`major`).
4. Rodar `npm run deploy` — assina, executa `npm run check`, compila e publica.
5. Verificar `/api/health`, `/build-info.json` e os cabeçalhos `X-Facil-*`.
6. Rodar `npm run verify`.
7. Commit, tag `vX.Y.Z` e push.

## Onde a versão aparece

- `package.json` e `package-lock.json`;
- `CHANGELOG.md`;
- `SIGNATURE.json` (manifesto assinado);
- `/build-info.json` e `/api/health`;
- cabeçalhos `X-Facil-Release`, `X-Facil-Signed-At`, `X-Facil-Tree-Sha256` e
  `X-Facil-Author`.

## Assinatura

Cada release é assinada com Ed25519 por **Allan Luiz Silveira Lima**. A chave
privada fica fora do repositório. O manifesto SHA-256 cobre todos os arquivos
do produto, exceto `memory/` e `ux-shots/`.

Detalhes em `docs/ASSINATURA.md`.

## Primeira etapa

A primeira etapa foi encerrada na versão **0.1.2**, em 20/10/2026, após a
auditoria completa de bugs, falhas e vulnerabilidades.

A segunda etapa foi entregue na versão **0.2.0**, em 20/10/2026: fluxo
corporativo de compras, adjudicação por item, pedidos por fornecedor, outbox de
integração e preparação de NetSuite/ServiceNow. Por ser uma funcionalidade nova
com mudança relevante de comportamento, a versão subiu o **minor**.

A terceira etapa foi entregue na versão **0.3.0**, em 20/10/2026: solicitação de
itens que ainda não existem no catálogo, com descrição livre e cadastro rápido no
recebimento. Também é uma funcionalidade nova, portanto subiu o **minor**.

A quarta etapa foi entregue na versão **0.4.0**, em 21/10/2026: compras v3 por
setor (gestor → Compras autoriza → comprador cota → aprovação → pedido → estoque
lança nota fiscal), setores/gestores, formas de pagamento e chat de suporte em
tempo real (Durable Object + WebSocket com fallback de polling). Funcionalidades
novas com mudança relevante de comportamento: subiu o **minor**.

A quinta etapa foi entregue na versão **0.5.0**, em 21/10/2026: usabilidade de
Compras com formulário do solicitante simplificado, entrada de itens em lote com
vínculo ao catálogo, detalhe sem rolagem horizontal e criação v3 com forma de
pagamento/modo definidos por Compras na autorização. Funcionalidade nova e
mudança relevante de comportamento: subiu o **minor**.

A sexta etapa foi entregue na versão **0.6.0**, em 21/10/2026: fluxo de compras
v3 completo, com triagem do comprador, aprovação/refinamento do gestor de
Compras, pedido de alinhamento ao solicitante, execução pelo comprador e
recebimento com normalização de itens fora do catálogo para produtos existentes
ou cadastrados na hora. A ordem do fluxo v3 mudou (triagem antes da aprovação) e
há nova migration; por ser funcionalidade nova com mudança relevante de
comportamento, subiu o **minor**.

A sétima etapa foi entregue na versão **0.7.0**, em 22/10/2026: Controle do
sistema com exclusão segura (física sem histórico, arquivamento com histórico e
marca `(excluído)`), prévia de impacto, bloqueios, notificação aos
administradores e múltiplos administradores com proteção do último; devolução da
solicitação de compra ao solicitante para ajuste e reenvio direto à fila do
gestor. Funcionalidades novas com migration 0022 e mudança de comportamento:
subiu o **minor**.

A oitava entrega foi publicada na versão **0.7.1**, em 23/10/2026:
infraestrutura de anexos habilitada em produção (bucket R2 `facil-attachments`
com binding `ATTACHMENTS`, encerrando o 503 dos anexos do suporte) e fundação do
módulo Patrimônio (migration 0023 com tabelas, categorias padrão e permissões,
sem rotas/interface ainda). Habilitação de infraestrutura e schema aditivo sem
mudança de comportamento: subiu o **patch**.

A nona entrega foi publicada na versão **0.7.2**, em 23/10/2026: workflow de CI
no GitHub Actions rodando `npm run check` e `npm run build` em cada push/PR na
`main`. Configuração publicada sem mudança de comportamento do produto: subiu
o **patch**.

A décima entrega foi publicada na versão **0.7.3**, em 23/10/2026: anexos
também em ordens de serviço (card de anexos na tela da OS), reutilizando o
módulo genérico de anexos. Funcionalidade nova para o usuário final (tela da OS
ganha upload/download/remoção de anexos) sem mudança de banco: subiu o **patch**.

A décima primeira entrega foi publicada na versão **0.7.4**, em 23/10/2026:
consumidor do `integration_outbox` com trigger cron a cada 5 minutos e endpoint
de disparo manual. Integração depende de `TICKET_INTAKE_KEY`/`SERVICENOW_INSTANCE_URL`
a serem configuradas pelo titular nas secrets do Worker; sem elas, o consumidor
pula silenciosamente: subiu o **patch**.

A décima segunda entrega foi publicada na versão **0.7.5**, em 23/10/2026:
captcha como camada final (D-15) no login e na abertura de chamados públicos,
desligado por padrão e ativado pelo titular via Configurações (`captcha.enabled`,
`captcha.site_key`, `captcha.secret_key`): subiu o **patch**.

A décima terceira entrega foi publicada na versão **0.8.0**, em 24/10/2026:
módulo **Patrimônio** completo sobre a fundação da 0.7.1 — API `/api/assets`,
telas `/patrimonio` e `/patrimonio/:id`, movimentações auditadas (transferência,
atribuição, situação, condição, manutenção e inventário), histórico, anexos,
categorias e aba **Categorias de patrimônio** na Central de Controle. Ativos não
são excluídos: baixa/descarte são terminais e preservam o histórico. Sem migration
nova (a `0023_assets.sql` já estava aplicada). Funcionalidade nova para o usuário
final: subiu o **minor**.

A décima quarta entrega foi publicada na versão **0.11.0**, em 28/11/2026:
**Volta consistente em todo o sistema + sidebar desktop colapsável com motion**.
- `PageHeader` ganha `backTo`/`backLabel`; componente `BackButton` reutilizável (`<Link>` ou `history.back()` com fallback). Cobertura 100%: todas as rotas de detalhe (`:id`), subseções `/configuracoes/<secao>`, páginas administrativas (`/controle`, `/catalogo`, `/estrutura`, `/usuarios`, `/relatorios`, `/auditoria`), `/perfil`, `/ajuda/:id`, `/patrimonio/:id`, módulos LGPD (`/legal`, `/consent`, `/dpo`, `/dsr`, `/seguranca`, `/incidentes`). Páginas-nível-topo do sidebar (`/`, `/estoque`, `/consumo`, `/inventario`, `/chamados`, `/ordens`, `/compras`, `/patrimonio`, `/ajuda`) não recebem Voltar (navegação via sidebar).
- Sidebar desktop (lg+): botão seta (`ChevronIcon`, `aria-expanded`, `aria-label`) colapsa 256 px → 72 px (ícones + tooltip), motion 180–220 ms `ease-out-soft`, itens em cascata (stagger ~30 ms, translate 6 px + fade), estado em `localStorage.facil.sidebarCollapsed` (default expandido). Mobile drawer inalterado.
- Motion reutilizado: tokens `--motion-fast/base/slow`, `--ease-out-soft`, classes CSS `facil-sidebar*`, sem nova biblioteca. Respeita `prefers-reduced-motion` (sem delay/stagger).
- Acessibilidade: foco visível, alvo ≥44 px, navegação por teclado colapsado.
- Nenhuma rota logada prende o usuário. Funcionalidade nova + mudança de comportamento: subiu o **minor**.

A décima quarta entrega corrigida foi publicada na versão **0.11.1**, em 28/11/2026:
**Sidebar colapsável: fechar espelha abrir + Brand/footer colapsados (patch)**.
- Fechamento da sidebar (desktop): espelha a abertura aprovada — **Fase 1**: labels somem em cascata reversa (último some primeiro) com fade + slide leve (250ms, gap 60ms), ícones **permanecem visíveis** o tempo todo; **Fase 2**: barra recolhe para 88px (350ms) só DEPOIS dos labels. Nav continua clicável no modo só-ícones (title nativo para tooltip). Sem `opacity: 0` brusco no nav inteiro, sem `display: none` seco nos labels.
- Brand colapsada: logo centralizado (h-9 w-9, `object-contain`, `flex-shrink-0`) sem deformação; textos (nome + subtítulo) somem com fade rápido; padding ajustado.
- Cabeçalho da seção ("Operação"/"Meu dia"): esconde com fade no colapsado.
- Footer colapsado: esconde company/timezone; mantém versão curta centralizada.
- Velocidade: fechar total ~1.4s (labels ~1s + barra 350ms), sutil e rápido — não demorado.
- Abertura inalterada: barra 350ms + labels cascata 250ms/80ms gap (~1.8s total). Correção de interface: subiu o **patch**.

A décima quinta entrega foi publicada na versão **0.11.2**, em 28/11/2026:
**Ajuste fino da Brand colapsada: só logo, tamanho de ícone (patch)**.
- **Brand no modo colapsado**: mantém **apenas o logotipo**, sem nome do sistema ("Facil") nem subtítulo ("Gestão de Facilities"). Logo reduzida ao tamanho dos ícones do menu (24px / `size-6`), centralizada na barra de 88px com padding simétrico. Sem espremer, deformar ou cortar (`object-contain`, `flex-shrink-0`, aspect-ratio preservado).
- **Modo expandido**: inalterado (logo 36px + "Facil" + "Gestão de Facilities").
- **Transição**: logo anima suavemente entre 36px ↔ 24px junto com a barra (350ms, mesma curva), sem alterar tempos/delays do fechar/abrir já aprovados.
- **Acessibilidade**: `alt`/`title` da logo mantidos; `prefers-reduced-motion` respeitado; mobile inalterado. Ajuste visual cirúrgico: subiu o **patch**.

A décima sexta entrega foi publicada na versão **0.11.3**, em 28/11/2026:
**Logo da sidebar sem distorção (patch)**.
- **Causa**: `.brand-logo img` forçava `36×36` quadrado numa logo horizontal `1200×580` — esmagava a marca no modo expandido.
- **Expandido**: altura fixa `32px`, largura automática, `max-width 180px`, `object-contain` à esquerda — logo por inteiro, sem esmagar.
- **Colapsado**: container `32px` com `overflow hidden` exibe só o símbolo (círculo "Corp"), `28px` de altura, sem esticar.
- **Sem mudança de API/banco.** Correção visual: subiu o **patch**.

A décima sétima entrega foi publicada na versão **0.11.4**, em 28/11/2026:
**Nova coreografia da sidebar (patch)**.
- **Fechar**: tudo some junto (150ms) → barra recolhe (350ms) → ícones reaparecem em cascata de cima para baixo na barra já fechada (200ms cada, 60ms por posição), já clicáveis.
- **Abrir**: barra expande (350ms), depois palavras entram em cascata (250ms cada, 80ms por posição) — inalterado.
- **Ordem**: Configurações continua a numeração do menu principal (`--nav-order`) — entra por último nos dois sentidos.
- **Sem mudança de API/banco.** Ajuste de interface: subiu o **patch**.

A décima oitava entrega foi publicada na versão **0.11.5**, em 28/11/2026:
**Símbolo puro no modo colapsado (patch)**.
- Container da brand colapsada `32px` → `28px`: recorte mostra só o círculo "Corp", sem fiapo do "Services".
- **Sem mudança de API/banco.** Ajuste visual: subiu o **patch**.

A décima nona entrega foi publicada na versão **0.12.0**, em 28/11/2026:
**Ícones novos + tooltip no modo recolhido (minor)**.
- Jogo de ícones do menu refeito no mesmo traço (`1.6`): medidor, recibo, prancheta-check, templo, ticket/chave/carrinho/pacote refinados, boia e ajustes.
- Tooltip no recolhido: hover no ícone exibe o nome; `aria-label` para acessibilidade.
- **Sem mudança de API/banco.** Funcionalidade nova: subiu o **minor**.

A vigésima entrega foi publicada na versão **0.12.1**, em 30/11/2026:
**PWA instalável Fase 1 — manifest (patch)**.
- Manifest standalone + metas mobile; ícones 180/256 existentes.
- Sem service worker: ícone 512 e offline ficam para a Fase 2.
- **Sem mudança de API/banco.** Complemento mobile: subiu o **patch**.

A vigésima primeira entrega foi publicada na versão **0.12.2**, em 30/11/2026:
**Remove aba "Administração" duplicada (patch)**.
- A aba repetia a "Visão geral" (mesmo componente); removida, URL antiga redireciona.
- **Sem mudança de API/banco.** Correção de interface: subiu o **patch**.

A vigésima segunda entrega foi publicada na versão **0.13.0**, em 30/11/2026:
**Kit corporate — ícones + tokens + skeleton (minor)**.
- 13 ícones do ui-kit (base Lucide), 16 customs do Facil preservados, API `className` em todos.
- Tema Corporativo com tokens corporate-finance (teal/navy, cantos mínimos, traço 2).
- Skeleton nos painéis e na guarda (fim do spinner genérico nesses pontos).
- **Sem mudança de API/banco.** Nova identidade: subiu o **minor**.

A vigésima terceira entrega foi publicada na versão **0.13.1**, em 30/11/2026:
**Shell fora do cache (patch)**.
- `index.html`, manifest e `theme-boot.js` com `no-store` (P-29).
- **Sem mudança de API/banco.** Correção de cache: subiu o **patch**.

A vigésima quarta entrega foi publicada na versão **0.13.2**, em 30/11/2026:
**Configurações sem duplicação + `/` fora do cache (patch)**.
- Abas removidas, "Voltar ao painel" removido, regra `/` com `no-store`.
- **Sem mudança de API/banco.** Limpeza de interface: subiu o **patch**.

A vigésima sétima entrega foi publicada na versão **0.15.0**, em 30/11/2026:
**PWA Fase 2 — instalável + offline (minor)**.
- Ícones 192/512/maskable, `sw.js` com escopo mínimo, manifest completo.
- **Sem mudança de API/banco.** Capacidade nova: subiu o **minor**.

A vigésima oitava entrega foi publicada na versão **0.15.1**, em 30/11/2026:
**Offline de verdade (patch)**.
- Precache total no build + tela de erro amigável nas rotas.
- **Sem mudança de API/banco.** Correção offline: subiu o **patch**.

A vigésima nona entrega foi publicada na versão **0.15.2**, em 01/12/2026:
**Progresso no upload (patch)**.
- XHR com percentual + barra nos 5 pontos de envio.
- **Sem mudança de API/banco.** Melhoria de feedback: subiu o **patch**.

A trigésima entrega foi publicada na versão **0.15.3**, em 01/12/2026:
**Skeleton em tudo (patch)**.
- `LoadingBlock` com shimmer; spinner só em botões.
- **Sem mudança de API/banco.** Padronização visual: subiu o **patch**.

A trigésima primeira entrega foi publicada na versão **0.15.4**, em 01/12/2026:
**Logo do menu com motion (patch)**.
- Símbolo próprio (claro/escuro) para o menu recolhido; marca completa no aberto.
- Troca sincronizada com a coreografia da barra; drawer mobile intacto.
- **Sem mudança de API/banco.** Ajuste de interface: subiu o **patch**.

A trigésima terceira entrega foi publicada na versão **0.15.6**, em 03/12/2026:
**Câmera da execução (patch)**.
- `Permissions-Policy: camera=(self)` libera a captura na própria origem; microfone e localização seguem bloqueados.
- Diálogo pede a câmera ao abrir, captura em JPEG e anexa à etapa; mensagens claras para permissão negada ou HTTP.
- **Sem mudança de API/banco.** Correção de comportamento: subiu o **patch**.

A trigésima segunda entrega foi publicada na versão **0.15.5**, em 01/12/2026:
**Marca em toda a largura do cabeçalho (patch)**.
- Logo completa de 104×32 para 196×67; cabeçalho fixo em 88px; gaveta mobile com a mesma marca.
- **Sem mudança de API/banco.** Ajuste de interface: subiu o **patch**.

A trigésima quarta entrega foi publicada na versão **0.16.0**, em 19/12/2026:
**Chamado acompanha a OS — e se encerra sozinho (minor)**.
- Cartão de execução no detalhe do chamado: OS principal e filhas (situação, responsável, checklist, linha do tempo mesclada), preso à visibilidade do ticket — solicitante sem `workorders.view` acompanha sem abrir a API de ordens.
- OS principal + filhas terminais ⇒ ticket `resolved` (ou `cancelled`) automático, com auditoria e aviso; filha aberta mantém `converted`.
- Filtro "somente abertos" e painel incluem `converted` como aberto.
- **Sem migration.** Funcionalidade nova: subiu o **minor**.

A trigésima quinta entrega foi publicada na versão **0.16.1**, em 19/12/2026:
**Cabeçalhos limpos nas telas de detalhe (patch)**.
- Chamado: Gerar OS + Resolver no cabeçalho, Cancelar no menu ⋮; responsável na ficha; "+ Adicionar" na seção Material.
- OS: ação contextual por situação (Iniciar/Concluir/Pausar/Retomar), Editar/Mudar situação/Cancelar no ⋮; responsável na ficha; "+ Adicionar" no Material; "Chamado de origem" clicável na ficha e na lista.
- Componente `OverflowMenu` reutilizável em `lib/ui.tsx`. **Sem mudança de API/banco/permissões.** Reorganização de interface: subiu o **patch**.

A trigésima sexta entrega foi publicada na versão **0.17.0**, em 19/12/2026:
**Impressão profissional em PDF — Etapa A (minor)**.
- `POST /api/documents/tickets/:id` e `/api/documents/workorders/:id` geram PDF estruturado (pdf-lib), salvam como anexo e auditam `document.generate`; "Imprimir / PDF" no menu ⋮ das duas telas, com prévia, download e impressão.
- Identidade institucional em Configurações › Geral (`company.legal_name/trade_name/cnpj/address/phone/email`, migration `0031` com backup prévio do D1); campo vazio é omitido.
- Comentário interno só entra no PDF para `tickets.view_all`; geração respeita a visibilidade do registro. **Sem tabelas novas.** Funcionalidade nova: subiu o **minor**. Próximas: B duplicação, C/D Central de Documentos (D-79).

A trigésima sétima entrega foi publicada na versão **0.17.1**, em 19/12/2026:
**Refinamento dos PDFs — documento operacional (patch)**.
- Visual e mecanismo da 0.17.0 intactos; corpo reorganizado: fora histórico/eventos e seções vazias, materiais em tabela só quando existem, checklist pela situação atual, relações discretas, seção Responsáveis e aceite com assinatura manual.
- PDF gerado não se lista como anexo de si mesmo. **Sem API/banco novos.** Refinamento de conteúdo: subiu o **patch**.

A trigésima oitava entrega foi publicada na versão **0.18.0**, em 19/12/2026:
**Duplicação inteligente — Etapa B (minor)**.
- `POST /api/tickets/:id/duplicate` e `/api/workorders/:id/duplicate`: registro novo independente (código novo, estado inicial), checklist renascendo desmarcado, sem histórico/consumo/evidências/vínculos; origem só na auditoria do novo registro.
- Janela de confirmação rápida × personalizada no menu ⋮ das duas telas de detalhe. **Sem migration.** Funcionalidade nova: subiu o **minor**. Próximas: C/D Central de Documentos (D-79).

A trigésima nona entrega foi publicada na versão **0.19.0**, em 19/12/2026:
**Central de Documentos — consulta (Etapa C, minor)**.
- Catálogo somente-leitura sobre `attachments` (servidor filtra por permissão do módulo de origem + visibilidade do registro + escopo de local); permissões `documents.view`/`documents.download` (migration `0032`, backup prévio do D1) só para administração/gerência por padrão; download auditado.
- Página `/documentos` com totais, busca, filtros (módulo/tipo/responsável/período), prévia e download. **Sem cópia física de arquivos.** Administração (renomear/arquivar/excluir/restaurar/ZIP) fica para a Etapa D. Funcionalidade nova: subiu o **minor**.

A quadragésima entrega foi publicada na versão **0.20.0**, em 19/12/2026:
**Central de Documentos — administração (Etapa D, minor)**.
- Renomear (nome de exibição), arquivar/desarquivar, excluir lógico com confirmação + restaurar (lixeira), ZIP em lote auditado; permissão `documents.manage` (migration `0033`, backup prévio do D1).
- Excluído some de todos os downloads/listas; arquivado continua no registro de origem. **Sem exclusão física nesta etapa.** Funcionalidade nova: subiu o **minor**.

A quadragésima primeira entrega foi publicada na versão **0.20.1**, em 20/12/2026:
**Estoque como módulo único na navegação (patch)**.
- Item único "Estoque" no menu lateral (any-of das três permissões, destacado nas três rotas) + barra de 4 abas internas filtrada por permissão (`StockSubNav`), com pouso redirecionado para quem não tem `stock.view`.
- Rotas, telas, backend e banco intocados. Reorganização de navegação: subiu o **patch**.

A quadragésima segunda entrega foi publicada na versão **0.20.2**, em 20/12/2026:
**Central de Documentos só em Configurações (patch)**.
- Item removido do menu lateral (e da gaveta mobile, que usa a mesma lista); acesso pelo cartão em Configurações › visão geral, URL `/documentos` inalterada.
- **Sem API/banco novos.** Ajuste de navegação a pedido do titular: subiu o **patch**.

A quadragésima terceira entrega foi publicada na versão **0.20.3**, em 20/12/2026:
**Botão Voltar reposicionado (patch)**.
- `PageHeader` passa a renderizar o Voltar em linha própria acima do título (alinhado à borda do título), em todas as telas de detalhe de uma vez; destinos e rótulos inalterados.
- **Sem API/banco novos.** Ajuste visual a pedido do titular: subiu o **patch**.

A quadragésima quarta entrega foi publicada na versão **0.21.0**, em 21/12/2026:
**Suporte ao app Android (token mobile + APK por link) (minor)**.
- Login com `{mobile:true}` devolve a sessão como Bearer (mesma sessão do cookie; web intacta) + rota pública `/downloads/facil-tecnico.apk` servindo o APK do bucket R2 para teste interno por link.
- O app em si é projeto separado (`FacilTecnico`, Expo) — esta release é só o suporte de backend aditivo. **Sem migration.** Funcionalidade nova: subiu o **minor**.

A quadragésima quinta entrega foi publicada na versão **0.22.0**, em 21/12/2026:
**Anexos idempotentes via request_key (minor)**.
- Migration `0034` (coluna nullable + único parcial) e replay no POST de anexos — upload retomado em rede fraca não duplica evidência. Mudança aditiva; web inalterada.
- Habilita a fila offline do Facil Técnico (Fase 1 do plano v2.1) sem duplicar fotos/materiais. Funcionalidade nova: subiu o **minor**.

A quadragésima sexta entrega foi publicada na versão **0.23.0**, em 26/12/2026:
**Fundação SaaS multi-tenant — F1 (minor)**.
- Migration `0035` aditiva: `companies` com a empresa padrão CorpServices, `company_id` nullable + backfill nas tabelas de dados por empresa, índices por empresa e `settings` com PK composta `(company_id, key)` mantendo o comportamento legado (leitores/escritores por `key` continuam funcionando; inserts sem `company_id` caem na empresa padrão).
- Classificação: `permissions` é catálogo global da plataforma; tabelas derivadas via FK não duplicam a coluna. Sem isolamento de rotas (F2), sem limpeza de dados e sem UI/branding novos.
- Fundação estrutural para o SaaS: subiu o **minor**.

A quadragésima sétima entrega foi publicada na versão **0.24.0**, em 27/12/2026:
**Isolamento multi-tenant — Fase F2 (minor)**.
- Migration `0036` aditiva: `counters` com PK composta `(company_id, name)`, `idx_attachments_request_key` único por empresa+entidade e triggers de estoque lendo `stock.allow_negative` da empresa da linha (`settings.company_id = NEW.company_id`). Nenhum dado de negócio removido.
- Tenant derivado só da sessão no servidor (`AuthUser.companyId`): todas as rotas e helpers escopados por `company_id`; registro de outra empresa → 404; fluxos públicos resolvem a empresa pela linha/token ou caem na empresa padrão; anexos R2 novos com prefixo `t/{company_id}/...`; settings, `/api/auth/me`, dashboard, relatórios, contadores, auditoria e outboxes por empresa (`outbox-consumer` global como exceção documentada).
- Nova suíte `30-tenant-isolation.spec.ts` (8 cenários cross-tenant) + ajustes em `14` e `29`; 32 arquivos / 237 testes verdes. UNIQUEs globais existentes permanecem até a F3 (`company_id` ainda nullable; colisão de código/SKU entre empresas pode retornar 500).
- Isolamento estrutural entre empresas: subiu o **minor**.

A quadragésima oitava entrega foi publicada na versão **0.25.0**, em 28/12/2026:
**Endurecimento multi-tenant — Fase F3 (minor)**.
- Migration `0037`: `company_id` NOT NULL nas 43 tabelas de tenant, UNIQUEs compostos por empresa (globais justificados: `companies.slug`, `permissions.code`, `users.email`, `support_requests.token_hash`), `_bk_*` removidas, índices e triggers recriados por empresa; nenhum dado de negócio apagado.
- Super-admin de plataforma (D-84): `users.is_platform_admin`, `cmp_platform` e `role_platform_admin`; conta criada fora de banda por `scripts/create-platform-admin.mjs`; bloqueio auditado em rotas de tenant e `/api/platform/companies` (listar e provisionar empresa de forma transacional e idempotente).
- Auditoria de joins auxiliares correlacionados ao `company_id` do pai em ativos, documentos, chamados, OS, LGPD, relatórios, compras, consumo, inventário, estoque e biblioteca de documentos; joins sem risco justificados.
- Nova suíte `31-platform-provisioning.spec.ts` + ajustes em `02`, `18`, `29`, `30` (mesmo código de chamado/OS/SKU em duas empresas sem colisão); 33 arquivos / 243 testes verdes.
- Multi-tenant estruturalmente completo e com provisão operacional: subiu o **minor**.

A quadragésima nona entrega foi publicada na versão **0.26.0**, em 28/12/2026:
**Identidade visual por empresa — Fase F4 (minor)**.
- Migration `0038` aditiva: semeia apenas chaves vazias `brand.*` (nome de exibição, cor principal e cinco imagens) para `cmp_corpservices` e `cmp_platform`; sem valor, o visual atual (`/branding/*` estático) permanece idêntico.
- Configurações › Geral › Identidade Visual: nome, cor `#rrggbb` e upload/remoção por slot (logo claro/escuro, favicon, fundo do login, capa da home) com validação de assinatura binária e limite de tamanho no servidor, objeto em `t/{company_id}/branding/{slot}-{hash}.{ext}`, settings + auditoria na mesma operação e rota pública versionada `/branding-asset/...` com cache imutável (fora de `/api/*`).
- Login por `?empresa=<slug>` via `GET /api/branding/public?slug=`: allowlist de apresentação (nome, cor e URLs), 404 uniforme para slug inexistente/inválido e limite básico por IP; `/api/auth/me` e `/api/settings` expõem a marca resolvida com fallback aos padrões.
- Nova suíte `32-branding.spec.ts` (8 cenários: padrão, upload nos 5 slots, rejeições de tipo/tamanho/slot, isolamento cross-tenant, 404 uniforme, validação de PATCH, remoção) + ajustes de contagem em `08` e `29`; 34 arquivos / 251 testes verdes. Mobile `D:\f` não foi alterado.
- Funcionalidade nova de marca por empresa: subiu o **minor**.

A quinquagésima entrega foi publicada na versão **0.27.0**, em 28/12/2026:
**Identidade visual do produto Facil aplicada (minor)**.
- Doze processados da marca Facil substituem os arquivos em `src/client/public/branding/` com os mesmos nomes (`BRANDING_DEFAULTS` inalterado; CorpServices vira tenant-piloto com originais preservados em `branding/`).
- Splash `#boot-splash` fora de `#root` com o símbolo oficial (`facil-simbolo-loader.png`), sequência marca → "acil" engolido → pulso com glow `#00ADA2` sobre `#0B192C`, `facilBootDone()` após o primeiro commit do React, timeout de 12 s com link e `prefers-reduced-motion` estático (`boot-splash.js` externo pela CSP). App Android recebe a mesma identidade no APK 0.4.17 (repositório próprio).
- Ajuste de identidade/visual do produto: subiu o **minor**.

A quinquagésima primeira entrega foi publicada na versão **0.28.0**, em 30/12/2026:
**Ciclo de vida da empresa — Fase F6 LGPD tenant-aware (minor)**.
- Suspensão/reativação pela conta de plataforma (`PATCH /api/platform/companies/:id/status`): revoga sessões da empresa, bloqueia login (403 auditado `login_company_suspended`, após validar a senha) e sessões existentes (`resolveUser`), sem apagar dados; `cmp_platform` protegida; auditoria `company.suspend`/`company.resume`.
- Exportação completa em ZIP (`GET /api/platform/companies/:id/export`): 43 tabelas com `company_id` + 16 filhas, anexos D1/R2, objetos R2 do tenant `t/{company_id}/`, `manifest.json` com contagens e exclusões; exclui `sessions`/tabelas globais/hashes de senha e redige segredos de `settings`; auditoria `company.export`; única exceção documentada à regra da plataforma não ler dados de tenant.
- ZIP extraído para `src/worker/zip.ts` (reuso pela Central de Documentos e pela exportação). Favicon sai da personalização por empresa (sempre o do produto; chave antiga `brand.favicon` ignorada, sem migration).
- Docs `RETENCAO-LGPD.md` e `RIPD-MODELO.md` (prazos a validar com advogado/contador; snapshot JURBR 2026-10-21 sem vigência certificada). Eliminação definitiva fica na F7.
- Suíte `33-company-lifecycle.spec.ts` + ajustes em `30` e `32`; **35 arquivos / 254 testes verdes**. Sem migration. Funcionalidade nova: subiu o **minor**.

A quinquagésima segunda entrega foi publicada na versão **0.29.0**, em 30/12/2026:
**Eliminação definitiva de empresa cliente — ciclo LGPD completo (minor)**.
- `GET /api/platform/companies/:id/deletion-preview` (somente-leitura): contagens das 43 tabelas com `company_id` + 16 filhas + `sessions`, `totalRows`, `attachmentCount`, `r2ObjectCount` (prefixo `t/{company_id}/` + `r2_key` de anexos da empresa, sem duplicar) e `generatedAt`; `cmp_platform` 400, inexistente 404.
- `DELETE /api/platform/companies/:id` só em empresa `suspended` (409 se ativa), com `confirmSlug` + `confirmPhrase: "ELIMINAR"` (400) e `expectedTotalRows` revalidado no servidor (409 com `currentTotalRows`, nada apagado); D1 num batch atômico reusando `COMPANY_TABLES`/`CHILD_TABLES` da exportação (filhas -> `sessions` -> tenant em ordem segura de FKs -> `companies`); R2 apagado depois (prefixo do tenant + `r2_key` legadas da empresa, lotes de 1000, `r2Failed` não desfaz o D1); auditoria `company.delete` em `cmp_platform`; resposta `{ deleted, company, deletedRows, r2Deleted, r2Failed }`.
- Exclusão somente por ação explícita do super-admin, nunca automática; `docs/RETENCAO-LGPD.md` §5.2 documenta a rotina.
- Nova suíte `tests/34-company-deletion.spec.ts` (6 cenários, FKs reais); **36 arquivos / 260 testes verdes**. Sem migration. Funcionalidade nova: subiu o **minor**.

A quinquagésima terceira entrega foi publicada na versão **0.29.1**, em 30/12/2026:
**Pendências técnicas fechadas antes do Painel Plataforma (patch)**.
- `scripts/create-platform-admin.mjs`: executa o entrypoint JS do Wrangler instalado via `process.execPath` (`createRequire` → `wrangler/package.json` → `bin.wrangler`), sem `npx`/`npx.cmd` e sem `shell` (corrige o EINVAL do Node moderno no Windows, D-87); guardas e formato PBKDF2-SHA256 100.000 iterações preservados (iguais a `src/worker/util.ts`); testado localmente com conta removida em seguida.
- `docs/DPA-MODELO.md` criado: minuta Controlador × Operador (documento-modelo, **não é parecer jurídico**; revisão de advogado obrigatória; snapshot JURBR 2026-10-21 sem vigência certificada), 12 cláusulas + Anexo I (tratamento por módulo) e Anexo II (suboperadores, incluindo Cloudflare Workers/D1/R2 e Gmail SMTP opcional), ciclo de eliminação idêntico a `docs/RETENCAO-LGPD.md`.
- `memory/PROBLEMAS.md` P-21 corrigido para RESOLVIDO pela 0.7.4 com cron/endpoint conferidos no código e ressalva operacional (secrets + homologação do integrador); observação registrada do guard `event.cron` divergente do gatilho.
- Sem migration e sem mudança de runtime; **36 arquivos / 260 testes verdes**. Correção + documentação: subiu o **patch**.

A quinquagésima quarta entrega foi publicada na versão **0.30.0**, em 30/12/2026:
**Auditoria da plataforma e cron do outbox corrigido (minor)**.
- `GET /api/platform/audit` (só conta de plataforma): eventos de `audit_log` exclusivamente de `cmp_platform`; recusa `companyId`/`company_id` com 400; `limit` 1..100, `offset`, `action` e `entityId` em allowlist; resposta `{ items, total, limit, offset }` com campos da UI do Painel Plataforma externo.
- Cron do outbox: `scheduled` em `src/worker/index.ts` chamava o consumidor só quando `event.cron === "outbox-consumer"`, mas o gatilho configurado é `*/5 * * * *`; agora processa qualquer disparo `scheduled` (consumidor continua pulando sem chaves). Corrigido também o `.run()` ausente nas atualizações de status do `integration_outbox` (`sent`/`failed`/`pending`).
- Nova suíte `35-platform-audit-and-cron.spec.ts` (4 cenários, incluindo o handler `scheduled` real com `event.cron = "*/5 * * * *"`); **37 arquivos / 264 testes verdes**. Sem migration. Funcionalidade nova na API de plataforma: subiu o **minor**.

A quinquagésima quinta entrega foi publicada na versão **0.31.0**, em 30/12/2026:
**Permissões LGPD reconciliadas, Administrador 100% editável, Configurações enxuta, provisão mínima e assistente inicial (minor)**.
- Migration `0039_legal_permissions_reconcile.sql` (aditiva/idempotente): insere `legal.view`/`legal.manage` em `permissions` (causa raiz do bug LGPD - Base legal: linhas ausentes em produção desde a 0024 parcial) e concede o catálogo completo (71) ao perfil `admin` de cada empresa cliente (`role_platform_admin`/`cmp_platform` intocados).
- `PUT /api/users/roles/:id/permissions`: Administrador editável (sem 409), com guarda mínima `users.permissions`; `PATCH /api/users/roles/:id` aceita nome/descrição do Admin, recusa desativar/trocar código `admin`; UI atualizada (toast "Permissões salvas.", aviso no diálogo do Admin, botão Editar do Admin).
- Configurações (`settings.tsx`): somente cartões Geral, Identidade Visual e Usuários (as demais áreas seguem nas URLs próprias; código morto removido).
- Provisão mínima (`provisioning.ts`): empresa nasce com `company.*`, 1 perfil `admin` (71 permissões) e 1º admin; sem perfis extras, estrutura ou cadastros de referência.
- Assistente de primeira configuração: `AppInfo.initialSetupRequired` + `POST /api/settings/complete-initial-setup` (INSERT OR IGNORE, auditoria) + rota `/configuracao-inicial` em 3 passos (dados da companhia; estrutura opcional; perfis opcionais + concluir); redireciona só o admin e só uma vez por empresa (`setup.completed_at`).
- Nova suíte `36-permissions-and-initial-setup.spec.ts` (3 cenários); ajustes `31`/`34`; **38 arquivos / 267 testes verdes**. Backup pré-0039 em `D:\backups\facil-saas-20261230-pre-0039\`; migration remota antes do deploy; limpeza dirigida da `cmp_corpservices`. Funcionalidade nova: subiu o **minor**.

A quinquagésima sexta entrega foi publicada na versão **0.31.1**, em 30/12/2026:
**Ajuste fino da janela da capa do dashboard no desktop (patch)**.
- `HomeCover` (`src/client/pages/dashboard.tsx`): `md:aspect-[47/10] md:h-auto` no container + `<picture class="block h-full w-full">`, mantendo `object-cover`; no desktop a logo ("Facil" + "GESTÃO DE FACILITIES") aparece inteira com respiro acima/abaixo; mobile inalterado.
- Validação com o CSS do build (`.md\:aspect-\[47\/10\]{aspect-ratio:47/10}` em `@media (min-width:48rem)`) e screenshot Playwright em `D:\backups\facil-ajuste-capa-pos-0.31.1.png`; **38 arquivos / 267 testes verdes**. Sem migration. Ajuste visual: subiu o **patch**.

A quinquagésima sétima entrega foi publicada na versão **0.31.2**, em 30/12/2026 (após verificação local completa e autorização do titular):
**Tela Configurações restaurada por completo, reorganizada por grupos, e GET de settings projetando o catálogo (patch)**.
- `src/client/pages/settings.tsx` restaurado da versão pré-0.31.0 (`5d52041`) e reorganizado sem remover nada: `components/settings/settings-groups.ts` (8 seções + 7 atalhos originais), `SettingsOverview` (3 grupos: Dados e aparência da empresa; Parâmetros operacionais; Módulos, cadastros e relatórios) e `SettingsSectionNav` (chips agrupados Empresa/Parâmetros em toda seção); `AppearanceSection`/`ThemePicker`, `TicketCategoriesTab`, `SettingsSectionEditor` e `BrandingSection` preservados.
- `GET /api/settings` projeta o `SETTINGS_CATALOG` completo (27 chaves) com `CATALOG_DEFAULT_VALUE` (defaults de runtime) para chaves sem linha no banco, somente leitura (sem gravar; `PATCH` segue inserindo a linha quando ausente); `includeHidden` preservado.
- Dados de produção intocados (sem migration). Novas suítes `37-settings-clean-state.spec.ts` e `38-settings-groups.spec.ts`; `08`/`29` ajustados. **40 arquivos / 275 testes verdes**. Correção de escopo/UI: subiu o **patch**.

A quinquagésima oitava entrega foi publicada na versão **0.31.3**, em 30/12/2026 (após revisão local completa e aprovação explícita do titular):
**Pacote de UI aprovado pelo titular (patch)**.
- Configurações (`src/client/pages/settings.tsx`): sem `<PageHeader title="Configurações">` externo e sem `SettingsSectionNav` (arquivo removido); seção com título + Voltar apenas; visão geral (`SettingsOverview.tsx`) sem `shortcut`/"abre tela" (3 grupos / 15 cartões); textos de `settings-groups.ts` sem "nome exibido".
- `company.name` sai da UI e do catálogo (`layout.tsx` topbar/rodapé, `StepCompany.tsx`, `SETTINGS_CATALOG` em `src/worker/routes/settings.ts` → 26 chaves no `GET /api/settings`), permanecendo no banco para leitura/gravação internas.
- Menu lateral recolhido de 56px com orelha externa `.facil-sidebar-ear` (saliente 24px, seta →) e botão no cabeçalho com seta ← quando aberto (256px); ícones centralizados e rodapé só com a versão.
- Logo do cliente no menu recolhido: `src/client/lib/logo-resolver.ts` (`resolveEffectiveLogo`) centraliza a escolha — empresa com qualquer logo personalizada usa a própria marca nos dois temas (claro e Noturno) e no recolhido; símbolo do produto só quando nada foi personalizado. `settings-branding.tsx`: banner "Cadastre os dois tipos de logo: tema claro e tema escuro.", hints reforçados, aviso âmbar do slot faltante e status real de personalização.
- Testes: nova suíte `39-logo-resolver.spec.ts`; `08`/`29`/`30`/`37` ajustados a 26 chaves; **41 arquivos / 280 testes verdes** + `check:api` OK. Provas Playwright locais (101 asserções) em `D:\backups\verificacao-ui-layout-0.31.3\`. Sem migration. Ajuste de UI: subiu o **patch** (publicada em 30/12/2026 após revisão local completa e aprovação explícita do titular).

A quinquagésima nona entrega foi publicada na versão **0.31.4**, em 30/12/2026 (ajuste pontual pedido pelo titular):
**Estrutura › Tipos de local: ordenação automática em ordem alfabética pelo nome (patch)**.
- `src/worker/routes/structure.ts` (`GET /api/structure/location-types`): `ORDER BY is_active DESC, name` (sem `sort_order`); schema, INSERT (`sort_order ?? 500`) e `sortOrder` no retorno mantidos por compatibilidade; sem migration.
- `src/client/pages/structure.tsx` (aba Tipos e `TypeDialog`): coluna e campo manuais "Ordem" removidos; payload sem `sortOrder`; tabela e seletor de tipo do Local ordenados por `sortLocationTypesPtBr`.
- Novo helper `src/client/lib/structure-order.ts` (`sortLocationTypesPtBr`): ativos primeiro e `localeCompare("pt-BR", { sensitivity: "base" })` — acentos/caixa corretos; nenhum outro módulo afetado.
- Nova suíte `tests/40-location-types-alphabetical.spec.ts` (helper pt-BR + API com `sortOrder` invertido 900/10 provando ordem pelo nome); **42 arquivos / 282 testes verdes** + `check:api` OK. Ajuste pontual: sobe o **patch**.

A sexagésima entrega foi publicada na versão **0.31.5**, em 30/12/2026 (ajuste visual pedido pelo titular — "o menu lateral aberto está muito largo"):
**Menu lateral aberto com largura automática ajustada ao conteúdo real (patch)**.
- No desktop o menu aberto deixa de ter largura fixa: `largo = max(maior item do menu sem truncar, cabeçalho com a logo atual na altura 52px + seta de recolher)`, medido em `AppShell` (`src/client/app/layout.tsx` → `measureExpanded`) e injetado em `--sidebar-expanded-w`/`--sidebar-logo-w`; `useLayoutEffect` + `ResizeObserver` + `load` da imagem recalculam antes/ao mudar conteúdo.
- CSS (`src/client/styles.css`): `.facil-sidebar.expanded { width: var(--sidebar-expanded-w, 208px); }`; `.facil-sidebar.expanded .brand-swap { width: var(--sidebar-logo-w, 148px); height: 52px; }`; drawer mobile mantido (196×67). Logo em `object-fit: contain`/`left center` na proporção natural.
- Fechado segue 56px com orelha externa; sem migration/dados. Provas Playwright locais (29 asserções): caso A (logo padrão) 203px; caso B (logo larga 1200×200) 372px; caso C (logo quadrada) 203px; fechar 56px e reabrir restaura a largura; zero rótulo truncado. Evidências em `D:\backups\verificacao-menu-auto-0.31.5\`. Ajuste visual: sobe o **patch**.

A sexagésima primeira entrega foi publicada na versão **0.31.6**, em 30/12/2026 (decisão do titular por voz — dois uploads separados de logomarca):
**Logo do menu aberto e logo do menu fechado — arquivos independentes, qualquer proporção, transição sequencial (minor)**.
- Novo slot `logo-mark` / `brand.logo_mark` (5 slots; PNG/JPG/WebP até 1 MB, sem `.ico`; `BRANDING_FILE_PATTERN` e `/branding-asset/` servem o arquivo; `brand.logo_mark` fora do `SETTINGS_CATALOG` — 26 chaves intactas; `PublicBrandingInfo` inalterado; sem migration).
- Identidade Visual: "Logo do menu aberto (tema claro)", "Logo do menu aberto (tema escuro)" e "Logo do menu fechado"; banner "Logos para o menu aberto e para o menu fechado"; nenhuma proporção imposta (16:9 e 1:1 foram só exemplos); status/Remover reais via `branding` resolvido.
- `resolveEffectiveLogo`: `compact` prioriza `logoMark` personalizado (fallback na logo personalizada do aberto; padrão do produto sem upload); aberto nunca usa `logoMark`; `measureExpanded` segue medindo a logo do aberto (slot 64px).
- Motion sequencial: fechando — aberta fade-out 150ms e some, fechada entra com delay 480ms; abrindo — fechada sai em 120ms, aberta entra com delay 200ms; `prefers-reduced-motion` respeitado; fechado 56px + orelha.
- Testes: `32` (5 slots), `39` (prioridade/ausência + white-label), nova `41` (isolamento cross-tenant A/B/C, C só defaults, delete/upload cruzado e parâmetro forjado não tocam A, R2 200); **43 arquivos / 289 testes verdes** + `check:api` OK. Playwright local (porta 8795): 35 asserções verdes, upload real pela UI (`validacao-upload-ui.json`), timeline (`motion-timeline.json`), fallbacks e screenshots lidos (`10`, `11`, `13`, `ui-upload-*`). Funcionalidade nova: sobe o **minor**.

A sexagésima segunda entrega foi publicada na versão **0.31.7**, em 30/12/2026 (decisão do titular: variante de tema também para a logo do menu fechado):
**4 campos independentes de logomarca — "Logo do menu aberto (tema claro/escuro)" e "Logo do menu fechado (tema claro/escuro)" (patch)**.
- `logo-mark` passa a ser o menu fechado **tema claro** (retrocompatível) e entra `logo-mark-dark` (`brand.logo_mark_dark`; 6 slots; `BRANDING_FILE_PATTERN` com `logo-mark-dark` antes de `logo-mark`; `/branding-asset/` serve ambos; fora do `SETTINGS_CATALOG`; sem migration).
- `resolveEffectiveLogo`: fechado prioriza o mesmo tema → variante do outro tema → logo personalizada do aberto → símbolo padrão do produto; aberto inalterado (só `logoLight`/`logoDark`).
- Identidade Visual com os 4 cartões agrupados, previews nos fundos dos temas, banner "Logos para o menu aberto e para o menu fechado, nos temas claro e escuro" e aviso âmbar único dos campos vazios quando há alguma logo salva.
- Testes: `32` (6 slots, `logo-mark-dark` upload/rota/remoção), `39` (4 campos e fallbacks), `41` (`logo-mark-dark` cross-tenant A/B/C e forjado); **43 arquivos / 294 testes verdes** + `check:api` OK. Playwright local (porta 8796): 29 asserções verdes, 4 uploads pela UI (AZUL/VERDE/VERMELHA/AMARELA), D1 com 4 chaves/hashes distintos, tema claro (aberto azul/fechado vermelho) e escuro (aberto verde/fechado amarelo); `validacao-4-slots.json` e screenshots lidos. Ajuste de personalização: sobe o **patch**.

A sexagésima terceira entrega foi publicada na versão **0.32.0**, em 30/12/2026 (decisão do titular: contador de segurança mantido com os mesmos limites; só o dono do SaaS recebe as ferramentas — ver todos os bloqueados, zerar tempo e redefinir senha de administradores de cliente, buscar admin por e-mail — e o cliente nunca recebe essas funções):
**Desbloqueios e resets auditados de segurança pela conta de plataforma, sem apagar auditoria (minor)**.
- `src/worker/routes/auth.ts`: a contagem do bloqueio (10 falhas / 15 min) busca o último `login_throttle_reset` daquele e-mail na empresa dentro da janela e usa o instante do reset como marco inicial efetivo; as duas consultas iniciais rodam em paralelo e a contagem só é refeita quando houve reset. Nenhuma linha de `audit_log` é apagada; `LOGIN_MAX_FAILURES`/`LOGIN_WINDOW_MINUTES` seguem 10/15 (exportadas) e nenhuma gravação de `login_failed` muda.
- `src/worker/routes/platform.ts` (tudo sob o `requirePlatformAdmin` já existente, todas com body/query Zod e parâmetros bindados):
  - `POST /api/platform/security/reset-login-throttle`: body `{ email, reason? }`; inexistente → 404; **não-admin → 403** sem gravar nada; admin → batch com `auth`/`login_throttle_reset` na empresa do usuário e resumo `platform`/`login.throttle.reset` em `cmp_platform`; 200 `{ ok: true, email, resetAt }`; não apaga sessões.
  - `GET /api/platform/security/blocked-logins`: read-only; agrega em memória `login_failed`/`login_throttle_reset` dos últimos 15 min por empresa+e-mail (primeiro reset encerra a contagem), `failCount >= 10` = bloqueado agora; completa com nome/empresa/perfil (`roleCode`, `isAdmin`) em lotes de 100 e-mails; exclui `cmp_platform`; `{ items, windowMinutes: 15, generatedAt }` ordenado por `lastAttemptAt` desc.
  - `POST /api/platform/security/reset-user-password`: mesma técnica da rota interna `users.ts` (`temporary = 'Fl-' + randomToken(9)`, `hashPassword`, `must_change_password = 1`, `UPDATE ... WHERE id = ? AND company_id = ?`, `DELETE FROM sessions WHERE user_id = ?`) + marco `login_throttle_reset` no mesmo batch (temporário funciona na hora) + `user.reset_password` na empresa + resumo `platform`/`user.password.reset`; não-admin → 403, inexistente → 404; 200 `{ ok: true, email, temporaryPassword, throttleReset: true }` (senha exibida uma vez; nunca em auditoria/log; sem e-mail).
  - `GET /api/platform/security/find-admin?email=`: só `roles.code = 'admin'` de empresas clientes, exato ou parcial (`LIKE ... ESCAPE '\'` com `%`/`_`/`\` escapados), mínimo 3 caracteres, `LIMIT 20`, read-only.
- Nova suíte `tests/42-login-throttle-reset.spec.ts` (9 casos): 401/403 por papel, 404, não-admin 403 (zerar tempo e redefinir senha com senha antiga intacta), fluxo real de bloqueio/reset com 10 `login_failed` preservadas + 1 `login_throttle_reset` + 1 `login.throttle.reset`, re-bloqueio após 10 falhas novas, isolamento entre empresas, `blocked-logins` (admin + não-admin na lista, empresa com 2 falhas fora, admin some após reset), `reset-user-password` de admin bloqueado (temporária `Fl-...`, sessões revogadas, login com temporária 200 `mustChangePassword: true`, senha antiga 401, senha ausente de `audit_log`) e `find-admin` (admins de clientes, nunca `cmp_platform`, curingas escapados). **44 arquivos / 303 testes verdes** + `check:api` OK.
- Sem migration (39 migrations intactas); zero SQL de escrita em produção. Painel Plataforma 1.1.0 (repo separado) expõe a página "Acessos e bloqueios" e a recuperação autenticada. Funcionalidade nova: sobe o **minor**.


A sexagésima quarta entrega foi publicada na versão **0.33.0**, em 31/12/2026 (Fase 1 do plano do Painel Plataforma aprovado pelo titular, D-100, com a trava D-101: cliente ativo/em uso não pode ser removido):
**Fundação da gestão da plataforma: papéis de operador no servidor, equipe, Empresa 360°, busca global, overview e trava D-101 (minor)**.
- `migrations/0040_platform_operator_roles.sql`: papéis fixos em `cmp_platform` (`platform_owner|platform_admin|platform_support|platform_reader`) e promoção idempotente do titular `allanestq@gmail.com` para `platform_owner`.
- `src/worker/auth.ts`: `requirePlatformAdmin` aceita os quatro papéis de staff; `requirePlatformRole(...)` nega com 403 e auditoria `platform_role_denied`. Matriz: GETs = staff; mutações de empresa/segurança = owner+admin; eliminar e equipe = só owner.
- `src/worker/routes/platform.ts`: trava D-101 (preview/DELETE de empresa `active` → 409 `COMPANY_ACTIVE_PROTECTED`, dados intactos); `reason` obrigatório 1-200 em status/exportação/eliminação; `GET /operators`, `POST /operators`, `PATCH /operators/:id`, `POST /operators/:id/reset-password` (só Owner; senha temporária 1x fora de auditoria/log; titular e própria conta protegidos); `GET /companies/:id/detail` (360° só metadados); `GET /search` (LIKE escapado); `GET /overview`.
- Testes: `tests/43-platform-roles-fase1.spec.ts` (6 casos) + ajustes em 33/34; suíte completa verde (`npm run check`). Funcionalidade nova: sobe o **minor**. Painel Plataforma 1.3.0 publicado em seguida.

A sexagésima quinta entrega foi publicada na versão **0.33.1**, em 31/12/2026 (decisão do titular, D-103 urgente — identidade de cliente só no link personalizado `/acesso/<slug>`; link genérico sempre Facil):
**Link genérico sem marca de cliente antes do login; `/acesso/<slug>` abre com a identidade do cliente (patch)**.
- `src/worker/routes/auth.ts` (`GET /api/auth/setup-status`): sempre `companyName: null`, `theme: DEFAULT_THEME`, `branding: defaultBranding()` do produto; `needsSetup` pela contagem de usuários; nunca lê settings/`loadBranding` de tenant.
- `src/client/lib/session.tsx`: boot não aplica marca/tema de `setup-status`; 401/erro/`logout` resetam `app` aos defaults do produto (`defaultApp()`).
- `src/client/app/router.tsx` + `src/client/pages/login.tsx`: rota `/acesso/:slug` (mesma `LoginPage` em modo tenant) resolve a marca pelo slug do path e aplica antes do login; `/login` genérico ignora `?empresa=` e não chama marca; rodapé sem fallback "CorpServices Group".
- `src/worker/routes/branding.ts`: `GET /api/branding/public?slug=` mantido (allowlist, só empresa `active`, 404 uniforme para inexistente/inativa/inválida, rate limit atual, `Cache-Control: no-store`), com URLs de mídia assinadas de TTL curto (~30 min).
- `src/worker/branding.ts` + `src/worker/index.ts`: `/branding-asset/:companyId/:file` exige assinatura válida (`?exp=&sig=`, HMAC-SHA256 com `BRANDING_ASSET_URL_SECRET`, comparação em tempo constante) ou sessão cookie/Bearer do mesmo tenant; anônimo 401, outro tenant 404, cache `private, max-age=31536000, immutable`; payloads autenticados (`/login`, `/me`, `/settings`) com assinatura TTL ~30 dias; chaves em `settings` inalteradas; sem migration.
- Testes: nova `tests/44-anonymous-branding.spec.ts`; `32`, `41` e `11` ajustadas; suíte completa verde. Playwright local em contexto limpo (porta 8791, banco isolado): 18/18 asserções — `/login` só produto Facil, `/acesso/<slug>` com marca do cliente, pós-login marca do tenant, logout volta ao Facil; evidências em `D:\backups\verificacao-branding-anonimo-0.33.1\`. Correção de segurança: sobe o **patch**.

A sexagésima sexta entrega foi publicada na versão **0.34.0**, em 31/12/2026 (Fase 2 do plano do Painel Plataforma aprovada pelo titular, D-104 — Comunicação equipe ↔ clientes):
**Central de Comunicação "Suporte Facil": chamado cliente → plataforma só por administrador da empresa, protocolo único, SLA, pasta Arquivados e atendimento no Painel (minor)**.
- `migrations/0041_platform_support_fase2.sql` + `migrations/0042_platform_support_protocol_archive.sql`: `audience`, `priority`, `category`, `assignee_id`, `platform_status`, `first_response_at`, `sla_due_*`, `waiting_*`, `protocol` (UNIQUE parcial), `archived_at` em `support_requests`; `visibility` em `support_messages`; backfill `company`.
- `src/worker/routes/support.ts`: `POST /platform-requests` (admin-only, limite 5, prioridade por categoria, protocolo global `FAC-<ano>-<seq6>`, SLA, outbox aos operadores com kind `platform_operator_notify`, auditoria dupla); `/my` ativos × `?archived=1`; `/queue` só `company`; `/track/*` 404 para platform; notas internas fora do tenant.
- `src/worker/support-sla.ts` + `src/shared/support-platform.ts`: taxonomia, transições, `addBusinessMinutes` (seg–sex 08:00–18:00 America/Sao_Paulo), pausa em `waiting_customer`, recálculo por prioridade.
- `src/worker/routes/platform-support.ts` + `platform.ts`: fila/detalhe/resposta/nota/PATCH/anexo sob `requirePlatformAdmin` + `requirePlatformRole` (reader só GET), situações e contagens, `archived_at`, busca global por código/protocolo, overview estendido.
- `src/client/pages/support.tsx`: aba "Suporte Facil" só admin, resumo Abertos/Em atendimento/Pendentes, lista com protocolo, Histórico de arquivados; thread reaproveitando chat existente.
- Fuso: `buildCode` e `parseConsumptionRange` usam `America/Sao_Paulo`.
- Testes: nova `tests/45-platform-support-fase2.spec.ts`; suíte completa verde (47 arquivos / 327 testes). Playwright local com 2 Workers e evidências em `D:\backups\verificacao-fase2-comunicacao\`. Funcionalidade nova: sobe o **minor**. Painel Plataforma 1.4.0 publicado em seguida.

A sexagésima sétima entrega foi publicada na versão **0.35.0**, em 01/01/2027 (ajustes pós-teste da Fase 2 aprovados pelo titular):
**Atualização automática no Painel, anexo pela equipe, encerramento pelo admin cliente e e-mails por movimentação com config própria da plataforma (minor)**.
- `migrations/0043_platform_support_cancel.sql`: `cancel_reason`, `cancelled_by`, `cancelled_at` + índice.
- `src/worker/routes/support.ts`: `POST /requests/:id/cancel` (só platform, admin da empresa; justificativa opcional antes da 1ª resposta e obrigatória ≥10 depois; closed/resolved/archived; auditoria dupla; e-mail à equipe); outbox/retry do tenant ignoram kinds `platform_*`.
- `src/worker/platform-support-mail.ts` + `src/worker/mailer.ts`: kinds `platform_operator_notify`/`platform_customer_notify`, corpo curto com protocolo/empresa/link sem copiar mensagem do cliente; seleção de config por kind (`cmp_platform` settings ou env `PLATFORM_MAIL_*` do Worker); env/segredo documentados no README.
- `src/worker/routes/platform-support.ts`: `POST /requests/:id/attachments` (anexo público pela equipe, R2 do tenant, validação atual), PATCH limpa `cancel_*` ao reabrir e notifica transições visíveis.
- `src/client/lib/chat.tsx` + `src/client/pages/support.tsx`: banner "reconectando" com carência de 4s/visível; botão "Encerrar atendimento" com diálogo e motivo obrigatório após início da conversa; detalhe encerrado somente leitura.
- Painel 1.5.0: polling visível (fila 15s, detalhe 12s, overview 30s), anexo no composer público, banner de cancelado pelo cliente.
- Testes: nova `tests/46-platform-support-ajustes.spec.ts`; suíte Facil verde (48 arquivos / 334 testes); Painel 8 arquivos / 58 testes; Playwright local 12/12 evidências em `D:\backups\verificacao-fase2-ajustes\`. Funcionalidade nova: sobe o **minor**.

A sexagésima oitava entrega foi publicada na versão **0.35.1**, em 01/01/2027 (correção de conteúdo dos e-mails do canal `platform_*` aprovada pelo titular):
**Assuntos enxutos `[Facil] FAC-… — evento` e corpo curto com um único link (patch, sem migration)**.
- `src/worker/platform-support-mail.ts`: assunto padronizado sem código/emoji/urgência; corpo texto puro com protocolo em linha própria, no máximo 1 link, assinatura `Equipe Facil`, sem copiar mensagem do cliente.
- `src/worker/routes/support.ts` + `platform-support.ts`: rótulos de evento padronizados nos disparos (criação, mensagem do cliente, resposta, transições, cancelamento).
- `tests/46-platform-support-ajustes.spec.ts`: asserts de assunto padrão, protocolo em linha própria, exatamente 1 URL, sem markdown e sem conteúdo da mensagem do cliente. Suíte Facil verde (48 arquivos / 334 testes). Bônus de entregabilidade (`List-Unsubscribe`) adiado por ausência de padrão de headers no mailer. Correção de conteúdo: sobe o **patch**. Painel Plataforma 1.6.0 publicado em seguida.

A sexagésima nona entrega foi publicada na versão **0.36.0**, em 01/01/2027 (ajustes do Painel da Plataforma aprovados pelo titular depois do preview):
**E-mail da plataforma pela interface e troca da própria senha do operador logado (minor, sem migration)**.
- `src/worker/routes/platform-mail-settings.ts`: `GET /api/platform/mail-settings` (owner/admin; resumo efetivo sem segredos: enabled/provider/from/from_name/smtpUser/smtpHost/smtpPort + `passwordConfigured`/`apiKeyConfigured`); `PATCH /api/platform/mail-settings` (só Owner; grava `mail.*` de `cmp_platform` via `settings`; campos de segredo em branco mantêm o atual; nunca devolve segredo; auditoria `platform.mail_settings.updated` em `cmp_platform` sem valores secretos).
- `src/worker/routes/platform-me.ts`: `POST /api/platform/me/change-password` (autoatendimento do operador da plataforma; senha atual errada 401; política de senha do login; revoga as OUTRAS sessões do Facil; auditoria `me.change_password` sem senhas).
- `src/worker/routes/platform.ts`: monta `/mail-settings` e `/me`.
- `src/worker/mailer.ts`: lê `mail.from_name`, `mail.smtp_user`, `mail.smtp_host`, `mail.smtp_port`; em `cmp_platform` as chaves de `settings` sobrepõem o env `PLATFORM_MAIL_*` campo a campo.
- Testes: nova `tests/47-platform-settings-and-password.spec.ts` (4 casos); suíte Facil verde (49 arquivos / 338 testes). Painel Plataforma 1.7.0 publicado em seguida (topbar com menu do usuário, sidebar sem busca/rodapé, sem botões Atualizar, página Configurações e login sem placeholder de e-mail). Sem migration (migrations seguem até a 0043). Funcionalidade nova: sobe o **minor**.

A septuagésima entrega foi publicada na versão **0.37.0**, em 02/01/2027 (ficha técnica por categoria no Patrimônio aprovada pelo titular após preview):
**Campos técnicos estruturados por categoria do ativo, com modelos prontos para facilities e TI (minor, migration aditiva 0044)**.
- `migrations/0044_asset_spec_fields.sql`: `asset_spec_fields` + `asset_spec_values` (UNIQUEs, FKs com cascade e índices por empresa/categoria/ativo/campo).
- `src/shared/assets.ts`: 11 modelos (`ar-condicionado`, `bomba`, `bebedouro`, `refrigeracao`, `elevador`, `gerador`, `computador`, `monitor`, `perifericos`, `impressora`, `energia-nobreak`).
- `src/worker/routes/asset-specs.ts` + `src/worker/asset-specs.ts`: CRUD de campos (view lê, manage escreve, 404 cross-tenant), apply-template idempotente, validação por tipo/opção/data/texto, merge na edição e valores históricos de campos desativados preservados.
- `src/worker/routes/assets.ts`: `specValues` na transação de criar/editar (obrigatórios ativos; 400 sem linha parcial), `specs` nas respostas criar/editar/detalhe/lista, filtro `specFieldId`+`specValue`, auditoria com mapa labels→valores.
- `src/worker/company-export.ts` + `company-delete.ts`: tabelas novas na exportação e na ordem de exclusão.
- UI: `src/client/components/asset-specs.tsx` + `src/client/pages/assets.tsx` (Campos técnicos por categoria, modelos, seção dinâmica no formulário, grade no detalhe, resumo na lista).
- Testes: nova `tests/48-asset-spec-fields.spec.ts` (7 casos); suíte Facil verde (50 arquivos / 345 testes). Painel Plataforma 1.7.1 publicado em seguida (iniciais do avatar ignoram parênteses: `Allan Lima (Plataforma)` → `AL`). Migration 0044 aplicada no D1 remoto; nenhum dado de teste criado em produção. Funcionalidade nova: sobe o **minor**.
