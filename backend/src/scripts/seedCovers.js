/**
 * Capas fictícias do seed (SVG 356 × 500, rasterizado pelo sharp/librsvg).
 *
 * Oito layouts, escolhidos pelo gênero (ornamento na fantasia, grade na
 * tecnologia…), dezesseis paletas, grão (feTurbulence) e luz de lombada na
 * borda esquerda. Cada obra tem o próprio aleatório, derivado da semente do
 * seed e do índice da obra: a mesma capa sai sempre para o mesmo --seed.
 *
 * Zonas fixas para nada se sobrepor: título em cima (até 4 linhas, a fonte
 * encolhe até 20 px), desenho no meio (y 270–425) e autor embaixo (1 linha).
 * As larguras são estimadas pela média de largura das letras da DejaVu.
 */
import { mulberry32 } from './seedTitles.js'

export const W = 356
export const H = 500
const PAD = 36
const TEXT_W = W - PAD * 2
const ART_TOP = 270
const ART_BOTTOM = 425

// { bg, accent, deep, text }: texto claro no fundo escuro e vice-versa
export const PALETTES = [
  { bg: '#1e3a5f', accent: '#e9c46a', deep: '#10223a', text: '#f6f1e7' },
  { bg: '#5b2a86', accent: '#f4a261', deep: '#35164f', text: '#fbf3ff' },
  { bg: '#8c1c13', accent: '#f2cc8f', deep: '#4f0f0a', text: '#fff4e6' },
  { bg: '#1b4332', accent: '#95d5b2', deep: '#0b2519', text: '#f1faee' },
  { bg: '#7f5539', accent: '#ede0d4', deep: '#4a3020', text: '#fffaf3' },
  { bg: '#264653', accent: '#e9c46a', deep: '#13262e', text: '#f1f5f4' },
  { bg: '#6d2e46', accent: '#d5b9b2', deep: '#3e1a28', text: '#fbf1f3' },
  { bg: '#3d405b', accent: '#f2cc8f', deep: '#23253a', text: '#f4f1de' },
  { bg: '#f2e8d5', accent: '#c1440e', deep: '#8a3b12', text: '#2b2118' },
  { bg: '#e9d8a6', accent: '#0a9396', deep: '#005f73', text: '#1d2a30' },
  { bg: '#d8f3dc', accent: '#2d6a4f', deep: '#1b4332', text: '#102a1e' },
  { bg: '#f8e1e7', accent: '#b5179e', deep: '#7209b7', text: '#2d1030' },
  { bg: '#283618', accent: '#dda15e', deep: '#151d0c', text: '#fefae0' },
  { bg: '#14213d', accent: '#fca311', deep: '#0a1122', text: '#f5f5f5' },
  { bg: '#bc4b2a', accent: '#f6e7cb', deep: '#7a2c15', text: '#fff8ef' },
  { bg: '#a8dadc', accent: '#e63946', deep: '#1d3557', text: '#10202e' }
]

const GENRE_LAYOUTS = {
  'Fantasia': ['ornament', 'sun'],
  'Ficção científica': ['grid', 'halftone', 'waves'],
  'Romance': ['waves', 'typographic', 'sun'],
  'Policial': ['diagonal', 'bands', 'typographic'],
  'Terror': ['halftone', 'diagonal'],
  'História': ['ornament', 'bands'],
  'Biografia': ['typographic', 'bands'],
  'Filosofia': ['typographic', 'grid'],
  'Poesia': ['waves', 'sun'],
  'Autoajuda': ['sun', 'bands'],
  'Tecnologia': ['grid', 'halftone'],
  'Infantil': ['sun', 'waves'],
  'Quadrinhos': ['halftone', 'diagonal']
}
export const LAYOUTS = ['bands', 'sun', 'grid', 'waves', 'typographic', 'ornament', 'diagonal', 'halftone']

const escapeXml = text => String(text).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]))

