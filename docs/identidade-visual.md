# Identidade visual

**Conceito (v2):** o *ponto de chegada* — marcador de localização vazado, com
uma caixa isométrica no centro e um anel amarelo em órbita que passa por trás e
pela frente do marcador. Escrita sempre em minúsculas, em itálico pesado:
**entregaí**, com o "í" em amarelo. Slogan: *Chegou. Organizou. Retirou.*

A referência aprovada é o mockup `docs/brand/referencia-mockup.png` (imagem
gerada, **não** é arquivo-fonte). Os arquivos oficiais são os SVGs abaixo,
redesenhados em vetor a partir dela.

## Arquivos (`src/assets/brand/`, SVG editáveis)

| Arquivo | Uso |
| --- | --- |
| `entregai-logo-horizontal.svg` | fundo claro |
| `entregai-logo-horizontal-dark.svg` | fundo escuro |
| `entregai-logo-horizontal-mono.svg` / `-mono-white.svg` | monocromático |
| `entregai-symbol.svg` / `-dark.svg` / `-mono.svg` / `-mono-white.svg` | símbolo isolado |
| `entregai-logo-tagline.svg` / `-tagline-dark.svg` | assinatura com slogan |
| `entregai-app-icon.svg` | ícone de aplicativo (verde) |
| `entregai-app-icon-yellow.svg` | ícone de aplicativo (amarelo) |
| `favicon.svg` | favicon (também em `public/`) |

PNGs para manifest/iOS: `public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`.

Os SVGs são gerados por `scripts/build-brand.mjs` (geometria em grade 64×64 e
contornos da fonte Poppins ExtraBold Italic / SemiBold — SIL OFL). Para ajustar, edite o script e
rode `npm run brand:build`. A página `/marca` mostra todas as versões.

## Paleta

| Token | Hex | Uso |
| --- | --- | --- |
| Verde profundo | `#103C30` | sidebar, títulos, fundo da marca |
| Verde principal | `#167B54` | ações primárias, marcador |
| Amarelo | `#F6C744` | destaques, órbita (em fundo claro usa-se `#E8AE1C` para contraste) |
| Creme | `#F6F2E8` | superfícies secundárias |
| Branco | `#FFFFFF` | cards |
| Grafite | `#252B29` | texto |

## Tipografia

- Marca: Poppins ExtraBold Italic (wordmark) e SemiBold (slogan), em contornos.
- Interface: Nunito (variável), arredondada e legível.
