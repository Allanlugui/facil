# E-mail da plataforma grátis e autenticado — FreeDNS (afraid.org) + Brevo free

**Objetivo:** os avisos `platform_*` saírem de um domínio autenticado (DKIM + DMARC,
SPF conforme o painel do Brevo) pagando **R$ 0**, sem esperar o eu.org.
Contexto: o titular recusou pagar domínio/provedor e achou o prazo do eu.org inviável;
o Gmail atual segue como ponte até este caminho provar entrega melhor.

**Por que estes dois:**
- **FreeDNS (freedns.afraid.org):** subdomínio instantâneo e grátis sob domínios da
  comunidade, com registros A/CNAME/MX/TXT/SPF gerenciáveis no painel (inclui TXT de
  DKIM/DMARC). Risco conhecido: o domínio-pai é de terceiro e pode ser revogado —
  por isso é experimento paralelo, nunca domínio único sem fallback.
- **Brevo free:** 300 e-mails/dia, autenticação de domínio manual com registros
  próprios, e o nosso código já envia pela API v3 (`PLATFORM_MAIL_PROVIDER=brevo` +
  `PLATFORM_MAIL_API_KEY`). DuckDNS foi eliminada: tem **um** TXT só e nenhum CNAME,
  insuficiente para DKIM+SPF+DMARC juntos.

> O Brevo exige domínio que você controla. Um subdomínio FreeDNS com os registros
> apontados por você conta como controle — mas o Brevo pode recusar domínio de
> redirecionamento/serviço grátis. Se recusar, voltamos ao Gmail sem custo nenhum.

---

## Etapa 1 — Subdomínio grátis no FreeDNS (conta sua)

1. Crie conta em https://freedns.afraid.org com seu e-mail (confirme pelo link).
2. No registro compartilhado, escolha um domínio-pai curto e "limpo" (que soe
   profissional; evite palavras estranhas/genéricas demais) e registre o rótulo
   **`facil`** — o domínio de envio será **`facil.<pai>`**
   (ex.: `facil.algumacoisa.org`). Se `facil` estiver ocupado nesse pai, tente
   `avisos` ou outro pai da lista.
3. Me passe o nome completo escolhido (é informação pública, sem problema):
   `facil.<pai>`

## Etapa 2 — Brevo grátis e autenticação do domínio (conta sua)

1. Crie a conta gratuita em https://www.brevo.com com seu e-mail (confirme o link;
   **não** ative trial pago nem assine plano).
2. **Settings → Senders, Domains, IPs → Domains → Add a domain** → informe
   `facil.<pai>` → **Authenticate → manualmente** ("Authenticate the domain yourself").
3. O Brevo mostra os registros — são 3 grupos:
   - **Brevo code** (TXT): cola o nome/valor exatos no FreeDNS;
   - **DKIM**: ou 1 TXT, ou 2 CNAMEs (os valores que o painel mostrar — copie exatos);
   - **DMARC** (TXT em `_dmarc.<dominio>`): copie o valor do painel.
   Esses valores são **públicos** (chave pública DKIM): pode me colar aqui que eu
   devolvo as linhas prontas no formato do FreeDNS, ou você cola direto no painel do
   FreeDNS (registros do subdomínio `facil.<pai>` e dos seus sub-hósts, ex.:
   `brevo._domainkey.facil`, `_dmarc.facil`).
4. No FreeDNS, crie esses registros (tipos TXT/CNAME conforme o painel do Brevo) e
   volte ao Brevo → **Authenticate this email domain**. Pode levar minutos a horas
   para propagar (até 48h no teto).

## Etapa 3 — Chave e variáveis no Worker `facil`

1. No Brevo: **Settings → SMTP & API → API Keys (v3)** → gerar chave nomeada
   `Facil plataforma` → copie **uma vez** (guarde no cofre; não cole no chat).
2. No Cloudflare, Worker **`facil`** → Settings → Variables and Secrets, ajuste:
   - variáveis: `PLATFORM_MAIL_PROVIDER=brevo`, `PLATFORM_MAIL_ENABLED=true`,
     `PLATFORM_MAIL_FROM=nao-responda@facil.<pai>`,
     `PLATFORM_MAIL_FROM_NAME=Facil Suporte`
   - segredo: `PLATFORM_MAIL_API_KEY` = chave v3 do Brevo
   (substituem os valores `gmail` atuais; reverter é voltar `PLATFORM_MAIL_PROVIDER`
   para `gmail` e reativar `PLATFORM_MAIL_SMTP_PASS` já cadastrado)
3. Teste ponta a ponta: um movimento real no canal de suporte (resposta no Painel)
   gera aviso; eu confiro o `email_outbox` (`pending`→`sent`, sem tocar em conteúdo)
   e **você confere a caixa de entrada vs. spam** nos seus e-mails de teste
   (Gmail e Outlook, se tiver). Só trocamos de vez se a entrega for melhor que o Gmail.

## Cuidados

- **Nunca** colar a chave de API em chat/git/issue — só no campo Secret do Cloudflare.
- Plano grátis do Brevo tem teto diário (300/dia, compartilhado com campanhas):
  nosso volume é de poucos avisos/dia; se um dia passar disso, o Gmail volta como
  contingência em 1 variável.
- Se o dono do domínio-pai revogar o subdomínio, o envio Brevo quebra na hora:
  o fallback é voltar `PLATFORM_MAIL_PROVIDER=gmail` (2 minutos no dashboard).
- Manter DMARC em `p=none` no início (monitoramento); só endurecer após semanas
  de entrega limpa nos relatórios de DMARC.
