/**
 * Gerador da identidade visual do entregaí (v2).
 *
 * Recriação VETORIAL do conceito aprovado (docs/brand/referencia-mockup.png):
 * marcador de localização vazado, caixa isométrica no centro e um anel amarelo
 * em órbita que passa por trás e pela frente do marcador.
 *
 * O wordmark é convertido em contornos a partir da fonte Poppins ExtraBold
 * Italic (SIL Open Font License); o slogan usa Poppins SemiBold.
 *
 * Uso: node scripts/build-brand.mjs
 */
import opentype from 'opentype.js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const OUT = 'src/assets/brand'
const PUB = 'public'
mkdirSync(OUT, { recursive: true })

// ---------------------------------------------------------------- tokens
const C = {
  deep: '#103C30',
  green: '#167B54',
  yellow: '#F6C744',
  yellowOnLight: '#E8AE1C', // ajuste de contraste para fundos claros
  cream: '#F6F2E8',
  white: '#FFFFFF',
  graphite: '#252B29',
}

// ---------------------------------------------------------------- símbolo
// Grade 64x64. Marcador centrado em (32,26), raio 19, ponta em (32,60),
// com furo circular de raio 12 onde fica a caixa.
const PIN =
  'M32 60C26 52 13 41 13 26A19 19 0 0 1 51 26C51 41 38 52 32 60Z' +
  'M44 26A12 12 0 1 0 20 26A12 12 0 1 0 44 26Z'
const BOX_TOP = 'M32 17.5L40.5 22L32 26.5L23.5 22Z'
const BOX_LEFT = 'M23.5 22L32 26.5L32 36L23.5 31.5Z'
const BOX_RIGHT = 'M40.5 22L32 26.5L32 36L40.5 31.5Z'
// Anel: elipse rx 29 / ry 8.5 centrada em (32,31), inclinada -18°.
// Metade de trás (passa atrás do marcador) e metade da frente.
const RING_TRANSFORM = 'translate(32 31) rotate(-18)'
const RING_BACK = 'M-29 0A29 8.5 0 0 1 29 0'
const RING_FRONT = 'M29 0A29 8.5 0 0 1 -29 0'
const RING_WIDTH = 4.6

const VARIANTS = {
  // fundo claro: marcador verde profundo, caixa clara
  light: { pin: C.deep, faces: [C.white, C.cream, '#D9D1BC'], edge: C.deep, ring: C.yellowOnLight },
  // fundo escuro: marcador branco, caixa branca com arestas verdes
  dark: { pin: C.white, faces: [C.white, '#E9E4D6', '#CFC8B4'], edge: C.deep, ring: C.yellow },
  // fundo amarelo: tudo em verde profundo com caixa creme
  yellow: { pin: C.deep, faces: [C.cream, '#EDE6D3', '#D9D1BC'], edge: C.deep, ring: C.deep },
}

function ringPath(d, color) {
  return `<path d="${d}" transform="${RING_TRANSFORM}" fill="none" stroke="${color}" stroke-width="${RING_WIDTH}" stroke-linecap="round"/>`
}

function symbolGroup(v) {
  const face = (d, fill) =>
    `<path d="${d}" fill="${fill}" stroke="${v.edge}" stroke-width="1.3" stroke-linejoin="round"/>`
  return [
    ringPath(RING_BACK, v.ring),
    `<path d="${PIN}" fill="${v.pin}" fill-rule="evenodd"/>`,
    face(BOX_TOP, v.faces[0]),
    face(BOX_LEFT, v.faces[1]),
    face(BOX_RIGHT, v.faces[2]),
    ringPath(RING_FRONT, v.ring),
  ].join('')
}

/**
 * Versão monocromática: uma única cor. A máscara abre um respiro em volta da
 * parte frontal do anel e desenha as arestas internas da caixa como vazados.
 */
