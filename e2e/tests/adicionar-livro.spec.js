import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook } from '../support/library.js'

test('adicionar livro à mão e encontrar na biblioteca', async ({ page }) => {
  await createAccount(page.request, { prefix: 'liv' })
  const title = `Memórias de um teste ${Date.now().toString(36)}`

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sua estante está vazia' })).toBeVisible()
  await page.getByRole('button', { name: 'Adicionar o primeiro livro' }).click()

  // Preenche os campos à mão (nada sai para o Open Library)
  const dialog = page.getByRole('dialog', { name: 'Adicionar livro' })
  await dialog.getByRole('button', { name: 'Não achou? Preencher à mão' }).click()
  await dialog.getByLabel('Título').fill(title)
  await dialog.getByLabel('Autores').fill('Machado de Assis')
  await dialog.getByLabel('Autores').press('Enter')
  await dialog.getByLabel('Editora').fill('Editora Teste')
  await dialog.getByLabel('Páginas').fill('256')
  await dialog.getByLabel('Categorias').fill('Ficção, Clássicos')
  await dialog.getByRole('group', { name: 'Status de leitura' }).getByRole('button', { name: 'Lido' }).click()
  await dialog.getByRole('button', { name: 'Dar 4 de 5 estrelas' }).click()
  await dialog.getByRole('button', { name: 'Adicionar livro', exact: true }).click()
  await expect(dialog).toBeHidden()

  // A biblioteca mostra o livro, com o autor e o status
  await page.goto('/books')
  await expect(page.getByRole('button', { name: new RegExp(`${title}.*Machado de Assis.*Lido`) })).toBeVisible()

  // E o servidor guardou o que foi preenchido
  const { result } = await (await page.request.get('/api/library')).json()
  expect(result).toEqual([expect.objectContaining({
    title,
    author_names: ['Machado de Assis'],
    publisher_name: 'Editora Teste',
    page_count: 256,
    tag_names: ['Clássicos', 'Ficção'],
    rating: 4,
    read_count: 1
  })])
})

const ORWELL = {
  title: '1984', authors: ['George Orwell'], publisher: 'Companhia das Letras', year: 2009, pubDate: '2009-07-21',
  isbn13: '9788535914849', pages: 416, olWorkKey: '/works/OL1168083W', olEditionKey: null, coverId: null
}

test('buscar por autor, escolher e adicionar sem formulário', async ({ page }) => {
  await createAccount(page.request, { prefix: 'bus' })
  const { bookId } = await addBook(page.request, { title: 'A revolução dos bichos', author: 'George Orwell' })
  await page.route('**/api/isbn/search?*', route => route.fulfill({ json: {
    results: [
      { ...ORWELL, ownedBookId: null },
      { ...ORWELL, title: 'A revolução dos bichos', isbn13: null, olWorkKey: '/works/OL1168007W', ownedBookId: bookId }
    ],
    total: 2
  } }))

  await page.goto('/books')
  await page.getByRole('button', { name: 'Adicionar livro' }).click()
  const dialog = page.getByRole('dialog', { name: 'Adicionar livro' })
  await expect(dialog.getByRole('button', { name: 'Adicionar livro', exact: true })).toBeDisabled()
  await dialog.getByRole('searchbox', { name: 'Buscar livro para adicionar' }).fill('orwell')
  await dialog.getByRole('button', { name: /^1984/ }).click()
  await expect(dialog.getByRole('button', { name: /^1984/ })).toHaveAttribute('aria-pressed', 'true')

  const where = dialog.getByRole('group', { name: 'Onde ele entra' })
  await expect(where.getByRole('button', { name: 'Quero ler' })).toHaveAttribute('aria-pressed', 'true')
  await where.getByRole('button', { name: 'Lendo' }).click()
  await dialog.getByRole('button', { name: 'Adicionar 1984' }).click()
  await expect(dialog).toBeHidden()

  await expect.poll(async () => {
    const { result } = await (await page.request.get('/api/library')).json()
    const book = result.find(item => item.title === '1984')
    return book && [book.author_names, book.publisher_name, book.page_count, book.reading_status]
  }).toEqual([['George Orwell'], 'Companhia das Letras', 416, 'reading'])

  // O que já está na estante abre em vez de entrar de novo
  await page.getByRole('button', { name: 'Adicionar livro' }).click()
  await dialog.getByRole('searchbox').fill('orwell')
  await dialog.getByRole('button', { name: /A revolução dos bichos.*Você já tem este livro/ }).click()
  await expect(page.getByRole('dialog', { name: 'A revolução dos bichos' })).toBeVisible()
})

test('ISBN com hífens: acha, leva os dados ao formulário e volta; sem resultado, leva o ISBN', async ({ page }) => {
  await createAccount(page.request, { prefix: 'isb' })
  await page.route('**/api/isbn/*', route => (route.request().url().includes('9788535914849')
    ? route.fulfill({ json: { ...ORWELL, ownedBookId: null } })
    : route.fulfill({ status: 404, json: { error: 'Nenhum livro encontrado para este ISBN.', code: 'ISBN_NOT_FOUND' } })))

  await page.goto('/')
  await page.getByRole('button', { name: 'Adicionar o primeiro livro' }).click()
  const dialog = page.getByRole('dialog', { name: 'Adicionar livro' })
  const search = dialog.getByRole('searchbox')
  const manual = dialog.getByRole('button', { name: 'Não achou? Preencher à mão' })
  await search.fill('978-85-359-1484-9')
  await expect(dialog.getByRole('button', { name: 'Adicionar 1984' })).toBeEnabled()
  await manual.click()
  await expect(dialog.getByLabel('Título')).toHaveValue('1984')
  await expect(dialog.getByLabel('ISBN')).toHaveValue('9788535914849')
  await dialog.getByRole('button', { name: 'Voltar à busca' }).click()
  await expect(search).toHaveValue('978-85-359-1484-9')

  await search.fill('9780000000002')
  await expect(dialog.getByText('Não encontramos este ISBN. Preencha os dados à mão.').last()).toBeVisible()
  await manual.click()
  await expect(dialog.getByLabel('ISBN')).toHaveValue('9780000000002')
})

test('tablet: a janela de adicionar cabe na tela', async ({ page, isMobile }) => {
  test.skip(isMobile, 'No celular é uma folha')
  await createAccount(page.request, { prefix: 'tab' })
  await addBook(page.request, { title: 'Um livro na estante', author: 'Ana Prado' })
  await page.setViewportSize({ width: 820, height: 1100 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Adicionar livro' }).first().click()
  const box = await page.getByRole('dialog', { name: 'Adicionar livro' }).boundingBox()
  expect(box.x).toBeGreaterThan(0)
  expect(box.x + box.width).toBeLessThan(820)
})
