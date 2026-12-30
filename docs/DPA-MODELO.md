# Modelo de Acordo de Tratamento de Dados (DPA) — Controlador × Operador (Facil)

> ## ⚠️ DOCUMENTO-MODELO — NÃO É PARECER JURÍDICO
>
> Este arquivo é apenas uma **minuta de trabalho** para apoiar a negociação entre as
> partes. **Não constitui aconselhamento jurídico**, não foi revisado por advogado e
> **não pode ser assinado como está**: exige **revisão e aprovação de advogado
> habilitado**, preenchimento dos campos entre colchetes (`[...]`) e negociação das
> cláusulas comerciais (responsabilidade, prazos, foro, sanções) antes de qualquer
> assinatura.
>
> **Base legal consultada:** cópia local do acervo JURBR da **Lei nº 13.709/2018
> (LGPD)** — snapshot de **2026-10-21** com tamanho/vigência e redação atuais **não
> certificados**. Conferir o texto vigente em fonte oficial (planalto.gov.br) e com o
> departamento jurídico antes de usar. As referências a artigos abaixo são **conceituais**
> (papéis dos art. 5º VI/VII, direitos do titular art. 18, segurança art. 46, comunicação
> de incidente art. 48, encarregado art. 41, transferência internacional arts. 33–36) e
> devem ser confirmadas pelo advogado das partes.

---

## Quadro de identificação das partes

| Campo | Controlador | Operador |
|---|---|---|
| Razão social | `[RAZÃO SOCIAL DA EMPRESA CLIENTE]` | `[RAZÃO SOCIAL / TITULAR DO PRODUTO — PREENCHER]` |
| CNPJ | `[CNPJ DO CONTROLADOR]` | `[CNPJ SE HOUVER]` |
| Endereço | `[ENDEREÇO COMPLETO]` | `[ENDEREÇO COMPLETO]` |
| Representante legal | `[NOME, CPF, CARGO]` | `[NOME, CPF, CARGO]` |
| Encarregado (DPO — art. 41) | `[NOME, E-MAIL, TELEFONE]` | `[NOME, E-MAIL, TELEFONE]` |
| Contato de segurança | `[E-MAIL / TELEFONE]` | `[E-MAIL / TELEFONE]` |

- **Contrato principal:** `[NOME/NÚMERO DO CONTRATO DE PRESTAÇÃO DE SERVIÇOS — data]`
- **Produto/serviço:** plataforma SaaS **Facil** — gestão de facilities (chamados e ordens
  de serviço, compras, estoque, consumo, inventário, patrimônio, relatórios, conformidade
  LGPD e suporte), disponibilizada em nuvem (Cloudflare Workers, D1 e R2).
- **Vigência deste DPA:** `[data de início]` a `[data de término / enquanto vigorar o contrato principal]`.

---

## Cláusula 1ª — Objeto, escopo e instruções documentadas do Controlador

1.1. Este Acordo regula o tratamento de dados pessoais realizado pelo **Operador** em nome
do **Controlador**, nos termos dos conceitos de controlador e operador da Lei nº
13.709/2018 (art. 5º, VI e VII). O Controlador decide as finalidades e os elementos
essenciais do tratamento; o Operador trata os dados pessoais **somente conforme as
instruções documentadas do Controlador** e a legislação aplicável.

1.2. O objeto do tratamento é a prestação do serviço SaaS Facil ao Controlador e aos
usuários por ele autorizados, abrangendo as operações descritas no **Anexo I** (módulos,
finalidades, categorias de titulares, dados tratados e bases legais indicadas pelo
Controlador).

1.3. O Operador não determinará finalidades próprias para os dados do Controlador. Caso
entenda que uma instrução viola a legislação aplicável, comunicará o Controlador e poderá
suspender a execução da instrução até esclarecimento, sem prejuízo dos demais direitos do
Operador.

1.4. O Controlador declara ter base legal e transparência para o envio dos dados pessoais
ao Operador e aos usuários que cadastrar na plataforma, respondendo pela adequação das
bases legais indicadas no Anexo I.