function monoGroup(color, id) {
  const gap = `<path d="${RING_FRONT}" transform="${RING_TRANSFORM}" fill="none" stroke="#000" stroke-width="${RING_WIDTH + 3.4}" stroke-linecap="round"/>`
  const boxEdges = `<path d="M23.5 22L32 26.5L40.5 22M32 26.5L32 36" fill="none" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/>`
  return (
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80">` +
    `<rect x="-8" y="-8" width="80" height="80" fill="#fff"/>${gap}${boxEdges}</mask></defs>` +
    `<defs><mask id="${id}b" maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80">` +
    `<rect x="-8" y="-8" width="80" height="80" fill="#fff"/><circle cx="32" cy="26" r="12.5" fill="#000"/></mask></defs>` +
    `<g mask="url(#${id}b)">${ringPath(RING_BACK, color)}</g>` +
    `<g mask="url(#${id})"><path d="${PIN}" fill="${color}" fill-rule="evenodd"/>` +
    `<path d="${BOX_TOP}${BOX_LEFT}${BOX_RIGHT}" fill="${color}"/></g>` +
    ringPath(RING_FRONT, color)
  )
}

// ---------------------------------------------------------------- fontes
function loadFont(file) {
  const buf = readFileSync(`node_modules/@fontsource/poppins/files/${file}`)
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}
const wordFont = loadFont('poppins-latin-800-italic.woff')
const tagFont = loadFont('poppins-latin-600-normal.woff')

/** Serializa comandos de path com 2 casas decimais. */
function serialize(commands) {
  const n = (v) => {
    if (!Number.isFinite(v)) throw new Error('Coordenada inválida no glyph')
    return (Math.round(v * 100) / 100).toString()
  }
  return commands
    .map((c) => {
      if (c.type === 'M' || c.type === 'L') return `${c.type}${n(c.x)} ${n(c.y)}`
      if (c.type === 'Q') return `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`
      if (c.type === 'C') return `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`
      return 'Z'
    })
    .join('')
}

/**
 * Posiciona glyph a glyph (sem o motor de features do opentype.js, que não
 * suporta todas as tabelas GSUB). `tracking` em unidades do tamanho final.
 */
function textPaths(font, text, x0, baseline, size, tracking = 0) {
  const scale = size / font.unitsPerEm
  const chars = [...text]
  let x = x0
  const glyphs = []
  chars.forEach((ch, i) => {
    const g = font.charToGlyph(ch)
    glyphs.push({ ch, d: serialize(g.getPath(x, baseline, size).commands) })
    x += g.advanceWidth * scale + tracking
    const next = chars[i + 1]
    if (next) x += (font.getKerningValue(g, font.charToGlyph(next)) || 0) * scale
  })
  return { glyphs, width: x - x0 - tracking }
}

// Wordmark: x-height (~26 un.) centrada no anel (y = 31).
const X_HEIGHT_TARGET = 23
const wordSize = X_HEIGHT_TARGET / (wordFont.tables.os2.sxHeight / wordFont.unitsPerEm)
const WM_X = 70
const WM_BASELINE = 31 + X_HEIGHT_TARGET / 2
const word = textPaths(wordFont, 'entregaí', WM_X, WM_BASELINE, wordSize)
const WORD_MAIN = word.glyphs.slice(0, -1).map((g) => g.d).join('')
const WORD_ACCENT = word.glyphs.at(-1).d // "í" em amarelo
const H_W = Math.ceil(WM_X + word.width + 6)

// Slogan sob o wordmark (versão com assinatura).
const TAG_TEXT = 'Chegou. Organizou. Retirou.'
const tagSize = 9.2
const tagNatural = textPaths(tagFont, TAG_TEXT, 0, 0, tagSize).width
const tagTracking = Math.max(0, (word.width - 4 - tagNatural) / (TAG_TEXT.length - 1))
const tag = textPaths(tagFont, TAG_TEXT, WM_X + 2, 62, tagSize, tagTracking)
const TAGLINE = tag.glyphs.map((g) => g.d).join('')

function wordmarkSvg(text, accent, withTag = false) {
  return (
    `<path d="${WORD_MAIN}" fill="${text}"/><path d="${WORD_ACCENT}" fill="${accent}"/>` +
    (withTag ? `<path d="${TAGLINE}" fill="${text}"/>` : '')
  )
}