function wrap(text, maxChars) {
  const lines = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (next.length > maxChars && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

/**
 * Maior fonte (de `start` até `min`, de 2 em 2) em que o texto cabe em
 * `maxLines` linhas de `width` px. No mínimo e ainda sem caber, corta a
 * última linha com reticências. `charWidth` = largura média da letra em em.
 */
export function fitTitle(text, { width = TEXT_W, maxLines = 4, start = 40, min = 20, charWidth = 0.68 } = {}) {
  for (let size = start; size >= min; size -= 2) {
    const maxChars = Math.floor(width / (size * charWidth))
    const lines = wrap(text, maxChars)
    if (lines.length <= maxLines && lines.every(line => line.length <= maxChars)) return { size, lines }
  }
  const maxChars = Math.floor(width / (min * charWidth))
  const lines = wrap(text, maxChars).map(line => line.length > maxChars ? `${line.slice(0, maxChars - 1)}…` : line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, maxChars - 1).trimEnd()}…`
  }
  return { size: min, lines }
}

// Desenhos do meio (y ART_TOP–ART_BOTTOM). r = aleatório da obra, p = paleta.
const ART = {
  bands(r, p) {
    let y = ART_TOP + 10
    const parts = []
    for (let i = 0; i < 4; i++) {
      const h = 10 + Math.floor(r() * 26)
      parts.push(`<rect x="0" y="${y}" width="${W}" height="${h}" fill="${i % 2 ? p.deep : p.accent}" opacity="${i % 2 ? 0.9 : 1}"/>`)
      y += h + 6 + Math.floor(r() * 12)
    }
    return parts.join('')
  },
  sun(r, p) {
    const cx = 110 + r() * 136
    const ground = ART_BOTTOM
    const peaks = (offset, height, color) => {
      const xs = [0, 70 + offset, 150 + offset, 240 + offset, W]
      const ys = [ground - height * 0.4, ground - height, ground - height * 0.5, ground - height * 0.85, ground - height * 0.3]
      return `<polygon points="0,${ground} ${xs.map((x, i) => `${x},${ys[i]}`).join(' ')} ${W},${ground}" fill="${color}"/>`
    }
    return `<circle cx="${cx}" cy="${ART_TOP + 52}" r="${46 + r() * 18}" fill="${p.accent}"/>`
      + peaks(r() * 30 - 15, 90, p.deep)
      + `<g opacity="0.75">${peaks(r() * 40 - 40, 60, p.text)}</g>`
      + `<rect x="${PAD}" y="${ground}" width="${TEXT_W}" height="2" fill="${p.deep}"/>`
  },
  grid(r, p) {
    const cols = 6
    const rows = 3
    const size = TEXT_W / cols
    const parts = []
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = PAD + col * size
        const y = ART_TOP + 4 + row * size
        const color = r() < 0.5 ? p.accent : p.deep
        const kind = Math.floor(r() * 4)
        if (kind === 0) parts.push(`<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size * 0.4}" fill="${color}"/>`)
        else if (kind === 1) parts.push(`<rect x="${x + 4}" y="${y + 4}" width="${size - 8}" height="${size - 8}" fill="${color}"/>`)
        else if (kind === 2) parts.push(`<path d="M${x + 4} ${y + size - 4} A${size - 8} ${size - 8} 0 0 1 ${x + size - 4} ${y + 4} L${x + size - 4} ${y + size - 4} Z" fill="${color}"/>`)
        else parts.push(`<rect x="${x + 4}" y="${y + 4}" width="${size - 8}" height="${size - 8}" fill="none" stroke="${color}" stroke-width="3"/>`)
      }
    }
    return parts.join('')
  },
  waves(r, p) {
    const parts = []
    const amp = 10 + r() * 10
    for (let i = 0; i < 5; i++) {
      const y = ART_TOP + 20 + i * 30
      const shift = r() * 60
      let d = `M${-shift} ${y}`
      for (let x = -shift; x < W + 60; x += 60) d += ` q15 ${-amp} 30 0 t30 0`
      parts.push(`<path d="${d}" fill="none" stroke="${i % 2 ? p.deep : p.accent}" stroke-width="${4 + (i % 3)}" stroke-linecap="round"/>`)
    }
    return parts.join('')
  },
  typographic(r, p, title) {
    const letter = escapeXml((title.match(/[A-Za-zÀ-ÿ]/) || ['A'])[0].toUpperCase())
    return `<text x="${W - PAD}" y="${ART_BOTTOM}" font-family="DejaVu Serif, Georgia, serif" font-weight="700" font-size="220" text-anchor="end" fill="${p.accent}" opacity="0.9">${letter}</text>`
      + `<rect x="${PAD}" y="${ART_TOP + 10}" width="${60 + r() * 50}" height="6" fill="${p.deep}"/>`
  },
  ornament(r, p) {
    const cx = W / 2
    const cy = (ART_TOP + ART_BOTTOM) / 2
    const points = []
    const spikes = 8
    for (let i = 0; i < spikes * 2; i++) {
      const radius = i % 2 ? 22 : 58
      const angle = (Math.PI / spikes) * i - Math.PI / 2
      points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`)
    }
    return `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${p.accent}" stroke-width="3"/>`
      + `<rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="none" stroke="${p.accent}" stroke-width="1" opacity="0.7"/>`
      + `<polygon points="${points.join(' ')}" fill="${p.accent}"/>`
      + `<circle cx="${cx}" cy="${cy}" r="10" fill="${p.deep}"/>`
      + `<line x1="${PAD + 20}" y1="${cy}" x2="${cx - 70}" y2="${cy}" stroke="${p.accent}" stroke-width="2"/>`
      + `<line x1="${cx + 70}" y1="${cy}" x2="${W - PAD - 20}" y2="${cy}" stroke="${p.accent}" stroke-width="2"/>`
  },
  diagonal(r, p) {
    const stripe = 14 + Math.floor(r() * 10)
    const parts = []
    for (let x = -H; x < W + H; x += stripe * 2) {
      parts.push(`<rect x="${x}" y="${ART_TOP - 200}" width="${stripe}" height="${ART_BOTTOM - ART_TOP + 400}" fill="${p.accent}"/>`)
    }
    return `<clipPath id="band"><rect x="0" y="${ART_TOP + 8}" width="${W}" height="${ART_BOTTOM - ART_TOP - 16}"/></clipPath>`
      + `<g clip-path="url(#band)"><rect x="0" y="0" width="${W}" height="${H}" fill="${p.deep}"/>`
      + `<g transform="rotate(45 ${W / 2} ${(ART_TOP + ART_BOTTOM) / 2})">${parts.join('')}</g></g>`
  },
  halftone(r, p) {
    const step = 16
    const parts = []
    const fx = r()
    for (let y = ART_TOP + 8; y <= ART_BOTTOM - 8; y += step) {
      for (let x = PAD; x <= W - PAD; x += step) {
        const t = ((x - PAD) / TEXT_W) * fx + ((y - ART_TOP) / (ART_BOTTOM - ART_TOP)) * (1 - fx)
        const radius = 1 + t * 6.5
        parts.push(`<circle cx="${x}" cy="${y}" r="${radius.toFixed(1)}" fill="${p.accent}"/>`)
      }
    }
    return parts.join('')
  }
}

