// Gera as imagens da marca com o Chromium do Playwright (sem dependência nova):
//   og-image.png    1200 × 630, prévia de link do site e da landing (index.html e
//                   metaService.js), com os prints de npm run landing:shots
//   email-logo.png  selo + LIBRISHELF em 2x, topo dos e-mails (emailTemplates.js)
// Rodar de e2e/: npm run brand  (grava em frontend/public/)
// Mudou o ícone (favicon.svg) ou a marca? Rode de novo e confira as imagens.
import { chromium } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { fontFaces } from './fonts.mjs'
import { frontend, sealSvg } from './seal.mjs'

const here = path => fileURLToPath(new URL(path, import.meta.url))

// Prints da landing (WebP) como data URL: o modelo não lê arquivos locais
async function shot(name) {
  const data = await readFile(frontend(`src/assets/landing/${name}.webp`))
  return `data:image/webp;base64,${data.toString('base64')}`
}

const IMAGES = [
  { template: 'og-image.html', out: 'public/og-image.png', scale: 1, transparent: false },
  { template: 'email-logo.html', out: 'public/email-logo.png', scale: 2, transparent: true }
]

const browser = await chromium.launch()
try {
  const fonts = await fontFaces()
  const icon = await sealSvg()
  const shots = { '{{SHOT_HOME}}': await shot('home'), '{{SHOT_LIBRARY}}': await shot('library') }
  for (const image of IMAGES) {
    const html = (await readFile(here(image.template), 'utf8')).replace('{{FONTS}}', fonts).replace('{{ICON}}', icon)
      .replace(/\{\{SHOT_\w+\}\}/g, marker => shots[marker] ?? marker)
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: image.scale })
    await page.setContent(html)
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(img => img.decode())]))
    const shot = page.locator('[data-shot]')
    const box = await shot.boundingBox()
    await writeFile(frontend(image.out), await shot.screenshot({ omitBackground: image.transparent }))
    console.log(`${image.out}: ${Math.round(box.width)} × ${Math.round(box.height)} (css px, escala ${image.scale})`)
    await page.close()
  }
} finally {
  await browser.close()
}