// ---------------------------------------------------------------- arquivos
const svg = (w, h, body, title = 'entregaí') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`

const files = {}

// Símbolo
files['entregai-symbol.svg'] = svg(64, 64, symbolGroup(VARIANTS.light))
files['entregai-symbol-dark.svg'] = svg(64, 64, symbolGroup(VARIANTS.dark))
files['entregai-symbol-mono.svg'] = svg(64, 64, monoGroup(C.graphite, 'm'))
files['entregai-symbol-mono-white.svg'] = svg(64, 64, monoGroup(C.white, 'm'))

// Logo horizontal
files['entregai-logo-horizontal.svg'] = svg(H_W, 64, symbolGroup(VARIANTS.light) + wordmarkSvg(C.deep, C.yellowOnLight))
files['entregai-logo-horizontal-dark.svg'] = svg(H_W, 64, symbolGroup(VARIANTS.dark) + wordmarkSvg(C.white, C.yellow))
files['entregai-logo-horizontal-mono.svg'] = svg(H_W, 64, monoGroup(C.graphite, 'm') + wordmarkSvg(C.graphite, C.graphite))
files['entregai-logo-horizontal-mono-white.svg'] = svg(H_W, 64, monoGroup(C.white, 'm') + wordmarkSvg(C.white, C.white))

// Logo com slogan (assinatura completa)
files['entregai-logo-tagline.svg'] = svg(H_W, 68, symbolGroup(VARIANTS.light) + wordmarkSvg(C.deep, C.yellowOnLight, true))
files['entregai-logo-tagline-dark.svg'] = svg(H_W, 68, symbolGroup(VARIANTS.dark) + wordmarkSvg(C.white, C.yellow, true))

// Ícones de aplicativo (512, cantos arredondados) e favicon.
const appIcon = (size, radius, bg, variant) => {
  const pad = 0.12
  const k = ((1 - pad * 2) * size) / 64
  const off = pad * size
  return svg(
    size,
    size,
    `<rect width="${size}" height="${size}" rx="${radius}" fill="${bg}"/>` +
      `<g transform="translate(${off} ${off - 1.5 * k}) scale(${k})">${symbolGroup(variant)}</g>`,
  )
}
files['entregai-app-icon.svg'] = appIcon(512, 112, C.deep, VARIANTS.dark)
files['entregai-app-icon-yellow.svg'] = appIcon(512, 112, C.yellow, VARIANTS.yellow)
files['favicon.svg'] = appIcon(64, 14, C.deep, VARIANTS.dark)

for (const [name, content] of Object.entries(files)) writeFileSync(`${OUT}/${name}`, content)
writeFileSync(`${PUB}/favicon.svg`, files['favicon.svg'])
writeFileSync(`${PUB}/app-icon.svg`, files['entregai-app-icon.svg'])

// Geometria exportada para o componente React.
writeFileSync(
  'src/components/brand/brand-geometry.ts',
  `// ARQUIVO GERADO por scripts/build-brand.mjs — não edite manualmente.\n` +
    `export const PIN_PATH = '${PIN}'\n` +
    `export const BOX_TOP_PATH = '${BOX_TOP}'\n` +
    `export const BOX_LEFT_PATH = '${BOX_LEFT}'\n` +
    `export const BOX_RIGHT_PATH = '${BOX_RIGHT}'\n` +
    `export const RING_TRANSFORM = '${RING_TRANSFORM}'\n` +
    `export const RING_BACK_PATH = '${RING_BACK}'\n` +
    `export const RING_FRONT_PATH = '${RING_FRONT}'\n` +
    `export const RING_WIDTH = ${RING_WIDTH}\n` +
    `export const WORDMARK_PATH = '${WORD_MAIN}'\n` +
    `export const WORDMARK_ACCENT_PATH = '${WORD_ACCENT}'\n` +
    `export const TAGLINE_PATH = '${TAGLINE}'\n` +
    `export const HORIZONTAL_WIDTH = ${H_W}\n`,
)
console.log('Marca gerada:', Object.keys(files).join(', '))