## Cláusula 2ª — Limites do uso pelo Operador

2.1. O Operador não utilizará os dados pessoais do Controlador para finalidade própria
diversa, não os venderá, cessará, alugará nem compartilhará com terceiros fora das
hipóteses deste DPA (suboperadores autorizados, cumprimento de ordem legal ou autorização
expressa do Controlador).

2.2. O tratamento pelo Operador limita-se a armazenar, organizar, transmitir, executar
consultas, gerar relatórios/exportações solicitadas pelo Controlador, aplicar controles de
segurança e manter registros de auditoria necessários à prestação do serviço.

2.3. O Operador pode processar dados agregados e sem identificação para operar o serviço
(telemetria técnica de disponibilidade e segurança), sem reidentificação nem uso
comercial de dados pessoais do Controlador.

## Cláusula 3ª — Confidencialidade

3.1. O Operador assegura que seus colaboradores, prepostos e suboperadores que acessem
dados do Controlador estejam sujeitos a deveres de confidencialidade e recebam acesso
somente quando estritamente necessário à execução do serviço (menor privilégio).

3.2. A obrigação de confidencialidade permanece durante a vigência do contrato e após seu
encerramento, enquanto os dados existirem ou enquanto exigido pela legislação.

3.3. O acesso do Operador a dados de empresa cliente é excepcional e documentado: a
conta de plataforma **não acessa dados operacionais de clientes** por padrão; as exceções
atualmente existentes são a **exportação completa** (ZIP somente-leitura, auditada,
`docs/RETENCAO-LGPD.md` §5) e a **eliminação definitiva** (prévia de impacto + confirmação
explícita, auditada, §5.2), sempre por ação explícita do Controlador ou de seu
administrador de plataforma autorizado.

## Cláusula 4ª — Segurança e medidas técnicas e administrativas

4.1. O Operador adotará medidas técnicas e administrativas adequadas para proteger os
dados pessoais (art. 46), compatíveis com a implantação atual do produto, incluindo:

- **Isolamento multi-tenant lógico** por `company_id`, derivado da sessão autenticada no
  servidor e aplicado em todas as consultas, rotas, anexos e trabalhos de fundo; acessos a
  registros de outra empresa resultam em não encontrado e são auditados;
- **Autenticação** com senha armazenada apenas como **hash PBKDF2-HMAC-SHA256** (alto custo
  de iteração, salt aleatório por usuário; iterações armazenadas por usuário, com rehash
  automático no login quando o custo for elevado — ver `src/worker/util.ts`);
- **Sessões** por cookie/credencial de alta entropia, com flags `HttpOnly`, `Secure` e
  `SameSite` (conforme mecanismo implementado no servidor) e expiração;
- **Criptografia em trânsito (TLS/HTTPS)** em todas as comunicações web e de API;
- **Controle de acesso por perfil e permissão** (papéis e permissões por empresa, checagem
  no servidor em cada rota), inclusive trilha de negativas de acesso;
- **Registro de auditoria** (`audit_log`) escopado por `company_id`, com ator, ação,
  entidade, resultado e metadados mínimos;
- **Backups e retenção** conforme `docs/RETENCAO-LGPD.md` (matriz de retenção a validar com
  advogado/contador; cópias históricas expiram por rotação datada);
- **Proteção contra acesso entre empresas** (testes automatizados com duas empresas em
  cada módulo, anexos R2 prefixados por tenant e objetos privados servidos pelo Worker).

4.2. Os dados pessoais ficam hospedados em infraestrutura de nuvem contratada pelo
Operador (Cloudflare — ver Anexo II), com regiões/colocações `[confirmar região — hoje
ENAM indicado na infraestrutura de produção]`.

4.3. O Operador não utiliza mecanismos de perfilamento publicitário nem vende dados
pessoais.

## Cláusula 5ª — Incidentes de segurança

5.1. Ao tomar conhecimento de incidente de segurança que possa acarretar risco ou dano
relevante aos titulares cujos dados estejam sob sua responsabilidade, o Operador
comunicará o Controlador **sem demora injustificada**, com as informações disponíveis na
ocasião: natureza do incidente, dados e titulares potencialmente afetados, medidas
técnicas e de contenção adotadas e plano de remediação.

