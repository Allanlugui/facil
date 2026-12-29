# Identidade Visual do Produto — Facil

> Desenho aprovado pelo titular como especificação (28/12/2026). **Aplicado no web na
> release 0.27.0 (28/12/2026)** e no app Android na 0.4.17; assets gerados a partir de
> `D:\identidade-facil\` e loader/splash conforme preparo v2. Ver seção 6 (estado).

## 1. Conceito

- **Símbolo:** letra **“F” geométrica** formada por trilhos retos com um corte/chave — leitura de
  facilities, operação e serviço técnico. Sem formas orgânicas, sem gradiente chamativo.
- **Wordmark:** “Facil” em caixa baixa com peso forte; descritor discreto “Gestão de Facilities”
  quando houver espaço (menu aberto e login). Nome do produto é **Facil** — “Facil Técnico” é o
  nome do app Android e continua como está no APK.
- **Território:** o produto visto em ferramentas, painéis e uniformes de manutenção — sóbrio,
  técnico, legível em tamanho pequeno (menu recolhido, aba do navegador, ícone do celular).

## 2. Paleta (produto)

| Papel | Cor | Uso |
|---|---|---|
| Primária | `#0f766e` (teal petróleo) | Ações, destaques, símbolo em fundos claros |
| Apoio escuro | slate 800/900 (`#1e293b`/`#0f172a`) | Textos, wordmark, símbolo sobre claro |
| Superfície | branco / cinza muito claro | Fundos |
| Acento raro | laranja (alerta) | **Somente** alertas/estados — nunca na marca |
| Tema noturno | símbolo em claro sobre slate escuro | Variante escura do logo |

A paleta é a mesma família já usada pelos temas do produto (teal `#0f766e` em Clássico/Corporativo);
a identidade formaliza isso como cor oficial do Facil, não como cor de um tenant.

## 3. Entregáveis (arquivos)

Originais em `branding/facil/` (fonte, nunca editados depois de aprovados); processados em
`src/client/public/branding/` mantendo os **mesmos nomes** consumidos hoje
(`logo.webp`, `logo-dark.webp`, `logo-mark.webp`, `logo-mark-dark.webp`, `favicon.png`,
`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`,
`login-bg.webp`, `cover.webp`, `cover-mobile.webp`) para não quebrar rotas nem o fallback da F4:

1. Logo completo claro (transparente) e escuro (transparente).
2. Símbolo isolado (quadrado, para menu recolhido, favicon, PWA e ícone do app).
3. Favicon 32/64, apple-touch 180, ícones PWA 192 e 512 (+ maskable com zona segura).
4. Splash simples do produto (símbolo central sobre fundo slate/teal, sem fotografia).
5. Fundo de login padrão e capa padrão (arte abstrata na paleta, sem texto embutido).
6. Ícone do app Android (foreground monocromático + fundo) em `D:\f\assets\` na troca do APK.

## 4. Regras de uso

- Legibilidade mínima: wordmark nunca em altura menor que ~24 px; símbolo nunca menor que 16 px.
- Contraste: logo escuro + wordmark claro **somente** sobre fundos escuros; nunca sobre foto sem véu.
- Nada de recolorir, rotacionar, adicionar sombra/contorno ou usar o ponto laranja da marca antiga.
- A marca anterior (CorpServices: círculo “Corp” + ponto laranja) **deixa de ser o padrão do
  produto** e passa a valer somente como branding do tenant-piloto `corpservices`, se ele quiser
  mantê-la via Identidade Visual por empresa (F4).

## 5. Aplicação (execução futura, sem redesenho)

1. Substituir os processados em `src/client/public/branding/` pelos novos da marca Facil
   (mesmos nomes) e regenerar ícones PWA a partir do símbolo.
2. Apontar `BRANDING_DEFAULTS` (`src/shared/branding.ts`) para os novos arquivos quando os nomes
   mudarem; se os nomes forem mantidos, nenhuma mudança de código é necessária.
3. Atualizar `branding/README.md` com a nova origem e a nota de que CorpServices é tenant.
4. Mobile: substituir `assets/icon.png` e correlatos pela nova arte na próxima release do app
   (nome/ícone do `app.json` continuam os mesmos; ícone único para todos, decisão já registrada).
5. QA visual: menu aberto/recolhido, login, tema Noturno, PWA instalado e ícone do app —
   conferência do titular antes do deploy.

## 6. Estado

- Especificação aprovada em 28/12/2026 (titular).
- **Aplicado em 28/12/2026:**
  - Web (release 0.27.0): os 12 arquivos processados de `src/client/public/branding/`
    são a marca Facil (origem `D:\identidade-facil\`); `BRANDING_DEFAULTS` manteve os
    mesmos nomes (sem mudança de caminho). Loader/splash `#boot-splash` fora de `#root`
    com o símbolo oficial (`facil-simbolo-loader.png` = derivado web 360 px), sequência
    marca completa → subtítulo some → "acil" engolido → F pulsando com glow `#00ADA2`,
    fundo `#0B192C`, `facilBootDone()` após o primeiro commit, timeout de 12 s com link
    para recarregar e `prefers-reduced-motion` estático (`boot-splash.js` + `index.html`).
  - Mobile (APK 0.4.17 / versionCode 26): `D:\f\assets\` com os assets novos, ícone
    adaptativo `android-icon-foreground.png` + fundo `#0D2030`, loader nativo
    `FacilLoader.tsx` (Image + Animated, sem dependência nova).
- CorpServices permanece como tenant-piloto (originais em `branding/`); para os demais
  tenants o padrão é a marca Facil.
