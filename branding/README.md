# Identidade visual — depósito de imagens

> **Origem atual (28/12/2026): identidade do produto Facil.** A fonte oficial do
> novo símbolo está em `D:\identidade-facil\` (só leitura; arquivo
> `facil-simbolo-icon-fundo-transparente.png`). Os processados da marca Facil
> (mesmos nomes de arquivo) foram gerados a partir dela e aplicados em
> `src/client/public/branding/` na release 0.27.0 — ver `docs/IDENTIDADE-FACIL.md`.
>
> Os arquivos desta pasta (`logo.png`, `logo-escuro.png`, `logo.svg`, `marca.png`,
> `capa.jpg`, `login-fundo.jpg`, `splash.png`, `image.webp`) são os **originais da
> marca CorpServices**, preservados sem edição. A marca CorpServices deixou de
> ser o padrão do produto e passa a valer como **identidade do tenant-piloto
> `corpservices`** (personalizável via Configurações › Geral › Identidade Visual,
> F4). Para os demais tenants o padrão é a marca Facil.

Solte aqui as imagens originais, soltas na pasta, com qualquer nome. O agente
identifica, corta, redimensiona, otimiza, renomeia e coloca cada uma no lugar
certo do sistema. Os arquivos desta pasta são a **fonte** — nada aqui é editado
ou apagado.

## O que enviar (nomes sugeridos são bem-vindos, mas opcionais)

| # | Imagem | Nome sugerido | Formato ideal | Onde vai aparecer |
|---|--------|---------------|---------------|-------------------|
| 1 | Logo principal (fundo claro) | `logo.png` ou `logo.svg` | PNG com fundo transparente ou SVG; altura ≥ 400 px | Menu lateral + tela de login |
| 2 | Logo para fundo escuro | `logo-escuro.png` | Idem, versão clara (para o tema Noturno) | Menu lateral no tema escuro |
| 3 | Símbolo (só o ícone, sem texto) | `marca.png` | Quadrado, ≥ 512×512 | Favicon, aba do navegador, app no celular |
| 4 | Papel de parede do login | `login-fundo.jpg` | ≥ 1920×1080 (uma versão vertical opcional para celular) | Fundo da tela de login |
| 5 | Imagem de abertura | `splash.png` | 1080×1080 ou maior, ou 1920×1080 | Tela "carregando o sistema" |
| 6 | Capas | `capa-*.jpg` | ≥ 1920 px de largura | Faixas de topo das telas (conforme combinado) |

## Regras práticas

- Pode mandar grande e sem compressão (até ~20 MB por arquivo) — a otimização é por nossa conta.
- Evite texto embutido na imagem: o texto entra pelo sistema, por cima da imagem.
- Fundo transparente é melhor que fundo branco (funciona nos 5 temas).
- Sem logo definitivo? Começamos com o que tiver; trocar depois é só substituir o arquivo.
- Aceito também SVG de conjunto de ícones, se quiser personalizar os ícones internos.

## O que acontece com os arquivos

1. A cópia processada vive em `src/client/public/branding/` — entra no build junto com o sistema.
2. Nada vai para a internet: tudo continua local até autorização explícita de deploy.

## O que foi gerado a partir dos originais CorpServices (19/10/2026 — histórico)

> Substituídos em `src/client/public/branding/` pela marca Facil em 28/12/2026
> (release 0.27.0). Ficam aqui como registro da marca do tenant-piloto.

| Original (aqui) | Processado (em `src/client/public/branding/`) | Como foi feito |
|---|---|---|
| `logo.png` (2752×1536, fundo branco) | `logo.webp` e `logo-dark.webp` (1200×580, com transparência) | Geometria do círculo medida no original e extração **pixel a pixel em canvas**: dentro do círculo o pixel é intacto (círculo preto + "Corp" em branco); fora, o branco e o brilho vão a transparente e o cinza do "Services" é preservado. A variante escura é a **inversão** do RGB (círculo branco, "Corp" preto). Ver D-37/D-38. |
| `marca.png` (2048×2048) | `favicon.png` (64 px) e `apple-touch-icon.png` (180 px) | Recorte do símbolo **da variante invertida**, sobre fundo `#252525` (a versão transparente some em aba clara). Ver D-38. |
| `capa.jpg` (2752×1536) | `cover.webp` (1920 px) e `cover-mobile.webp` | Pré-corte em faixa com a marca centralizada, para o `object-fit: cover` não cortar o logo em telas largas; a bolinha laranja embutida na arte foi removida por preenchimento do fundo local. Ver D-38. |
| `login-fundo.jpg` (2752×1536) | `login-bg.webp` (1920 px) | Conversão para WebP. |
| `logo.webp` / `logo-dark.webp` (processados) | `logo-mark.webp` e `logo-mark-dark.webp` (240×240) | Recorte quadrado do círculo "Corp" no início de cada variante, com transparência preservada. É o símbolo do menu lateral recolhido (0.15.4). |
| `splash.png` (1536×2752) | — (não usado) | A tela de abertura passou a ser **HTML** (logo + spinner + "Carregando...", com `prefers-reduced-motion`), porque a arte vertical trazia a bolinha embutida. Ver D-38. |

Observação: `logo-escuro.png` **não é mais usado** — o logo do tema escuro é a variante invertida
do próprio `logo.png` (o arquivo original tinha o círculo preto sobre fundo escuro e sumia no
menu Noturno). `logo.svg` também saiu do build; ele continua aqui como original do usuário — e é
ele que manda quando há divergência: o **mestre vetorial não tem a bolinha laranja**; o acento
aparece só nos exports/mockups (D-38).
