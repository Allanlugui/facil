# RIPD — Modelo de Relatório de Impacto à Proteção de Dados Pessoais

> **Estrutura-modelo sem dados.** Este arquivo é um roteiro para a empresa
> **controladora** (empresa cliente do Facil) ou para o **operador** (titular do
> Facil) elaborar o seu RIPD, conforme arts. 5º, XVII, 10 e 38 da Lei nº
> 13.709/2018 (LGPD). Não contém dados de nenhum titular nem conclusão
> jurídica. Preencher cada campo entre `[colchetes]`; **revisão jurídica
> independente obrigatória** antes de usar como documento oficial.
>
> Referência consultada na cópia local JURBR (snapshot de **2026-10-21**):
> vigência e redação atual **não certificadas** — confirmar em fonte oficial.
> Documento de planejamento, alinhado a `docs/RETENCAO-LGPD.md`.

## 1. Identificação

| Campo | Conteúdo |
|---|---|
| Versão do RIPD | `[versão]` |
| Data de elaboração | `[AAAA-MM-DD]` |
| Responsável pela elaboração | `[nome, cargo]` |
| Controlador | `[razão social, CNPJ, endereço]` |
| Operador | `[razão social, CNPJ, endereço]` |
| Encarregado (DPO) do controlador | `[nome, contato]` |
| Encarregado (DPO) do operador | `[nome, contato]` |
| Sistemas abrangidos | Facil (web + app Android) |

## 2. Descrição do tratamento

| Campo | Conteúdo |
|---|---|
| Natureza do tratamento | `[ex.: gestão de facilities: chamados, ordens de serviço, patrimônio, estoque, compras]` |
| Contexto e finalidade | `[por que o dado é tratado]` |
| Tipos de dados pessoais | `[identificação, contato, localização/registro de trabalho, imagens de anexos, ...]` |
| Categorias de titulares | `[empregados do controlador, prestadores, visitantes, ...]` |
| Dados sensíveis (art. 5º, II) | `[sim/não — quais e base legal do art. 11]` |
| Dados de crianças/adolescentes | `[sim/não — art. 14]` |
| Volume estimado | `[registros/titulares]` |
| Origem dos dados | `[coleta no cadastro, upload manual, integrações]` |
| Período de tratamento | `[contínuo/eventual]` |

## 3. Bases legais e princípios (arts. 6º, 7º, 8º, 11)

| Finalidade | Base legal | Justificativa da necessidade/minimização |
|---|---|---|
| `[finalidade 1]` | `[art. 7º, II — execução de contrato etc.]` | `[por que o dado é necessário e não outro]` |
| `[finalidade 2]` | `[base]` | `[justificativa]` |

Confirmar: finalidade, adequação, necessidade, transparência, segurança,
prevenção, não discriminação e responsabilização.

## 4. Fluxo de dados e sub-operadores

| Etapa | Onde | Encarregado | Medida |
|---|---|---|---|
| Coleta | `[tela/API/integração]` | controlador | validação no servidor (allowlist) |
| Armazenamento | Cloudflare D1 / R2 | operador | isolamento por `company_id` em todas as tabelas; R2 em `t/{company_id}/` |
| Acesso | Web (sessão) e app (Bearer) | controlador | tenant derivado da sessão; 404 entre empresas |
| Backups | `[local/política]` | `[quem]` | `[criptografia/rotação]` |

Sub-operadores (listar todos): Cloudflare, Inc. (Workers, D1, R2),
`[outros — e-mail, captcha, etc.]`. Registrar aTransferência internacional e
sua base (arts. 33–36) quando aplicável.

## 5. Retenção e eliminação

| Categoria | Prazo | Fundamento | Destino ao final |
|---|---|---|---|
| Dados operacionais | `[prazo a validar com advogado/contador]` | art. 15 | eliminação |
| Dados fiscais/contábeis | `[prazo a validar]` | art. 16 | eliminação após guarda |
| Auditoria | `[prazo a validar]` | art. 6º, X | eliminação |
| Backups | `[rotação a validar]` | segurança/recuperação | expiração da rotação |
| Anexos | igual ao dado pai | — | eliminação do binário |