5.2. O Operador prestará apoio técnico razoável para que o Controlador cumpra os deveres
de comunicação à Autoridade Nacional de Proteção de Dados (ANPD), aos titulares e demais
partes, na forma dos arts. 46–48 e da regulamentação aplicável; a decisão e a comunicação
oficial são do Controlador.

5.3. A notificação não implica reconhecimento de responsabilidade e não substitui a
avaliação conjunta das causas e medidas corretivas.

## Cláusula 6ª — Direitos dos titulares e assistência ao Controlador

6.1. O Controlador atenderá diretamente as solicitações de titulares. O Operador prestará
assistência técnica razoável para permitir o atendimento das solicitações de confirmação,
acesso, correção, portabilidade, eliminação, anonimização e revogação de consentimento,
na medida das funcionalidades previstas na plataforma.

6.2. O produto dispõe de módulos de conformidade por empresa — bases legais, operações de
tratamento, titulares, consentimentos, encarregado (DPO), solicitações de titulares
(DSR), medidas de segurança e incidentes — além de **exportação completa** em ZIP
(manifesto, dados e anexos) e **eliminação definitiva** do ambiente da empresa descrita
no Anexo I e em `docs/RETENCAO-LGPD.md`.

6.3. O encarregado (DPO) indicado por cada parte serve de canal de comunicação para
assuntos de privacidade e proteção de dados.

## Cláusula 7ª — Suboperadores

7.1. O Controlador autoriza, de forma geral e antecipada, a contratação dos suboperadores
listados no **Anexo II** — atualmente Cloudflare (execução e armazenamento) e, quando
ativado pelo Controlador, Google/Gmail SMTP (envio de e-mails transacionais) — além de
integrações externas opcionais configuradas pelo próprio Controlador (por exemplo
ServiceNow/NetSuite).

7.2. O Operador informará o Controlador sobre a intenção de adicionar ou substituir
suboperadores que tratem dados pessoais, com prazo de `[15]` dias para oposição
fundamentada do Controlador antes do início do tratamento pelo novo suboperador.

7.3. O Operador impõe aos suboperadores obrigações de proteção de dados equivalentes às
deste DPA e mantém-se responsável pelos atos de seus suboperadores nos limites legais e
contratuais.

## Cláusula 8ª — Transferência internacional de dados

8.1. As partes reconhecem que a infraestrutura em nuvem pode processar e armazenar dados
fora do Brasil (por exemplo, na região/colocação `[ENAM — confirmar abrangência e países]`).
O Operador adotará as garantias de transferência internacional exigidas pela LGPD
(arts. 33–36) ou mecanismo equivalente admitido, conforme orientação jurídica.

8.2. Mecanismo aplicável: `[cláusulas contratuais específicas / mecanismo a validar com advogado]`.
O Controlador declara ciência de que a avaliação jurídica e contratual desse mecanismo
integra a revisão deste documento.

## Cláusula 9ª — Ciclo de desligamento, retenção e eliminação

9.1. O encerramento do contrato **não apaga os dados imediatamente**. O Operador segue
ciclo documentado em `docs/RETENCAO-LGPD.md`:

1. **Suspensão** — a empresa passa a `suspended`; sessões ativas são revogadas, o login é
   bloqueado e **nenhum dado é apagado**;
2. **Janela de exportação** — o Controlador obtém uma exportação completa (ZIP com
   manifesto, tabelas da empresa e anexos), somente-leitura, auditada;
3. **Eliminação confirmada** — exclusão definitiva somente por ação explícita de
   administrador de plataforma autorizado, exigindo empresa **suspensa**, prévia de
   contagens de impacto, confirmação de slug e palavra-chave e revalidação do total de
   linhas; a exclusão é feita em lote filtrado por `company_id` (tabelas-filhas, sessões,
   tabelas da empresa e a própria empresa no banco) e, só depois, dos objetos de
   armazenamento da empresa, com auditoria do ato registrada na plataforma. **Não existe
   eliminação automática** por cancelamento, inatividade ou término de contrato;
