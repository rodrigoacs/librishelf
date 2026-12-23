// Telas do app com os dados de demonstração, usadas nos prints da landing
// (landing/shots.mjs) e das lojas (store/shots.mjs). Como subir o app para os
// prints: comentário do landing/shots.mjs.
import { readFile } from 'node:fs/promises'

export const BASE = process.env.BASE || 'http://localhost:5181'
const USER = process.env.SHOTS_USER || 'maria'
const PASSWORD = process.env.SHOTS_PASSWORD || 'senha12345'
const YEAR = new Date().getFullYear()
const ADD_BOOK = /^(Adicionar livro|Add book)$/
// Livro fora da estante da maria, com capa na Open Library (busca de verdade)
const ADD_ISBN = process.env.SHOTS_ISBN || '978-85-7657-448-4'

// Câmera falsa: sem ela o botão "Ler código de barras" não aparece
export const BROWSER = { args: ['--use-fake-device-for-media-stream'] }

// Espera as imagens que estão carregando (as lazy fora da tela nunca
// terminam: o limite de 5 s evita travar)
export async function settle(page) {
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => Promise.race([
    Promise.all([...document.images].filter(img => !img.complete && img.loading !== 'lazy')
      .map(img => new Promise(done => { img.onload = img.onerror = done }))),
    new Promise(done => setTimeout(done, 5000))
  ]))
  await page.waitForTimeout(700)
}

export async function open(page, path) {
  await page.goto(path)
  await settle(page)
}

async function scrollToLocator(page, locator, offset) {
  const top = await locator.evaluate(el => el.getBoundingClientRect().top + window.scrollY)
  await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), Math.max(0, top - offset))
  await page.waitForTimeout(500)
}

// Nome do arquivo → como chegar na tela. Os nomes são os de components/landing/shots.js.
export const SHOTS = {
  async home(page) { await open(page, '/') },
  async library(page) { await open(page, '/books') },
  async add(page) {
    await open(page, '/')
    await page.getByRole('button', { name: ADD_BOOK }).locator('visible=true').first().click()
    const dialog = page.getByRole('dialog', { name: ADD_BOOK })
    await dialog.getByRole('searchbox').fill(ADD_ISBN)
    await dialog.locator('.result.picked').waitFor()
    // A capa vem da Open Library e é lazy: o settle não espera por ela
    await page.waitForFunction(() => document.querySelector('.result.picked img')?.naturalWidth > 0)
    // Sem o cursor piscando no campo
    await page.evaluate(() => document.activeElement?.blur())
    await settle(page)
  },
  async reading(page) {
    await open(page, '/')
    await page.locator('.reading-card .title-btn').first().click()
    await page.getByRole('dialog').first().waitFor()
    // O cursor do clique ficaria em cima das estrelas, acesas como se fossem a nota
    await page.mouse.move(0, 0)
    await settle(page)
  },
  async loans(page) { await open(page, '/books/loans') },
  async public(page) { await open(page, `/u/${USER}`) },
  async dashboard(page) { await open(page, '/dashboard') },
  async year(page) { await open(page, `/year/${YEAR}`) },
  async import(page) { await open(page, '/import') }
}

export async function signIn(context) {
  const login = await context.request.post('/api/auth/login', { data: { username: USER, password: PASSWORD } })
  if (!login.ok()) throw new Error(`login: ${login.status()} ${await login.text()}`)
  // Termos vigentes aceitos pela API: senão o aviso cobre a tela
  const site = await readFile(new URL('../../frontend/src/config/site.js', import.meta.url), 'utf8')
  const version = site.match(/TERMS_VERSION = '([^']+)'/)[1]
  const terms = await context.request.post('/api/auth/me/terms', { data: { version } })
  if (!terms.ok()) throw new Error(`termos: ${terms.status()} ${await terms.text()}`)
}
