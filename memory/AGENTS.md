# AGENTS - Regras Especificas: Facil

## Ordem de leitura obrigatoria

1. `D:\dev\memory\regras-agente.md`
2. `D:\dev\memory\padroes-codigo.md`
3. `D:\dev\memory\SUBCONSCIENTE.md`
4. `memory/AGENTS.md`
5. `memory/INDEX.md`
6. `memory/STATUS.md`
7. `memory/TODO.md`
8. `D:\dev\memory\Facil\INDEX.md`

## Hierarquia

Regras globais do ambiente.

Subconsciente Universal.

Regras especificas deste projeto.

Planejamento oficial deste projeto.

## Camadas

Memoria local = continuidade operacional.

Conhecimento global = conhecimento reutilizavel.

Subconsciente = indice de descoberta.

Serena = memoria contextual nativa do agente.

## Regra de Memoria

Atualizar a memoria automaticamente apos analises, planejamentos,
implementacoes, correcoes, decisoes e validacoes relevantes.

Extrair conhecimento reutilizavel para o cerebro global.

Nao tratar o cerebro global como espelho da memoria local.

## Regra permanente: Painel Plataforma é DESKTOP-ONLY, para PC (2026-12-30, D-99)

Reforço crítico do titular, palavra dele: o Painel de gestão do SaaS
(`FacilPainel`, https://facil-painel.cf-pilot-disposable.workers.dev) **não vai
ser acessado por telefone**. Ele testou pelo celular justamente para conferir
se a regra seria seguida.

- **PROIBIDO** adaptar, otimizar ou moldar o Painel para dispositivo mobile:
  sem layout mobile, sem menu mobile, sem texto/instrução assumindo acesso por
  celular, sem "toque em", sem fluxo guiado para telefone.
- Toda orientação, texto de UI e desenvolvimento futuro assume **uso no PC**.
- Única exceção inerente: mencionar "celular" apenas como **aplicativo
  autenticador** (Google Authenticator vive no telefone por natureza do TOTP) —
  o Painel segue aberto no PC, o QR é lido pelo app do celular. Isso não é
  acesso ao painel por telefone.
- Acessos pontuais do titular por celular são teste dele, nunca direção de
  produto. Se ele acessar por celular e algo não for confortável, **não**
  "corrigir para mobile": lembrar que a ferramenta é para PC.
- Se algum texto/tela do Painel já assumir uso por celular, corrigir para
  redação desktop-first (não é mudança de escopo, é cumprir esta regra).

## Regra permanente: limpeza é só de DADOS, nunca de UI (2026-12-30)

Correção de escopo do titular (D-93) após a 0.31.0:

- Pedidos de limpeza, wipe, reset, "apagar dados da empresa", "limpar configurações/campos" significam **exclusivamente apagar/zerar registros e valores no banco/R2** nos campos/tabelas explicitamente indicados.
- **PROIBIDO** remover, esconder, comentar ou ocultar campos, labels, seções, abas, cartões, módulos, links de menu, rotas ou permissões da interface (ou alterar telas para ficar "mais enxuta" por interpretação própria), salvo quando o titular disser EXPLICITAMENTE e literalmente "remova o campo/cartão/menu da tela" (e ainda assim, confirmar listando exatamente o que sai da UI antes).
- Na dúvida entre "limpar valor" e "remover campo": assumir sempre limpar apenas o valor/dado e perguntar se restar ambiguidade — nunca remover UI por conta própria.

## Execucao Autonoma Continua

Apos validar uma sub tarefa, consultar o proximo item de TODO
e continuar a execucao sem pausas intermediarias.

Encerrar somente ao concluir a fase, encontrar bloqueio critico
ou chegar a uma decisao arquitetural que exija revisao humana.

## Regra de publicacao (decidida em 22/10/2026)

Toda alteracao de produto (codigo, schema, configuracao ou documentacao
funcional) deve ser publicada para conferencia, sem parar no commit local:

1. Subir a versao SemVer em `package.json`, `package-lock.json`, README,
   CHANGELOG e `docs/VERSIONAMENTO.md` (patch/minor conforme o caso).
2. Rodar `npm run check` e `npm run build`.
3. Aplicar migrations remotas pendentes com `npm run db:migrate:remote`.
4. Publicar com `npm run deploy`.
5. Conferir `https://facil.cf-pilot-disposable.workers.dev/build-info.json`
   com a versao nova e abrir a aplicacao para validacao visual.
6. Commitar os artefatos assinados (`SIGNATURE.json`, `build-info.json`,
   `build-info.generated.ts`), enviar `main` e criar/enviar a tag `vX.Y.Z`.

Memoria operacional (`memory/`) nao exige nova versao nem deploy.
