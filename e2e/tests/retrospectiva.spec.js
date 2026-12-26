import { readFile } from 'node:fs/promises'
import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook, makePublic } from '../support/library.js'

// Imagem da retrospectiva: modelo, fundo, cor, livros e o que aparece
const YEAR = new Date().getFullYear()
const TITLES = ['Dom Casmurro', 'Vidas Secas', 'Quincas Borba', 'O Cortiço', 'Iracema', 'Senhora']

test('imagem da retrospectiva: cada opção muda a imagem e fica guardada', async ({ page }) => {
  await createAccount(page.request, { prefix: 'ret' })
  await makePublic(page.request)
  for (const title of TITLES) await addBook(page.request, { title, author: 'Autor', read: true, pages: 200 })

  await page.goto(`/year/${YEAR}`)
  const story = page.getByRole('region', { name: 'Imagem para os stories' })
  const download = story.getByRole('button', { name: 'Baixar imagem' })
  const image = () => story.locator('canvas').evaluate(canvas => canvas.toDataURL())
  // A imagem nova depois de uma escolha (o desenho não é imediato: espera mudar)
  let last = ''
  async function changed(what) {
    await expect.poll(async () => await image() !== last, { message: what }).toBe(true)
    await expect(download).toBeEnabled()
    last = await image()
  }
  await expect(download).toBeEnabled()
  await changed('primeira imagem')
  const standard = last
  await expect(story.getByRole('button', { name: 'Voltar ao padrão' })).toHaveCount(0)

  await story.getByRole('button', { name: 'Claro' }).click()
  await changed('fundo claro')
  await story.getByRole('radio', { name: 'Verde' }).click()
  await changed('cor verde')

  // Livros: abre com os que já estão na imagem; com o limite cheio, nenhum entra
  await story.getByRole('button', { name: /^Livros/ }).click()
  const picker = page.getByRole('dialog', { name: 'Livros da imagem' })
  await expect(picker.getByRole('checkbox', { checked: true })).toHaveCount(5)
  await expect(picker.getByRole('status')).toHaveText('5 de 5 escolhidos. Para trocar, desmarque um.')
  const out = picker.getByRole('checkbox', { checked: false })
  await expect(out).toHaveAttribute('aria-disabled', 'true')
  for (const box of (await picker.getByRole('checkbox').all()).slice(0, 3)) await box.click()
  await expect(picker.getByRole('status')).toHaveText('2 de 5 escolhidos')
  await picker.getByRole('button', { name: 'Pronto' }).click()
  await expect(picker).toBeHidden()
  await expect(story.getByRole('button', { name: /^Livros/ })).toContainText('2 escolhidos')
  await changed('livros escolhidos')

  // O que aparece
  const content = story.getByRole('button', { name: /^O que aparece/ })
  await content.click()
  await story.getByRole('switch', { name: 'Números do ano' }).click()
  await changed('sem os números')
  await expect(story.getByRole('switch', { name: 'Meta do ano' })).toHaveCount(0)

  // Modelo sem livros: a linha deles some
  await story.getByRole('button', { name: 'Números', exact: true }).click()
  await changed('modelo Números')
  await expect(story.getByRole('button', { name: /^Livros/ })).toHaveCount(0)
  await story.getByRole('button', { name: 'Resumo', exact: true }).click()
  await changed('modelo Resumo')
  const mine = last

  // As escolhas ficam no aparelho
  await page.reload()
  await expect(story.getByRole('button', { name: /^Livros/ })).toContainText('2 escolhidos')
  await expect.poll(image).toBe(mine)

  // O arquivo: PNG de 1080 × 1920
  await expect(download).toBeEnabled()
  const saved = page.waitForEvent('download')
  await download.click()
  const file = await saved
  expect(file.suggestedFilename()).toBe(`librishelf-${YEAR}.png`)
  const png = await readFile(await file.path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920])

  await story.getByRole('button', { name: 'Voltar ao padrão' }).click()
  await expect.poll(image).toBe(standard)
  await expect(story.getByRole('heading', { name: 'Imagem para os stories' })).toBeFocused()
})
