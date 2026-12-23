import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook } from '../support/library.js'

/** Prende as respostas que batem com `pattern` até chamar a função devolvida. */
async function hold(page, pattern) {
  let release
  const gate = new Promise(resolve => { release = resolve })
  await page.route(pattern, async route => {
    await gate
    await route.continue()
  })
  return release
}

function tab(page, name) {
  return page.getByRole('navigation').getByRole('link', { name, exact: true })
}

test('voltar para uma aba mostra o que já estava na tela e atualiza por trás', async ({ page }) => {
  await createAccount(page.request, { prefix: 'nav' })
  await addBook(page.request, { title: 'Duna', author: 'Frank Herbert' })
  await page.goto('/books')
  await expect(page.locator('.book-card')).toHaveCount(1)

  await tab(page, 'Comunidade').click()
  await expect(page).toHaveURL(/\/community$/)
  await addBook(page.request, { title: 'Neuromancer', author: 'William Gibson' })

  const release = await hold(page, /\/api\/library\?/)
  await tab(page, 'Biblioteca').click()
  await expect(page.getByRole('button', { name: /^Duna Frank Herbert/ })).toBeVisible()
  await expect(page.locator('.app-skeleton')).toHaveCount(0)
  release()
  await expect(page.getByRole('button', { name: /^Neuromancer William Gibson/ })).toBeVisible()
})

test('o voltar devolve a Biblioteca na mesma altura', async ({ page }) => {
  await createAccount(page.request, { prefix: 'navrol' })
  for (let i = 1; i <= 18; i++) await addBook(page.request, { title: `Livro ${i}`, author: 'Autora' })
  await page.goto('/books')
  await expect(page.locator('.book-card')).toHaveCount(18)
  await page.evaluate(() => window.scrollTo(0, 500))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  const before = await page.evaluate(() => window.scrollY)

  await tab(page, 'Comunidade').click()
  await expect(page).toHaveURL(/\/community$/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await page.goBack()
  await expect(page.locator('.book-card')).toHaveCount(18)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before)
})

test('as telas guardadas não passam de uma conta para outra', async ({ page }) => {
  await createAccount(page.request, { prefix: 'nava' })
  await addBook(page.request, { title: 'Segredo da primeira conta', author: 'Autora' })
  await page.goto('/books')
  await expect(page.locator('.book-card')).toHaveCount(1)

  const other = await createAccount(page.context().request, { prefix: 'navb' })
  await page.context().clearCookies()
  // Sessão vencida: a próxima chamada responde 401 e o app volta para o login
  await tab(page, 'Comunidade').click()
  await expect(page).toHaveURL(/\/login/)
  await page.getByLabel('E-mail ou nome de usuário').fill(other.username)
  await page.getByLabel('Senha', { exact: true }).fill(other.password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page).not.toHaveURL(/\/login/)

  const release = await hold(page, /\/api\/library\?/)
  await tab(page, 'Biblioteca').click()
  await expect(page).toHaveURL(/\/books/)
  await expect(page.getByText('Segredo da primeira conta')).toHaveCount(0)
  release()
  await expect(page.locator('.book-card')).toHaveCount(0)
})

test('o livro abre com os dados do card e a tela não anima de novo no fim', async ({ page }) => {
  await createAccount(page.request, { prefix: 'navliv' })
  const { bookId } = await addBook(page.request, { title: 'Duna', author: 'Frank Herbert', pages: 680 })
  await page.addInitScript(() => {
    window.__pageIn = 0
    document.addEventListener('animationstart', event => { if (event.animationName.startsWith('app-page-in')) window.__pageIn++ }, true)
  })
  await page.goto('/books')

  const release = await hold(page, new RegExp(`/api/library/${bookId}$`))
  await page.getByRole('button', { name: /^Duna Frank Herbert/ }).click()
  const book = page.getByRole('dialog')
  await expect(book.getByText('680 págs.')).toBeVisible()
  await expect(book.getByRole('button', { name: 'Status de leitura: Na estante' })).toBeVisible()

  // A edição espera a anotação, que só vem do servidor
  const edit = book.getByRole('button', { name: 'Editar', exact: true })
  await edit.click()
  await expect(book.getByRole('textbox', { name: /Título/ })).toHaveCount(0)
  release()
  await expect(book.getByRole('textbox', { name: /Título/ })).toHaveValue('Duna')

  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.nav ?? null)).toBe(null)
  const viewTransitions = await page.evaluate(() => 'startViewTransition' in document && window.matchMedia('(max-width: 639.98px)').matches)
  if (viewTransitions) expect(await page.evaluate(() => window.__pageIn)).toBe(0)
})

test('voltar que o sistema já animou não anima outra vez', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'transição de tela só no celular')
  await createAccount(page.request, { prefix: 'navsis' })
  await page.addInitScript(() => {
    window.__transitions = 0
    const start = document.startViewTransition?.bind(document)
    if (start) document.startViewTransition = callback => { window.__transitions++; return start(callback) }
    Object.defineProperty(PopStateEvent.prototype, 'hasUAVisualTransition', { get: () => true })
  })
  await page.goto('/books')
  await page.getByRole('navigation', { name: 'Seções da biblioteca' }).getByRole('link', { name: 'Listas' }).click()
  await expect(page).toHaveURL(/\/books\/lists$/)
  const before = await page.evaluate(() => window.__transitions)
  await page.goBack()
  await expect(page).toHaveURL(/\/books$/)
  await expect(page.getByRole('searchbox')).toBeVisible()
  expect(await page.evaluate(() => window.__transitions)).toBe(before)
})
