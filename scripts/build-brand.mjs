/**
 * Gerador da identidade visual do entregaí.
 *
 * Produz arquivos SVG vetoriais (editáveis) a partir de geometria definida
 * aqui. O wordmark é convertido em contornos a partir da fonte Nunito
 * ExtraBold (SIL Open Font License), portanto não depende de fonte instalada.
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
// Grade 64x64. Marcador centrado em (32,27), raio 17, ponta em (32,59).
const PIN = 'M32 59C26 52 15 40 15 27A17 17 0 0 1 49 27C49 40 38 52 32 59Z'
const BOX_TOP = 'M32 16.5L42 22L32 27.5L22 22Z'
const BOX_LEFT = 'M22 22L32 27.5L32 39L22 33.5Z'
const BOX_RIGHT = 'M42 22L32 27.5L32 39L42 33.5Z'
// Órbita: arco de 85° (raio 23) + ponto de chegada.
const ORBIT = 'M43.5 7.1A23 23 0 0 1 52.8 36.7'
const DOT = { cx: 49.1, cy: 42.4, r: 2.3 }

const VARIANTS = {
  light: { pin: C.green, faces: [C.white, C.cream, '#DCD3BC'], edge: C.green, orbit: C.yellowOnLight },
  dark: { pin: C.cream, faces: ['#2BA373', C.green, '#0E5A3E'], edge: C.cream, orbit: C.yellow },
}

function symbolGroup(v, { orbit = true } = {}) {
  const [top, left, right] = v.faces
  const face = (d, fill) =>
    `<path d="${d}" fill="${fill}" stroke="${v.edge}" stroke-width="1.4" stroke-linejoin="round"/>`
  return [
    orbit
      ? `<path d="${ORBIT}" fill="none" stroke="${v.orbit}" stroke-width="3.6" stroke-linecap="round"/>` +
        `<circle cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}" fill="${v.orbit}"/>`
      : '',
    `<path d="${PIN}" fill="${v.pin}"/>`,
    face(BOX_TOP, top),
    face(BOX_LEFT, left),
    face(BOX_RIGHT, right),
  ].join('')
}

/** Versão monocromática: a caixa é recortada (vazada) do marcador via máscara. */
function monoGroup(color, id) {
  const face = (d) => `<path d="${d}" fill="#000" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>`
  return (
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">` +
    `<rect width="64" height="64" fill="#fff"/>${face(BOX_TOP)}${face(BOX_LEFT)}${face(BOX_RIGHT)}</mask></defs>` +
    `<path d="${ORBIT}" fill="none" stroke="${color}" stroke-width="3.6" stroke-linecap="round"/>` +
    `<circle cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}" fill="${color}"/>` +
    `<path d="${PIN}" fill="${color}" mask="url(#${id})"/>`
  )
}

// ---------------------------------------------------------------- wordmark
const buf = readFileSync('node_modules/@fontsource/nunito/files/nunito-latin-800-normal.woff')
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))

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

/** Retorna o path do texto "entregaı" (i sem pingo) e a posição do acento. */
function wordmarkPath(x0, baseline, size) {
  const scale = size / font.unitsPerEm
  const chars = [...'entregaı']
  let x = x0
  let d = ''
  let iBox = null
  chars.forEach((c, i) => {
    const g = font.charToGlyph(c)
    const p = g.getPath(x, baseline, size)
    d += serialize(p.commands)
    if (c === 'ı') iBox = p.getBoundingBox()
    x += g.advanceWidth * scale
    const next = chars[i + 1]
    if (next) x += (font.getKerningValue(g, font.charToGlyph(next)) || 0) * scale
  })
  // Acento agudo próprio (amarelo): traço arredondado inclinado.
  const k = size / 100
  const ix = (iBox.x1 + iBox.x2) / 2
  const accent = {
    x1: ix - 3 * k,
    y1: baseline - 58 * k,
    x2: ix + 7.5 * k,
    y2: baseline - 72 * k,
    w: 9.5 * k,
  }
  return { d, width: x - x0, accent }
}

