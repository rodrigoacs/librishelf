import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook } from '../support/library.js'

test('listas: o ponto de partida cria a lista já com os livros e some da tela', async ({ page }) => {
  await createAccount(page.request, { prefix: 'lis' })
  await addBook(page.request, { title: 'Vidas Secas', author: 'Graciliano Ramos', read: true })

  await page.goto('/books/lists')
  const year = new Date().getFullYear()
  await expect(page.getByRole('heading', { name: 'Começar com um ponto de partida' })).toBeVisible()
  await expect(page.getByText('Próximas leituras')).toHaveCount(0)

  await page.getByRole('button', { name: `Criar: Lidos em ${year}` }).click()
  await expect(page).toHaveURL(/\/books\/lists\/\d+$/)
  await expect(page.getByRole('heading', { level: 1, name: `Lidos em ${year}` })).toBeVisible()
  await expect(page.getByText('Vidas Secas').first()).toBeVisible()

  await page.goto('/books/lists')
  await expect(page.getByRole('link', { name: new RegExp(`Lidos em ${year}`) })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Começar com um ponto de partida' })).toHaveCount(0)
})
