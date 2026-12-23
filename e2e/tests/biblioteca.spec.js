import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook } from '../support/library.js'

test('biblioteca: status com a quantidade, "Mais" e o atalho de marcar como lido', async ({ page }, info) => {
  await createAccount(page.request, { prefix: 'bib' })
  await addBook(page.request, { title: 'Duna', author: 'Frank Herbert' })
  await addBook(page.request, { title: 'Dom Casmurro', author: 'Machado de Assis', read: true })
  await page.goto('/books')

  const states = page.getByRole('group', { name: 'Status de leitura' })
  await expect(states.getByRole('button', { name: 'Todos 2' })).toHaveAttribute('aria-pressed', 'true')
  await states.getByRole('button', { name: 'Lidos 1' }).click()
  await expect(page).toHaveURL(/\/books\?/)
  await expect(page.locator('.book-card')).toHaveCount(1)
  await states.getByRole('button', { name: 'Todos 2' }).click()

  const duna = page.getByRole('button', { name: /^Duna Frank Herbert/ })
  if (info.project.name === 'desktop') {
    await duna.hover()
    await page.getByRole('button', { name: 'Marcar "Duna" como lido hoje' }).click()
  } else {
    // Toque longo: o menu fica aberto depois de soltar o dedo e o livro não abre
    const box = await duna.boundingBox()
    const at = { pointerType: 'touch', isPrimary: true, pointerId: 7, clientX: box.x + 40, clientY: box.y + 60, bubbles: true }
    await duna.dispatchEvent('pointerdown', at)
    await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Marcar como lido' })).toBeVisible()
    await duna.dispatchEvent('pointerup', at)
    await duna.dispatchEvent('click')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('menuitem', { name: 'Marcar como lido' }).click()
  }
  await expect(states.getByRole('button', { name: 'Lidos 2' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Duna Frank Herbert.*Lido/ })).toBeVisible()

  const pages = page.getByRole('navigation', { name: 'Seções da biblioteca' })
  await expect(pages.getByRole('link', { name: 'Empréstimos' })).toBeVisible()
  await pages.getByRole('button', { name: 'Mais' }).click()
  await page.getByRole('menuitem', { name: 'Editoras' }).click()
  await expect(page).toHaveURL(/\/books\/publishers$/)
})