4. **Backups** — cópias históricas não são reescritas pela eliminação lógica: os dados
   saem por **expiração da rotação datada**
   `[prazo a definir com advogado/contador — sugestão: 90 dias]`.

9.2. Prazos de guarda por tipo de dado (fiscal, contábil, trabalhista, operacional,
auditoria, suporte) são os da matriz de `docs/RETENCAO-LGPD.md`, **pendentes de definição
com advogado/contador** — este DPA não fixa prazo legal por si.

9.3. Finda a vigência, o Operador manterá os dados pelo período de guarda definido e os
eliminará conforme o item 9.1, salvo obrigação legal de conservação.

## Cláusula 10ª — Auditoria, prestação de contas e evidências

10.1. O Operador manterá registros de auditoria escopados por `company_id` e disponibilizará
ao Controlador, mediante solicitação razoável e sem revelar dados de outros clientes, as
informações necessárias para demonstrar conformidade (descritivo das medidas de segurança,
registros de auditoria do próprio Controlador e evidências de testes aplicáveis).

10.2. Auditorias presenciais ou por terceiros nomeados pelo Controlador serão admitidas
com `[prazo de aviso prévio, periodicidade e escopo a definir]`, sem acesso a
infraestrutura de outros clientes, a critério do Operador e com observância de
confidencialidade.

## Cláusula 11ª — Responsabilidade, sanções e reparação

11.1. Cada parte responde pelo descumprimento de suas obrigações legais e contratuais
relativas à proteção de dados, na forma da legislação aplicável (arts. 42–45 da LGPD), na
medida de sua culpa e do dano causado.

11.2. O Operador não responde por atos do Controlador ou de seus usuários (por exemplo,
base legal inadequada, dados inseridos em campo livre ou compartilhados com terceiros sem
autorização).

11.3. `[Cláusula de limitação de responsabilidade, multas e tetos financeiros — definir
com advogado conforme o contrato principal.]`

## Cláusula 12ª — Lei aplicável, foro e disposições finais

12.1. Aplica-se a legislação brasileira, em especial a Lei nº 13.709/2018 (LGPD).

12.2. Foro: `[cidade/UF a combinar]`.

12.3. Em caso de conflito entre este DPA e o contrato principal quanto ao tratamento de
dados pessoais, prevalece este DPA; quanto aos demais temas comerciais, prevalece o
contrato principal.

12.4. Alterações deste DPA exigem aditivo escrito assinado por ambas as partes,
observada a Cláusula 7ª para suboperadores.

12.5. As partes assinam em via eletrônica ou física, na data indicada no preâmbulo.

| Controlador | Operador |
|---|---|
| Nome: `[NOME]` | Nome: `[NOME]` |
| Cargo: `[CARGO]` | Cargo: `[CARGO]` |
| Assinatura: ____________________ | Assinatura: ____________________ |
| Data: ____/____/______ | Data: ____/____/______ |

---

## Anexo I — Estrutura de tratamento por módulo do Facil

O Controlador preenche a coluna **Base legal** com a hipótese aplicável a cada módulo
(exemplos entre colchetes; a definição é do Controlador, nunca deste modelo). Prazos de
retenção ficam `[a validar com advogado/contador]` em conformidade com
`docs/RETENCAO-LGPD.md`.

