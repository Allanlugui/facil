# Retenção, exportação e eliminação de dados (LGPD) — Facil

> Documento operacional e de planejamento das releases **0.28.0 (Fase F6)** e
> **0.29.0 (eliminação definitiva implementada)**.
> **Não é parecer jurídico.** Os prazos abaixo são **propostas a validar com
> advogado/contador** antes do lançamento comercial. A referência legal foi
> consultada na cópia local do acervo JURBR (Lei nº 13.709/2018, snapshot de
> **2026-10-21**); **vigência e redação atual não certificadas** — confirmar em
> fonte oficial.

## 1. Papéis

| Papel | Quem é | Base |
|---|---|---|
| **Controlador** | Empresa cliente do Facil | art. 5º, VI |
| **Operador** | Titular do Facil (hospedagem e operação) | art. 5º, VII |
| **Sub-operadores** | Cloudflare (Workers, D1, R2) | listar no contrato/DPA |

O contrato/DPA com cada empresa cliente deve trazer instruções documentadas do
controlador, confidencialidade e a lista de sub-operadores. Ver
`memory/PLANO-SAAS.md` §7.

## 2. Matriz de retenção (prazos **a validar** com advogado/contador)

Cada linha deve ser confirmada por profissional habilitado antes do lançamento
comercial. A coluna "Proposta" é ponto de partida de planejamento, **não**
prazo legal certificado.

| Categoria | Tabelas / dados | Finalidade | Proposta de prazo após o desligamento | Observação |
|---|---|---|---|---|
| Operacional | `tickets`, `work_orders`, `assets`, `stock`, `movements`, `consumption_*`, `inventories`, `products`, `suppliers`, `locations`, `units`, `purchase_*` | Execução dos serviços contratados | Janela de exportação + eliminação (ver §3) | Dado do controlador; eliminar ao fim da finalidade (art. 15) |
| Cadastro e acesso | `users` (sem credenciais na exportação), `roles`, `role_permissions`, `user_location_scopes` | Autenticação e autorização | Igual ao operacional | `sessions` são efêmeras |
| Fiscal / contábil / compras | `purchase_orders`, `purchase_receipts`, `purchase_awards`, `suppliers`, `payment_methods` | Comprovação fiscal e contábil | **A validar** (obrigações fiscais costumam exigir anos de guarda — art. 16) | Pode exigir retenção maior que o restante |
| Auditoria | `audit_log` | Segurança, responsabilização (art. 6º, X) | **A validar** (proposta inicial: 5 anos) | Não guardar indefinidamente |
| LGPD | `legal_bases`, `consents`, `data_subjects`, `data_subject_requests`, `data_processing_operations`, `data_protection_officers`, `security_measures`, `security_incidents` | Registro de conformidade do controlador (arts. 7º, 8º, 18, 37, 41, 46, 48) | **A validar** | Exportados integralmente ao cliente |
| Anexos | `attachments` (D1) e objetos R2 `t/{company_id}/...` | Evidências, documentos, marca | Junto com o dado pai | Exportados em binário (ver §4) |
| Comunicação | `email_outbox`, `integration_outbox`, `notifications` | Envio e integração | Igual ao operacional | Contêm corpo de e-mail; tratar como dado pessoal |
| Suporte | `support_requests`, `support_messages`, `support_articles` | Atendimento | **A validar** (proposta: 2 anos) | Pedido público cai na empresa padrão |
| Configurações | `settings` | Funcionamento do tenant | Igual ao operacional | Segredos saem redigidos (§4) |
| Backups | Cópia D1/R2 | Recuperação de desastre | **A validar** (proposta: rotação de 90 dias) | Expiração por rotação, nunca por edição retroativa (§3) |

## 3. Ciclo de vida da empresa cliente

```text
active ──► suspended ──► janela de exportação ──► eliminação ──► backups expiram pela rotação
```

1. **`active` → `suspended`** — `PATCH /api/platform/companies/:id/status`
   (conta de plataforma; `status: "suspended"`).
   - `companies.status = 'suspended'`; sessões ativas da empresa são
     **revogadas** (`DELETE FROM sessions ... WHERE company_id`).
   - Login com senha correta passa a responder **403** (`FORBIDDEN`, mensagem
     de empresa suspensa) e grava auditoria `auth/login_company_suspended`; a
     checagem ocorre **após** validar a senha para não revelar existência de
     conta. Senha errada continua **401**.
   - Sessões guardadas pelo cliente passam a receber **401** (`resolveUser`
     bloqueia empresa suspensa, exceto a conta de plataforma).
   - **Nenhum dado é apagado ou alterado.**
   - A empresa de plataforma (`cmp_platform`) não pode ser suspensa (400).
   - Auditoria: `platform/company.suspend` na empresa de plataforma.
