# Identidade visual

**Conceito:** o *ponto de chegada* — marcador de localização com uma caixa
geométrica integrada e uma órbita amarela (arco + ponto) indicando circulação
e chegada. Escrita sempre em minúsculas: **entregaí**, com o acento do "í" em
amarelo.

## Arquivos (`src/assets/brand/`, SVG editáveis)

| Arquivo | Uso |
| --- | --- |
| `entregai-logo-horizontal.svg` | fundo claro |
| `entregai-logo-horizontal-dark.svg` | fundo escuro |
| `entregai-logo-horizontal-mono.svg` / `-mono-white.svg` | monocromático |
| `entregai-symbol.svg` / `-dark.svg` / `-mono.svg` / `-mono-white.svg` | símbolo isolado |
| `entregai-app-icon.svg` | ícone de aplicativo (512, cantos arredondados) |
| `favicon.svg` | favicon (também em `public/`) |

PNGs para manifest/iOS: `public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`.

Os SVGs são gerados por `scripts/build-brand.mjs` (geometria em grade 64×64 e
contornos da fonte Nunito ExtraBold — SIL OFL). Para ajustar, edite o script e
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

Nunito (variável), arredondada e legível. Títulos em ExtraBold (800).