| Módulo | Finalidade | Categorias de titulares | Dados pessoais tratados | Base legal indicada pelo Controlador | Prazo de retenção |
|---|---|---|---|---|---|
| Chamados e Ordens de Serviço | Registrar solicitações, planejar e executar ordens, checklist, evidências e histórico | Usuários do cliente, solicitantes, responsáveis técnicos, terceiros citados | Nome, e-mail, vínculo/cargo/setor, matrícula, telefone, foto/evidência, comentários, histórico de ações | `[ex.: execução de contrato / legítimo interesse / cumprimento de obrigação legal — definir]` | `[a validar]` |
| Compras, Estoque, Consumo e Inventário | Solicitar, cotar, adjudicar, receber e movimentar materiais; registrar consumo e contagens | Usuários solicitantes/aprovadores, responsáveis de compras e estoque, recebedores, fornecedores (pessoas físicas) | Nome, e-mail, cargo/setor, matrícula, dados de aprovação e recebimento, registros de movimentação | `[ex.: execução de contrato / obrigação legal fiscal-contábil — definir]` | `[a validar]` |
| Patrimônio (Ativos) | Cadastrar, movimentar, manter e responsabilizar ativos | Usuários responsáveis/custódios, fornecedores | Nome, cargo/setor, matrícula, vínculo com ativo, termos/histórico de movimentação | `[ex.: execução de contrato / legítimo interesse — definir]` | `[a validar]` |
| Usuários, Acesso e Auditoria | Autenticar, autorizar por perfil/permissão e registrar trilha de auditoria | Usuários cadastrados (colaboradores do Controlador) | Nome, e-mail, hash de senha (nunca texto puro), perfis/permissões, logins, endereço IP e agente do navegador em auditoria, sessões | `[ex.: execução de contrato / cumprimento de obrigação legal de segurança — definir]` | `[a validar]` |
| Conformidade LGPD | Registrar bases legais, operações de tratamento, titulares, consentimentos, encarregado (DPO), solicitações de titulares, medidas de segurança e incidentes | Titulares de dados, encarregado, responsáveis e usuários do Controlador | Nome, contato, dados de consentimento e revogação, histórico de solicitações, registros de medidas e incidentes | `[ex.: cumprimento de obrigação legal (LGPD) — definir]` | `[a validar]` |
| Suporte e Comunicação | Atender solicitações de suporte, enviar notificações e e-mails transacionais | Solicitantes de suporte, usuários do cliente, contatos informados | Nome, e-mail, telefone, setor/matrícula informados, mensagens e anexos, registro de envio de e-mail | `[ex.: execução de contrato / legítimo interesse — definir]` | `[a validar]` |

**Observações do Anexo I:**
- Campos livres (comentários, descrições, anexos e campos de intake público) podem conter
  dados pessoais inseridos pelo Controlador; o Controlador deve orientar seus usuários a
  não inserir dados sensíveis ou excessivos.
- A exportação completa (ZIP) e a eliminação definitiva cobrem todas as tabelas com
  `company_id`, tabelas-filhas e anexos (D1 e R2), conforme `docs/RETENCAO-LGPD.md`.
- Os prazos definitivos por categoria (fiscal/contábil/trabalhista/operacional/auditoria/
  suporte/backups) devem ser preenchidos com advogado e contador antes do uso comercial.

---

## Anexo II — Suboperadores

| Suboperador | Serviço | Finalidade | Local/região | Mecanismo de proteção |
|---|---|---|---|---|
| Cloudflare, Inc. | Workers (execução), D1 (banco SQL), R2 (objetos/anexos e mídia) | Hospedagem, execução da aplicação, armazenamento de dados e anexos do serviço | `[confirmar região/colocação — hoje ENAM indicado na infraestrutura de produção]` | Contrato/DPA com o fornecedor + controles técnicos do Operador (isolamento por `company_id`, TLS, objetos privados, acesso excepcional auditado) |
| Google (Gmail SMTP) | Envio de e-mails transacionais (quando ativado pelo Controlador nas configurações de e-mail) | Notificações e mensagens do sistema | `[confirmar região]` | Configuração feita pelo próprio Controlador com credenciais de aplicação próprias; tráfego por TLS |
| ServiceNow / NetSuite (integração opcional) | Integração configurada pelo Controlador (intake/outbox) | Troca de dados habilitada pelo Controlador com seu próprio sistema | `[definir conforme integração contratada pelo Controlador]` | Desativada por padrão; chaves/URLs inseridas pelo Controlador ou sob sua instrução |

**Notas:**
- Acréscimos ou substituições seguem a Cláusula 7ª (aviso prévio e oposição fundamentada).
- O Operador mantém a lista atualizada e a comunica ao Controlador a cada alteração.
- Atualizado em: 30/12/2026 — `[revisar antes da assinatura comercial]`.