Fluxo de desligamento: `active → suspended → exportação → eliminação → backups
expiram pela rotação`. Detalhe em `docs/RETENCAO-LGPD.md`.

## 6. Segurança e medidas técnicas (arts. 46–49)

- Autenticação e autorização no servidor; sessão por cookie httpOnly/sameSite
  (web) ou Bearer (app); perfis e permissões vindos do banco.
- Isolamento multi-tenant obrigatório: `company_id` NOT NULL em todas as
  tabelas do tenant, filtro pela sessão em toda consulta, anexos R2 com prefixo
  por empresa.
- Senhas com PBKDF2 (hash + salt + iterações), nunca em texto puro nem em
  exportação.
- Auditoria de acessos e negativas de permissão; exportação de desligamento
  auditada (`company.export`) e somente-leitura.
- Segredos em `settings` marcados como `secret` não saem na exportação.
- Inventário de criptografia e plano pós-quântico: consultar `memory/` do
  projeto e as regras globais.
- `[medidas organizacionais: treinamento, controle de acesso interno, ...]`

## 7. Direitos dos titulares (arts. 18–20)

| Direito | Como o controlador atende no Facil |
|---|---|
| Acesso / confirmação | módulo LGPD do tenant (`data_subjects`, `data_subject_requests`) |
| Correção | telas de cadastro / registro administrativo |
| Eliminação | módulo LGPD + procedimento interno do controlador |
| Portabilidade | exportação completa da empresa pelo operador (desligamento) |
| Informação sobre compartilhamento | seção 4 deste RIPD |

Fluxo interno para requisições: `[quem recebe, prazo de resposta, registro]`.

## 8. Incidentes de segurança (arts. 48–49)

- Registro de incidentes no módulo `security_incidents` do tenant.
- Critério de comunicação à ANPD e aos titulares: `[definir critério e prazos]`.
- Responsáveis por contenção, investigação e comunicação: `[nomes/cargos]`.

## 9. Avaliação de riscos

| Risco | Probabilidade | Impacto | Nível | Medida de mitigação | Residual |
|---|---|---|---|---|---|
| Acesso cruzado entre empresas | `[P/M/G]` | `[P/M/G]` | `[P/M/G]` | isolamento por `company_id` + testes multi-tenant + 404 entre tenants | `[nível]` |
| Vazamento de credenciais | `[nível]` | `[nível]` | `[nível]` | hash adaptativo, sessão revogável, auditoria | `[nível]` |
| Exportação indevida no desligamento | `[nível]` | `[nível]` | `[nível]` | rota restrita à plataforma, somente-leitura, auditoria | `[nível]` |
| Retenção além do necessário | `[nível]` | `[nível]` | `[nível]` | matriz de retenção + eliminação (F7) | `[nível]` |
| `[risco adicional]` | | | | | |

## 10. Conclusão e plano de ação

| Ação | Responsável | Prazo | Status |
|---|---|---|---|
| Validar prazos de retenção com advogado/contador | `[nome]` | `[data]` | `[ ]` |
| Implementar eliminação definitiva (F7) | operador | `[data]` | `[ ]` |
| Definir rotação de backups | operador | `[data]` | `[ ]` |
| Revisar bases legais por finalidade | controlador | `[data]` | `[ ]` |

Declaração de aprovação: `[nome/cargo/data/assinatura]`.

## 11. Revisão

| Versão | Data | Autor | Alteração |
|---|---|---|---|
| `[v1]` | `[data]` | `[nome]` | Emissão |
|  |  |  |  |

Revisar, no mínimo, a cada `[prazo]`, após mudança relevante de escopo, de
tecnologia ou de sócio/sub-operador, e após incidente de segurança.
