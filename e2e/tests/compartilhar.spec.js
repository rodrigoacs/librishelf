import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook, makePublic } from '../support/library.js'

test('terminar no início: nota, resenha, imagem para stories e o link que abre sem conta', async ({ page, browser }) => {
  const writer = await createAccount(page.request, { prefix: 'sto' })
  await makePublic(page.request)
  const { bookId } = await addBook(page.request, { title: 'Torto arado', author: 'Itamar Vieira Junior', pages: 264 })
  await page.request.patch(`/api/library/${bookId}/status`, { data: { status: 'reading' } })
  await page.addInitScript(() => {
    window.__shared = []
    const record = data => window.__shared.push(data.url)
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => record(data) })
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: data => !data?.files })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async url => record({ url }) } })
  })

  await page.goto('/')
  await page.getByRole('article').getByRole('button', { name: 'Terminei' }).click()
  const finished = page.getByRole('dialog', { name: 'Leitura concluída' })
  await finished.getByRole('radio', { name: 'Dar 5 de 5 estrelas' }).click()
  await finished.getByRole('button', { name: /Escrever/ }).click()
  await finished.getByRole('textbox', { name: 'Resenha' }).fill('Duas irmãs, uma faca e a terra.')
  await finished.getByRole('button', { name: 'Publicar resenha' }).click()
  await expect(finished.getByText('Duas irmãs, uma faca e a terra.')).toBeVisible()
  await finished.getByRole('button', { name: 'Criar imagem para stories' }).click()

  const story = page.getByRole('dialog', { name: 'Imagem para stories' })
  await expect(finished).toBeHidden()
  await expect(story.getByRole('img', { name: 'Prévia da imagem de Torto arado' })).toBeVisible()
  const download = page.waitForEvent('download')
  await story.getByRole('button', { name: 'Baixar imagem' }).click()
  expect((await download).suggestedFilename()).toBe('librishelf.png')

  await story.getByRole('button', { name: 'Compartilhar link' }).click()
  await expect.poll(() => page.evaluate(() => window.__shared.at(-1))).toMatch(new RegExp(`/u/${writer.username}/reviews/\\d+\\?ref=leitor-resenha$`))
  const link = await page.evaluate(() => window.__shared.at(-1))

  // Quem recebe o link: a resenha inteira, sem conta e com o endereço limpo
  const visitor = await (await browser.newContext()).newPage()
  await visitor.goto(link)
  await expect(visitor.getByRole('heading', { level: 1, name: 'Torto arado' })).toBeVisible()
  await expect(visitor.getByText('Duas irmãs, uma faca e a terra.')).toBeVisible()
  await expect(visitor).toHaveURL(/\/reviews\/\d+$/)
  await expect(visitor.getByRole('link', { name: 'Criar conta' })).toBeVisible()
  await visitor.context().close()
})
