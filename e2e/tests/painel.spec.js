import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook } from '../support/library.js'

test('painel: meta do ano, melhor mês e as abas Coleção e Hábitos', async ({ page }) => {
  await createAccount(page.request, { prefix: 'pai' })
  await addBook(page.request, { title: 'Dom Casmurro', author: 'Machado de Assis', read: true, pages: 208 })
  const year = new Date().getFullYear()
  await page.goto('/dashboard')

  await page.getByRole('button', { name: 'Definir meta' }).click()
  await page.getByLabel(`Quantos livros você quer ler em ${year}?`).fill('5')
  await page.getByRole('button', { name: 'Salvar meta' }).click()
  await expect(page.getByRole('progressbar', { name: `Meta de ${year}` })).toHaveAttribute('aria-valuemax', '5')
  await expect(page.getByRole('heading', { name: /foi seu melhor mês$/ })).toBeVisible()
  await expect(page.getByRole('tabpanel').getByText('208', { exact: true })).toBeVisible()

  await page.getByRole('tab', { name: 'Coleção' }).click()
  await expect(page).toHaveURL(/tab=collection/)
  await expect(page.getByRole('link', { name: /1.*Livros lidos/ })).toBeVisible()
  await page.getByRole('tab', { name: 'Hábitos' }).click()
  await expect(page.getByRole('heading', { name: 'Leituras por ano' })).toBeVisible()
})