2. **Reativação** — mesmo endpoint com `status: "active"` (`company.resume`).
   O acesso volta; as sessões antigas continuam invalidadas.
3. **Janela de exportação** — a empresa cliente baixa tudo pelo super-admin da
   plataforma (ver §4 e §5). Exportação é somente-leitura.
4. **Eliminação — IMPLEMENTADA na 0.29.0** (§5.2): `DELETE
   /api/platform/companies/:id`, sempre depois de `suspended` e de uma prévia
   de impacto (`GET /api/platform/companies/:id/deletion-preview`).
   - exclusão **somente por ação explícita do super-admin**, nunca automática;
   - prévia de impacto com contagens por tabela (43 tabelas com `company_id`
     + 16 filhas + `sessions`) e objetos R2;
   - confirmação explícita: slug da empresa + frase `ELIMINAR` + total de
     linhas da prévia reconferido no servidor;
   - `DELETE` sempre filtrado por `company_id` (43 tabelas + 16 filhas, na
     ordem das chaves estrangeiras; `sessions`; anexos D1 e objetos R2
     `t/{company_id}/` + chaves de anexos legadas da própria empresa);
   - auditoria do ato (`company.delete`) na empresa de plataforma.
5. **Backups** — a eliminação lógica não reescreve cópias históricas: o dado
   purgado sai dos backups por **expiração da rotação** (prazo a definir). O
   restore foi testado em 26/12/2026 (`memory/PLANO-SAAS.md` §8.4).

## 4. Exportação completa da empresa (`GET /api/platform/companies/:id/export`)

Gera um ZIP (método *stored*, sem compressão) com:

- `manifest.json` — produto, data/hora, identificação da empresa (id, slug,
  nome, status, plano), `tableCounts` por tabela, contagem de anexos/objetos R2
  e a lista de exclusões;
- `data/<tabela>.json` — uma entrada para cada uma das **43 tabelas com
  `company_id`** e das **16 tabelas-filhas** (sem `company_id`, alcançadas pelo
  pai: `asset_movements`, `consumption_items`, `department_managers`,
  `inventory_counts`, `inventory_items`, `notifications`,
  `purchase_order_items`, `purchase_quote_items`, `purchase_receipt_items`,
  `purchase_request_items`, `role_permissions`, `support_messages`,
  `ticket_comments`, `user_location_scopes`, `work_order_checklist_items`,
  `work_order_events`);
- `attachments/<id>-<nome>` — binário de cada anexo da empresa (D1 ou R2);
- `r2/<chave>` — demais objetos do tenant no bucket (prefixo
  `t/{company_id}/`: branding, por exemplo), excluindo os já incluídos como
  anexo.

Cabeçalhos da resposta: `application/zip`,
`content-disposition: attachment; filename="facil-export-<slug>-<AAAA-MM-DD>.zip"`,
`cache-control: private, no-store`.

### 4.1 Exclusões deliberadas da exportação

| Excluído | Motivo |
|---|---|
| Tabela `sessions` | Credenciais efêmeras de sessão |
| `users.password_hash`, `password_salt`, `password_iterations` | Não exportar credenciais; o usuário redefine a senha em novo ambiente |
| Tabelas globais `permissions`, `companies`, `d1_migrations` | Referência/plataforma, não pertencem ao tenant |
| `attachments.content` (coluna) | O binário vai em `attachments/<id>-<nome>` |
| `settings.value` das chaves marcadas como `secret` no catálogo (`mail.api_key`, `mail.gmail_app_password`, `mail.relay_secret`, `captcha.secret_key`) | Segredo não sai no arquivo; a linha sai com `value: ""` e `redacted: true` |

As tabelas-filhas entram pela subconsulta do pai; nunca há `JOIN` solto nem
linha de outra empresa. O teste automatizado `tests/33-company-lifecycle.spec.ts`
prova contagem contra o banco, isolamento entre duas empresas, presença dos
binários, ausência de credenciais/segredos e auditoria.

## 5. Exceção à regra "plataforma não lê dados de tenant"

