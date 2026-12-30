import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { PHONE_WIDTHS, expectOneLine, expectSameRow } from '../support/layout.js'
import { addBook } from '../support/library.js'

/** Botões que caíam soltos ou quebravam o texto nas telas estreitas (.btn-row em main.css) */
test.beforeEach(({}, info) => {
  test.skip(info.project.name === 'desktop', 'só no celular')
})

const daysAgo = days => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

test('início: "Atualizar página" e "Terminei" na mesma linha e as outras leituras dentro da tela', async ({ page }) => {
  await createAccount(page.request, { prefix: 'btn' })
  const books = [
    { title: 'O Senhor dos Anéis: A Sociedade do Anel, edição de aniversário', author: 'J. R. R. Tolkien', pages: 576 },
    { title: 'Anjos partidos', author: 'Richard Morgan', pages: 560 }
  ]
  for (const book of books) {
    const { bookId } = await addBook(page.request, book)
    await page.request.patch(`/api/library/${bookId}/status`, { data: { status: 'reading' } })
  }

  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    const card = page.getByRole('article')
    await expectSameRow(card.getByRole('button', { name: /^Atualizar página/ }), card.getByRole('button', { name: 'Terminei' }))
    const row = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: /Anjos partidos|O Senhor dos Anéis/ }) }).first()
    const box = await row.boundingBox()
    expect(box.x + box.width).toBeLessThanOrEqual(width)
  }
})

test('empréstimo vencido: "Já voltou" e "Lembrar" na mesma linha', async ({ page }) => {
  await createAccount(page.request, { prefix: 'bte' })
  const { bookId } = await addBook(page.request, { title: 'Macunaíma', author: 'Mário de Andrade' })
  const loan = await page.request.post(`/api/collection/books/${bookId}/loan`, { data: { borrower: 'Pedro', lentOn: daysAgo(45), dueOn: daysAgo(15) } })
  expect(loan.ok(), await loan.text()).toBeTruthy()

  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/books/loans')
    await expectSameRow(page.getByRole('button', { name: 'Já voltou' }), page.getByRole('button', { name: 'Lembrar Pedro' }))
  }
})

test('página do livro: "Quero ler" e "Compartilhar" na mesma linha', async ({ page, request }) => {
  const isbn = '9788535902778'
  await createAccount(request, { prefix: 'btl' })
  await request.patch('/api/auth/me/visibility', { data: { isPublic: true, showInCommunity: true, allowIndexing: true } })
  await addBook(request, { title: 'Capitães da areia', author: 'Jorge Amado', isbn })

  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`/book/${isbn}`)
    await expectSameRow(page.getByRole('link', { name: 'Quero ler' }), page.getByRole('button', { name: 'Compartilhar' }))
  }
})

test('início: título da seção numa linha só, e o toque na linha leva à biblioteca', async ({ page }) => {
  await createAccount(page.request, { prefix: 'btt' })
  await addBook(page.request, { title: 'Torto arado', author: 'Itamar Vieira Junior' })

  for (const width of [320, ...PHONE_WIDTHS]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    const heading = page.getByRole('heading', { name: 'Adicionados recentemente' })
    await expectOneLine(heading)
    const arrow = await page.getByRole('link', { name: 'Ver biblioteca' }).boundingBox()
    expect(arrow.x + arrow.width).toBeLessThanOrEqual(width)
  }

  // O título não é o link, mas a área de toque dele cobre a linha inteira
  const box = await page.getByRole('heading', { name: 'Adicionados recentemente' }).boundingBox()
  await page.mouse.click(box.x + 20, box.y + box.height / 2)
  await expect(page).toHaveURL(/\/books$/)
})

test('autores: ordenar e mesclar cabem na largura da tela', async ({ page }) => {
  await createAccount(page.request, { prefix: 'bta' })
  await addBook(page.request, { title: 'Torto arado', author: 'Itamar Vieira Junior' })

  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/books/authors')
    const merge = page.getByRole('button', { name: 'Mesclar' })
    await expect(merge).toBeEnabled()
    const fits = async button => {
      const box = await button.boundingBox()
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    }
    await fits(merge)
    await merge.click()
    await fits(page.getByRole('button', { name: 'Cancelar' }))
  }
})

test('painel: a meta do ano se edita numa linha só', async ({ page }) => {
  await createAccount(page.request, { prefix: 'btm' })
  await addBook(page.request, { title: 'Torto arado', author: 'Itamar Vieira Junior', read: true })

  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/dashboard')
    await page.getByRole('button', { name: 'Definir meta' }).click()
    await expectSameRow(page.getByRole('button', { name: 'Salvar meta' }), page.getByRole('button', { name: 'Cancelar' }))
  }
})

test('seguindo: o botão fica na linha do nome, e deixar de seguir se desfaz ali mesmo', async ({ page, request }) => {
  const writer = await createAccount(request, { prefix: 'btautora' })
  await request.patch('/api/auth/me/visibility', { data: { isPublic: true, showActivity: true } })
  await createAccount(page.request, { prefix: 'bts' })
  const followed = await page.request.post(`/api/social/follow/${writer.username}`)
  expect((await followed.json()).status, await followed.text()).toBe('accepted')

  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/community?tab=following')
    const unfollow = page.getByRole('button', { name: `Deixar de seguir @${writer.username}` })
    const name = await page.getByRole('link', { name: `@${writer.username}` }).boundingBox()
    const button = await unfollow.boundingBox()
    expect(name.y).toBeGreaterThanOrEqual(button.y)
    expect(name.y + name.height).toBeLessThanOrEqual(button.y + button.height)

    await unfollow.click()
    const follow = page.getByRole('button', { name: `Seguir @${writer.username}`, exact: true })
    await expect(follow).toBeFocused()
    await follow.click()
    await expect(unfollow).toBeFocused()
  }
})
