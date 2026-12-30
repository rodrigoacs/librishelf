import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook } from '../support/library.js'

const day = offset => {
  const date = new Date(Date.now() + offset * 86400000)
  return date.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}

test('atualizar a página no início, terminar no livro aberto e dar a nota', async ({ page, isMobile }) => {
  await createAccount(page.request, { prefix: 'lei' })
  const { bookId } = await addBook(page.request, { title: 'Torto arado', author: 'Itamar Vieira Junior', pages: 264 })
  const status = await page.request.patch(`/api/library/${bookId}/status`, { data: { status: 'reading', date: day(0) } })
  expect(status.ok(), await status.text()).toBeTruthy()

  await page.goto('/')
  const card = page.getByRole('article')
  await card.getByRole('button', { name: 'Atualizar página de Torto arado' }).click()
  await card.getByLabel('Página atual').fill('148')
  await card.getByRole('button', { name: 'Salvar' }).click()
  await expect(card.getByText('Página 148 de 264 · faltam 116')).toBeVisible()

  // No livro aberto, a nota espera o fim da leitura
  await card.getByRole('button', { name: 'Torto arado', exact: true }).click()
  const book = page.getByRole('dialog', { name: 'Torto arado' })
  await expect(book.getByRole('heading', { name: 'Página 148 de 264' })).toBeVisible()
  const opinion = book.getByRole('button', { name: /^Nota e resenha/ })
  await expect(opinion).toHaveAttribute('aria-expanded', 'false')
  await expect(book.getByRole('heading', { name: 'Sua nota' })).toBeHidden()

  await book.getByRole('button', { name: 'Terminei' }).click()
  await expect(opinion).toHaveCount(0)
  await book.getByRole('radio', { name: 'Dar 5 de 5 estrelas' }).click()
  await expect.poll(async () => {
    const saved = await (await page.request.get(`/api/library/${bookId}`)).json()
    return [saved.rating, saved.read_count]
  }).toEqual([5, 1])

  // Só ao fechar o livro ele sai de "Continuar lendo"
  await expect(book).toBeVisible()
  await book.getByRole('button', { name: isMobile ? 'Voltar para Início' : 'Fechar', exact: true }).click()
  await expect(book).toBeHidden()
  await expect(page.getByRole('heading', { name: 'O que você está lendo?' })).toBeVisible()
})

test('"Anotar algo desta leitura" abre a edição no campo da anotação', async ({ page }) => {
  await createAccount(page.request, { prefix: 'ano' })
  const { bookId } = await addBook(page.request, { title: 'Duna', author: 'Frank Herbert' })
  await page.request.patch(`/api/library/${bookId}/status`, { data: { status: 'reading', date: day(0) } })

  await page.goto('/')
  await page.getByRole('article').getByRole('button', { name: 'Duna', exact: true }).click()
  await page.getByRole('dialog', { name: 'Duna' }).getByRole('button', { name: 'Anotar algo desta leitura' }).click()
  await expect(page.getByRole('textbox', { name: /^Anotaç/ })).toBeFocused()
})

test('empréstimo vencido aparece no início e aberto no livro', async ({ page }) => {
  await createAccount(page.request, { prefix: 'emp' })
  const { bookId } = await addBook(page.request, { title: 'Macunaíma', author: 'Mário de Andrade', read: true })
  const loan = await page.request.post(`/api/collection/books/${bookId}/loan`, {
    data: { borrower: 'Pedro', lentOn: day(-30), dueOn: day(-15) }
  })
  expect(loan.ok(), await loan.text()).toBeTruthy()

  await page.goto('/')
  await page.getByRole('link', { name: /Macunaíma está com Pedro Venceu há 15 dias/ }).click()
  await expect(page).toHaveURL(/\/books\/loans$/)

  // Devolver pela própria tela, e desfazer
  await expect(page.getByText('1 livro fora de casa')).toBeVisible()
  await page.getByRole('button', { name: 'Já voltou: Macunaíma' }).click()
  await expect(page.getByText('Nenhum livro emprestado agora')).toBeVisible()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByRole('list', { name: 'Com prazo vencido' }).getByRole('listitem')).toHaveCount(1)

  await page.getByRole('button', { name: /Macunaíma com Pedro/ }).click()
  const book = page.getByRole('dialog', { name: 'Macunaíma' })
  await expect(book.getByRole('button', { name: /^Empréstimo/ })).toHaveAttribute('aria-expanded', 'true')
  await book.getByRole('button', { name: 'Marcar devolução' }).click()
  await expect(book.getByRole('button', { name: /^Emprestar/ })).toHaveAttribute('aria-expanded', 'false')
})

test('celular: "Atualizar página" e "Terminei" cabem na mesma linha', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'no largo os botões ficam ao lado da capa')
  await createAccount(page.request, { prefix: 'btn' })
  const { bookId } = await addBook(page.request, { title: 'Anjos partidos', author: 'Richard Morgan', pages: 560 })
  await page.request.patch(`/api/library/${bookId}/status`, { data: { status: 'reading' } })

  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    const card = page.getByRole('article')
    const update = await card.getByRole('button', { name: /^Atualizar página/ }).boundingBox()
    const finish = await card.getByRole('button', { name: 'Terminei' }).boundingBox()
    expect(finish.y).toBe(update.y)
  }
})