/** Aleatório próprio da obra: mesma semente do seed + mesmo índice = mesma capa. */
export const coverRandom = (seed, index) => mulberry32((seed ^ Math.imul(index + 1, 0x9E3779B1)) >>> 0)

/** Layout e paleta da obra (a capa usa os mesmos). */
export function coverStyle({ genre, index, seed }) {
  const r = coverRandom(seed, index)
  const options = GENRE_LAYOUTS[genre] || LAYOUTS
  return { r, layout: options[Math.floor(r() * options.length)], palette: PALETTES[Math.floor(r() * PALETTES.length)] }
}

/** SVG da capa (texto). O seed passa para o sharp como Buffer. */
export function coverSvg({ title, authors = [], genre, index = 0, seed = 42 }) {
  const { r, layout, palette: p } = coverStyle({ genre, index, seed })
  const centered = layout === 'ornament'
  const { size, lines } = fitTitle(title, { width: centered ? TEXT_W - 24 : TEXT_W })
  const lineHeight = Math.round(size * 1.15)
  const anchor = centered ? 'middle' : 'start'
  const x = centered ? W / 2 : PAD
  const titleY = 64 + size
  const titleText = lines
    .map((line, i) => `<text x="${x}" y="${titleY + i * lineHeight}">${escapeXml(line)}</text>`)
    .join('')
  const author = fitTitle(authors.join(' & '), { width: centered ? TEXT_W - 24 : TEXT_W, maxLines: 1, start: 19, min: 13, charWidth: 0.6 })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${index % 997}" stitchTiles="stitch"/>
      <feColorMatrix values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 0.09"/>
    </filter>
    <linearGradient id="spine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.35"/>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.bg}"/>
  ${ART[layout](r, p, title)}
  <g font-family="DejaVu Serif, Georgia, serif" font-weight="700" font-size="${size}" fill="${p.text}" text-anchor="${anchor}">${titleText}</g>
  <text x="${x}" y="${H - 44}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${author.size}" text-anchor="${anchor}" fill="${p.text}" fill-opacity="0.9">${escapeXml(author.lines[0] || '')}</text>
  <rect width="${W}" height="${H}" filter="url(#grain)"/>
  <rect width="22" height="${H}" fill="url(#spine)"/>
</svg>`
}
