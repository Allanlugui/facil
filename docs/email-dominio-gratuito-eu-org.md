# Domínio grátis para os e-mails da plataforma (eu.org) — runbook do titular

**Objetivo:** os avisos do canal de suporte da plataforma (`platform_*`) saírem de um
domínio autenticado (SPF+DKIM+DMARC) pagando **R$ 0** — subdomínio gratuito `eu.org`
delegado para um DNS grátis + envio por provedor transacional em plano gratuito
(Resend/Brevo, já suportados pelo código via `PLATFORM_MAIL_PROVIDER`).
Enquanto o pedido não é aprovado, vale o Gmail atual com o conteúdo limpo.

**Custo total: R$ 0.** Registro eu.org sem anuidade; DNS grátis (Hurricane Electric
Free DNS); envio no plano grátis do provedor (milhares de e-mails/mês — nosso volume
hoje é de poucos por dia).

**Honestidades necessárias:**
- A aprovação do eu.org é **manual** (voluntários): leva de dias a meses e pode ser
  negada. Sem prazo prometido.
- Domínio `.eu.org` grátis costuma ser visto com mais suspeita pelos filtros no início —
  a caixa de entrada melhora com o tempo de uso consistente (bom SPF/DKIM/DMARC e
  pouco volume). Nada de garantia de 100%.

---

## Etapa 1 — Criar a zona DNS grátis (antes de pedir o domínio)

1. Crie conta no **Hurricane Electric Free DNS**: https://dns.he.net — *New Account*
   (use um e-mail seu; confirme pelo link que chega).
2. Em **Add Domain**, crie a zona com o nome escolhido (ordem de preferência — use a
   primeira que o formulário do eu.org aceitar na Etapa 2):
   1. `facilsaas.eu.org` ← primeira opção
   2. `getfacil.eu.org`
   3. `gestao-facil.eu.org`
   4. `facilgestao.eu.org`
3. Anote os **nameservers** exibidos (ex.: `ns1.he.net`, `ns2.he.net`, …) — são os que
   vão no formulário do eu.org.
4. Deixe a zona responder: adicione um registro A simples no topo (`@` → `127.0.0.1`)
   só como placeholder (não é site; é só para o verificador do eu.org enxergar a zona).

## Etapa 2 — Pedir o subdomínio no eu.org (dados pessoais só você preenche)

1. Crie sua conta de contato em https://nic.eu.org (botão de registro de domínio/conta)
   com **seu nome, e-mail e endereço** — esses dados são seus, não passe por chat/git.
2. Peça o domínio com: nome da Etapa 1, seu handle de contato e os nameservers da
   Etapa 1. Se o nome estiver ocupado, tente o próximo da lista.
3. Texto de justificativa para colar no formulário (em inglês, honesto e curto):

   > Small Brazilian SaaS (Facil) in early validation phase, unable to pay for a
   > commercial registration right now. The subdomain will be used to authenticate
   > transactional support notification e-mail (SPF/DKIM/DMARC) from a subdomain such
   > as `avisos.<name>.eu.org`, at low volume, with a reputable transactional provider
   > on its free tier. No website hosting, no marketing mail, no address harvesting.
   > DNS will be managed at Hurricane Electric Free DNS and kept up to date.

4. Aguarde o e-mail de validação do eu.org (confira spam). Se for negado, me avise —
   seguimos no Gmail otimizado e tentamos outro nome.

## Etapa 3 — Depois da aprovação: autenticar o envio (eu + você)

Só depois que o eu.org delegar (a zona passa a resolver):

1. Você cria conta grátis no provedor (**Resend** — recomendado; Brevo é a alternativa)
   e adiciona o domínio de envio **`avisos.<seu-nome>.eu.org`**.
2. O provedor mostra os registros exatos (valores únicos da sua conta). Eu te passo a
   lista pronta para colar na zona do HE:
   - 3× CNAME de DKIM (`resend._domainkey.<sub>`, `resend1._domainkey.<sub>`, `resend2._domainkey.<sub>`)
   - TXT de SPF no subdomínio (`v=spf1 include:_spf.resend.com ~all`)
   - MX do subdomínio (valor exato do painel do provedor)
   - DMARC: TXT `_dmarc.avisos.<nome>` = `v=DMARC1; p=none; rua=mailto:<seu-gmail>; fo=1`
     (começamos em modo monitoramento `p=none`; endurecemos depois da entrega limpa)
3. Verificado no provedor, você cadastra no Worker `facil` (Cloudflare → Settings →
   Variables and Secrets), substituindo os valores `gmail` atuais:
   - `PLATFORM_MAIL_ENABLED=true` (variável)
   - `PLATFORM_MAIL_PROVIDER=resend` (variável; ou `brevo`)
   - `PLATFORM_MAIL_FROM=avisos.<seu-nome>.eu.org` (variável)
   - `PLATFORM_MAIL_FROM_NAME=Facil Suporte` (variável, opcional)
   - `PLATFORM_MAIL_API_KEY` = chave do provedor (**segredo**, nunca texto simples)
4. Eu confirmo a entrega: disparo de teste pelo canal de suporte e leitura do
   `email_outbox` (kinds `platform_*` de `pending`→`sent`, sem tocar no conteúdo).

## O que NÃO fazer

- Não colocar senha/valor de segredo em chat, issue ou git — só nos campos do painel.
- Não apontar o subdomínio para site público nem usar para mala direta/marketing:
  é **só** para avisos transacionais de suporte (manter a reputação limpa).
- Não apagar os registros SPF/DKIM/DMARC depois de verificados.
- Enquanto o eu.org não aprova, **não trocar** o `PLATFORM_MAIL_PROVIDER=gmail` atual.