Pela D-84, a conta de plataforma (`is_platform_admin`) não acessa dados de
empresa cliente. A exportação é a **única exceção**:

- rota restrita a `requirePlatformAdmin`;
- **somente-leitura** (não altera nem apaga nada);
- acionada pelo super-admin no ciclo de desligamento (não é acesso de
  navegação/consulta do dia a dia);
- auditada em `audit_log` (`module = platform`, `action = company.export`,
  com slug, número de tabelas, anexos, objetos R2 e tamanho em bytes),
  gravada na empresa de plataforma;
- restrita a uma única empresa por chamada; a empresa de plataforma não é
  exportável (400); tenant comum recebe 403 e o acesso é auditado
  (`platform_access_denied`).

### 5.1 Não coberto nesta release

- Exportação solicitada pelo próprio cliente (hoje apenas o super-admin
  dispara a rota) — backoffice.
- Rotação automática de backups (a eliminação lógica não reescreve cópias
  históricas; elas expiram pela rotação, prazo a definir).
- Retenção automática por prazo (job que expira dados vencidos) — não existe.
- Revisão jurídica independente dos prazos e do conteúdo deste documento.

### 5.2 Eliminação definitiva de uma empresa (0.29.0)

Segunda exceção documentada à D-84, restrita a `requirePlatformAdmin` e
somente destrutiva por ato explícito do super-admin (nunca automática):

- **`GET /api/platform/companies/:id/deletion-preview`** (somente-leitura):
  devolve `company`, `tableCounts` (43 tabelas com `company_id` + 16 filhas +
  `sessions`), `totalRows`, `attachmentCount`, `r2ObjectCount` (objetos de
  `t/{company_id}/` + `r2_key` de anexos da empresa, sem duplicar; não baixa
  binários) e `generatedAt`. Empresa inexistente 404; `cmp_platform` 400.
- **`DELETE /api/platform/companies/:id`** com corpo
  `{ confirmSlug, expectedTotalRows, confirmPhrase: "ELIMINAR" }`. Guardas em
  ordem, sem apagar nada antes de todas passarem: empresa existe (404) e não é
  `cmp_platform` (400); `companies.status = 'suspended'` (409 — o rito
  `active -> suspended -> exportação -> eliminação` é obrigatório);
  `confirmSlug` = slug da empresa e frase exata `ELIMINAR` (400); total de
  linhas recalculado no servidor igual a `expectedTotalRows` (409 com
  `currentTotalRows`, nada apagado).
- Execução: chaves R2 coletadas antes (prefixo `t/{company_id}/` + `r2_key` de
  anexos R2 da própria empresa); D1 apagado num único batch atômico com as
  **mesmas listas da exportação** (`COMPANY_TABLES`/`CHILD_TABLES` de
  `company-export.ts`): 16 filhas -> `sessions` -> 43 tabelas com `company_id`
  em ordem segura de FKs -> `companies`; depois o R2 é apagado em lotes
  (falha de R2 não desfaz o D1 já comitado e é contada em `r2Failed`);
  auditoria `company.delete` gravada na empresa de plataforma (`cmp_platform`)
  com `before` (slug, nome, `totalRows`, `tableCounts`) e `after` (`deleted`,
  `r2Deleted`, `r2Failed`). Resposta 200:
  `{ deleted: true, company, deletedRows, r2Deleted, r2Failed }`.
- Prova automatizada: `tests/34-company-deletion.spec.ts` (empresa provisionada
  com chamado/OS/comentário/produto/movimento/anexos D1+R2/branding/DPO,
  contagens da prévia conferidas contra o banco, tabelas e R2 zerados, empresa
  padrão intacta, auditoria, re-provisão do mesmo slug).

## 6. Referências

- `memory/PLANO-SAAS.md` §7 (papéis, princípios, itens de conformidade) e §8
  (retenção, eliminação, proteção contra perda).
- `src/worker/company-export.ts`, `src/worker/company-delete.ts`,
  `src/worker/zip.ts`, `src/worker/routes/platform.ts`,
  `src/worker/routes/auth.ts`, `src/worker/auth.ts`.
- `tests/34-company-deletion.spec.ts`, `tests/33-company-lifecycle.spec.ts`,
  `tests/30-tenant-isolation.spec.ts`,
  `tests/31-platform-provisioning.spec.ts`.
- `docs/RIPD-MODELO.md` (modelo de relatório de impacto).
