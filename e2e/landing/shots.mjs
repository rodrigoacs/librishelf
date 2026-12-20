// Prints reais do app para a landing (frontend/src/assets/landing/*.avif|webp).
//
//   npm run landing:shots              (no e2e/) todos os prints do app
//   npm run landing:shots -- home add  só alguns
//   npm run landing:review             prints da própria landing (412 e 1280) em .tmp/landing/review
//
// Roda contra o app local com o seed de dados fictícios (nunca mockup). Uma vez:
//   docker compose -f docker-compose.local.yml exec db createdb -U librishelf librishelf_landing
//   cd backend
//   DB_NAME=librishelf_landing node --env-file=./src/.env.local src/database/migrate.js
//   DB_NAME=librishelf_landing UPLOAD_DIR=$PWD/../e2e/.tmp/landing/uploads \
//     node --env-file=./src/.env.local src/scripts/seed.js --reset --users=30 --books=60
//   cd .. && docker compose -f docker-compose.local.yml exec -T db psql -U librishelf -d librishelf_landing < e2e/landing/demo.sql
//   (conta "maria" sem admin, sem ISBN inválido, com empréstimos)
// Depois, a cada vez (dois terminais):
//   cd backend && DB_NAME=librishelf_landing UPLOAD_DIR=$PWD/../e2e/.tmp/landing/uploads PORT=3061 \
//     ALLOWED_ORIGINS=http://localhost:5181 node --env-file=./src/.env.local src/server.js
//   cd frontend && VITE_DEV_API_TARGET=http://localhost:3061 npx vite --port 5181
//
// Celular de 412 × 892 em 2x, tema escuro, pt-BR, sem animação. Cada print sai
// em AVIF (principal) e WebP (reserva do <picture>), com 824 px de largura.
import { createRequire } from 'node:module'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const sharp = createRequire(new URL('../../backend/package.json', import.meta.url))('sharp')

const BASE = process.env.BASE || 'http://localhost:5181'
const USER = process.env.SHOTS_USER || 'maria'
const PASSWORD = process.env.SHOTS_PASSWORD || 'senha12345'
const OUT = new URL('../../frontend/src/assets/landing/', import.meta.url)
const REVIEW = new URL('../.tmp/landing/review/', import.meta.url)
const PHONE = { width: 412, height: 892 }
const YEAR = new Date().getFullYear()

// Espera as imagens que estão carregando (as lazy fora da tela nunca
// terminam: o limite de 5 s evita travar)
async function settle(page) {
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => Promise.race([
    Promise.all([...document.images].filter(img => !img.complete && img.loading !== 'lazy')
      .map(img => new Promise(done => { img.onload = img.onerror = done }))),
    new Promise(done => setTimeout(done, 5000))
  ]))
  await page.waitForTimeout(700)
}

async function open(page, path) {
  await page.goto(path)
  await settle(page)
}

async function scrollToLocator(page, locator, offset) {
  const top = await locator.evaluate(el => el.getBoundingClientRect().top + window.scrollY)
  await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), Math.max(0, top - offset))
  await page.waitForTimeout(500)
}

// Nome do arquivo → como chegar na tela. Os nomes são os de components/landing/shots.js.
const SHOTS = {
  async home(page) { await open(page, '/') },
  async library(page) { await open(page, '/books') },
  async add(page) {
    await open(page, '/')
    await page.getByRole('button', { name: 'Adicionar livro', exact: true }).locator('visible=true').first().click()
    await page.getByRole('dialog', { name: 'Adicionar livro' }).waitFor()
    await page.waitForTimeout(600)
  },
  async reading(page) {
    await open(page, '/')
    await page.locator('.reading-card .title-btn').first().click()
    await page.getByRole('dialog').first().waitFor()
    await settle(page)
  },
  async public(page) { await open(page, `/u/${USER}`) },
  async dashboard(page) { await open(page, '/dashboard') },
  async year(page) { await open(page, `/year/${YEAR}`) },
  async import(page) { await open(page, '/import') }
}

async function save(name, png) {
  const image = sharp(png)
  await Promise.all([
    image.clone().avif({ quality: 55, effort: 6 }).toFile(fileURLToPath(new URL(`${name}.avif`, OUT))),
    image.clone().webp({ quality: 74 }).toFile(fileURLToPath(new URL(`${name}.webp`, OUT)))
  ])
}

async function phoneContext(browser) {
  return browser.newContext({
    baseURL: BASE,
    viewport: PHONE,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'pt-BR',
    colorScheme: 'dark',
    reducedMotion: 'reduce'
  })
}

async function signIn(context) {
  const login = await context.request.post('/api/auth/login', { data: { username: USER, password: PASSWORD } })
  if (!login.ok()) throw new Error(`login: ${login.status()} ${await login.text()}`)
  // Termos vigentes aceitos pela API: senão o aviso cobre a tela
  const site = await readFile(new URL('../../frontend/src/config/site.js', import.meta.url), 'utf8')
  const version = site.match(/TERMS_VERSION = '([^']+)'/)[1]
  const terms = await context.request.post('/api/auth/me/terms', { data: { version } })
  if (!terms.ok()) throw new Error(`termos: ${terms.status()} ${await terms.text()}`)
}

async function appShots(browser, names) {
  await mkdir(OUT, { recursive: true })
  const context = await phoneContext(browser)
  await signIn(context)
  let failed = 0
  for (const name of names) {
    const page = await context.newPage()
    try {
      await SHOTS[name](page)
      await save(name, await page.screenshot())
      console.log(`ok ${name}`)
    } catch (error) {
      failed++
      console.error(`falhou ${name}: ${error.message.split('\n')[0]}`)
    } finally {
      await page.close()
    }
  }
  await context.close()
  return failed
}

// A landing como o visitante vê (sem sessão), a página inteira
async function reviewShots(browser) {
  await mkdir(REVIEW, { recursive: true })
  const sizes = [
    { name: 'landing-412', context: { viewport: PHONE, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: 'landing-1280', context: { viewport: { width: 1280, height: 800 } } }
  ]
  for (const size of sizes) {
    const context = await browser.newContext({ baseURL: BASE, locale: 'pt-BR', colorScheme: 'dark', reducedMotion: 'reduce', ...size.context })
    const page = await context.newPage()
    await open(page, '/')
    // Imagens com loading="lazy": rola até o fim para todas carregarem
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y)
        await new Promise(done => setTimeout(done, 60))
      }
      window.scrollTo(0, 0)
    })
    await page.waitForFunction(() => [...document.images].every(img => img.complete), null, { timeout: 15000 })
    await settle(page)
    await page.screenshot({ path: fileURLToPath(new URL(`${size.name}.png`, REVIEW)), fullPage: true })
    console.log(`ok ${size.name}`)
    await context.close()
  }
}

const args = process.argv.slice(2)
const browser = await chromium.launch()
try {
  if (args.includes('--review')) {
    await reviewShots(browser)
  } else {
    const names = args.length ? args : Object.keys(SHOTS)
    const unknown = names.filter(name => !SHOTS[name])
    if (unknown.length) throw new Error(`print desconhecido: ${unknown.join(', ')}`)
    process.exitCode = await appShots(browser, names) ? 1 : 0
  }
} finally {
  await browser.close()
}
