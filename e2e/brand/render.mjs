// Gera as imagens da marca com o Chromium do Playwright (sem dependência nova):
//   og-image.png    1200 × 630, prévia de link do site (index.html e metaService.js)
//   email-logo.png  selo + LIBRISHELF em 2x, topo dos e-mails (emailTemplates.js)
// Rodar de e2e/: npm run brand  (grava em frontend/public/)
// Mudou o ícone (favicon.svg) ou a marca? Rode de novo e confira as imagens.
import { chromium } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const here = path => fileURLToPath(new URL(path, import.meta.url))
const frontend = path => here(`../../frontend/${path}`)

// Fontes do app (as mesmas do @fontsource-variable), embutidas em base64: o
// modelo é carregado por setContent e não lê arquivos locais
const FONTS = [
  ['Inter', 'inter/files/inter-latin-wght-normal.woff2'],
  ['Inter', 'inter/files/inter-latin-ext-wght-normal.woff2'],
  ['Source Serif 4', 'source-serif-4/files/source-serif-4-latin-wght-normal.woff2'],
  ['Source Serif 4', 'source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2']
]

async function fontFaces() {
  const faces = await Promise.all(FONTS.map(async ([family, file]) => {
    const data = (await readFile(frontend(`node_modules/@fontsource-variable/${file}`))).toString('base64')
    return `@font-face { font-family: '${family}'; font-weight: 100 900; src: url(data:font/woff2;base64,${data}) format('woff2'); }`
  }))
  return faces.join('\n')
}

// Selo nas cores do tema escuro (pacote 45b): as duas imagens têm fundo escuro
const DARK_SEAL = { '#0a68b4': '#3a86ff', '#07477d': '#1f5fc4', '#d3e6f7': '#dbe8ff' }

async function sealSvg() {
  let svg = await readFile(frontend('public/favicon.svg'), 'utf8')
  for (const [light, dark] of Object.entries(DARK_SEAL)) svg = svg.replaceAll(light, dark)
  return svg.replace('<svg ', '<svg width="100%" height="100%" ')
}

const IMAGES = [
  { template: 'og-image.html', out: 'public/og-image.png', scale: 1, transparent: false },
  { template: 'email-logo.html', out: 'public/email-logo.png', scale: 2, transparent: true }
]

const browser = await chromium.launch()
try {
  const fonts = await fontFaces()
  const icon = await sealSvg()
  for (const image of IMAGES) {
    const html = (await readFile(here(image.template), 'utf8')).replace('{{FONTS}}', fonts).replace('{{ICON}}', icon)
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: image.scale })
    await page.setContent(html)
    await page.evaluate(() => document.fonts.ready)
    const shot = page.locator('[data-shot]')
    const box = await shot.boundingBox()
    await writeFile(frontend(image.out), await shot.screenshot({ omitBackground: image.transparent }))
    console.log(`${image.out}: ${Math.round(box.width)} × ${Math.round(box.height)} (css px, escala ${image.scale})`)
    await page.close()
  }
} finally {
  await browser.close()
}
