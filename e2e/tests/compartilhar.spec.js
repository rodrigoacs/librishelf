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
  // Publica e já abre a imagem, sem perguntar se descarta o texto
  await finished.getByRole('button', { name: 'Publicar resenha e criar imagem' }).click()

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

test('convidar amigos pela conta: mensagem pronta com o link da página inicial', async ({ page, baseURL }, info) => {
  await createAccount(page.request, { prefix: 'cnv' })
  await page.addInitScript(() => {
    window.__shared = []
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => window.__shared.push(data) })
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => window.__shared.push(text) } })
  })
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Compartilhar o Librishelf' }).click()

  const link = `${new URL(baseURL).origin}/?ref=leitor-convite`
  const shared = () => page.evaluate(() => window.__shared)
  if (info.project.name === 'desktop') {
    // Sem folha do sistema: a mensagem inteira vai para a área de transferência
    await expect(page.getByText('Mensagem copiada. Cole na conversa com seus amigos.')).toBeVisible()
    expect(await shared()).toEqual([expect.stringMatching(/^Estou usando o Librishelf/)])
    expect((await shared())[0].endsWith(`\n${link}`)).toBe(true)
  } else {
    await expect.poll(shared).toEqual([{ title: 'Librishelf', text: expect.stringMatching(/^Estou usando o Librishelf/), url: link }])
  }
})

test('página do livro: visitante cria conta, leitor põe em "Quero ler"', async ({ page, request }) => {
  const isbn = '9788535914849'
  await createAccount(request, { prefix: 'pag' })
  await request.patch('/api/auth/me/visibility', { data: { isPublic: true, showInCommunity: true, allowIndexing: true } })
  const { bookId } = await addBook(request, { title: 'Capitães da areia', author: 'Jorge Amado', isbn })
  await request.put(`/api/library/${bookId}/review`, { data: { body: 'A cidade vista pelos meninos.' } })

  await page.goto(`/book/${isbn}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Capitães da areia' })).toBeVisible()
  await expect(page).toHaveURL(`/book/${isbn}/capitaes-da-areia`)
  await expect(page.getByText('A cidade vista pelos meninos.').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Quero ler' })).toHaveAttribute('href', /\/register\?redirect=\/book\//)

  await createAccount(page.request, { prefix: 'qle' })
  await page.reload()
  await page.getByRole('button', { name: 'Quero ler' }).click()
  await page.getByRole('link', { name: 'Ver na sua estante' }).click()
  await expect(page.getByRole('dialog', { name: 'Capitães da areia' })).toBeVisible()

  // Aberta por link direto, com a conta aberta: o voltar leva ao Início
  await page.goto(`/book/${isbn}/capitaes-da-areia`)
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL('/')
})