function wordmarkSvg(wm, textColor, accentColor) {
  const a = wm.accent
  return (
    `<path d="${wm.d}" fill="${textColor}"/>` +
    `<path d="M${a.x1.toFixed(2)} ${a.y1.toFixed(2)}L${a.x2.toFixed(2)} ${a.y2.toFixed(2)}" stroke="${accentColor}" stroke-width="${a.w.toFixed(2)}" stroke-linecap="round"/>`
  )
}

// ---------------------------------------------------------------- arquivos
const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`

const files = {}

// Símbolo
files['entregai-symbol.svg'] = svg(64, 64, symbolGroup(VARIANTS.light), 'entregaí')
files['entregai-symbol-dark.svg'] = svg(64, 64, symbolGroup(VARIANTS.dark), 'entregaí')
files['entregai-symbol-mono.svg'] = svg(64, 64, monoGroup(C.graphite, 'm'), 'entregaí')
files['entregai-symbol-mono-white.svg'] = svg(64, 64, monoGroup(C.white, 'm'), 'entregaí')

// Logo horizontal: símbolo (64) + wordmark tamanho 48, x-height centrada no marcador.
const WM_SIZE = 48
const WM_X = 64
const wm = wordmarkPath(WM_X, 40, WM_SIZE)
const H_W = Math.ceil(WM_X + wm.width + 4)
const horizontal = (sym, text, accent) => sym + wordmarkSvg(wm, text, accent)
files['entregai-logo-horizontal.svg'] = svg(H_W, 64, horizontal(symbolGroup(VARIANTS.light), C.deep, C.yellowOnLight), 'entregaí')
files['entregai-logo-horizontal-dark.svg'] = svg(H_W, 64, horizontal(symbolGroup(VARIANTS.dark), C.cream, C.yellow), 'entregaí')
files['entregai-logo-horizontal-mono.svg'] = svg(H_W, 64, horizontal(monoGroup(C.graphite, 'm'), C.graphite, C.graphite), 'entregaí')
files['entregai-logo-horizontal-mono-white.svg'] = svg(H_W, 64, horizontal(monoGroup(C.white, 'm'), C.white, C.white), 'entregaí')

// Ícone de aplicativo (512, cantos arredondados) e favicon.
const appIcon = (size, radius) => {
  const s = size / 64
  const pad = 0.14
  const k = (1 - pad * 2) * s
  const off = pad * size
  return svg(
    size,
    size,
    `<rect width="${size}" height="${size}" rx="${radius}" fill="${C.deep}"/>` +
      `<g transform="translate(${off - 1.5 * k} ${off + 2 * k}) scale(${k})">${symbolGroup(VARIANTS.dark)}</g>`,
    'entregaí',
  )
}
files['entregai-app-icon.svg'] = appIcon(512, 112)
files['favicon.svg'] = appIcon(64, 14)

for (const [name, content] of Object.entries(files)) {
  writeFileSync(`${OUT}/${name}`, content)
}
writeFileSync(`${PUB}/favicon.svg`, files['favicon.svg'])
writeFileSync(`${PUB}/app-icon.svg`, files['entregai-app-icon.svg'])

// Geometria exportada para o componente React (renderização inline com tokens).
writeFileSync(
  'src/components/brand/brand-geometry.ts',
  `// ARQUIVO GERADO por scripts/build-brand.mjs — não edite manualmente.\n` +
    `export const PIN_PATH = '${PIN}'\n` +
    `export const BOX_TOP_PATH = '${BOX_TOP}'\n` +
    `export const BOX_LEFT_PATH = '${BOX_LEFT}'\n` +
    `export const BOX_RIGHT_PATH = '${BOX_RIGHT}'\n` +
    `export const ORBIT_PATH = '${ORBIT}'\n` +
    `export const ORBIT_DOT = { cx: ${DOT.cx}, cy: ${DOT.cy}, r: ${DOT.r} } as const\n` +
    `export const WORDMARK_PATH = '${wm.d}'\n` +
    `export const WORDMARK_ACCENT = ${JSON.stringify(Object.fromEntries(Object.entries(wm.accent).map(([k, v]) => [k, +v.toFixed(2)])))} as const\n` +
    `export const HORIZONTAL_WIDTH = ${H_W}\n`,
)
console.log('Marca gerada:', Object.keys(files).join(', '))
