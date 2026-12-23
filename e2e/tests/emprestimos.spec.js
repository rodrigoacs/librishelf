import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { addBook } from '../support/library.js'

const daysAgo = days => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

test('empréstimo vencido: "Lembrar" leva a mensagem pronta', async ({ page }) => {
  await createAccount(page.request, { prefix: 'emp' })
  const { bookId } = await addBook(page.request, { title: 'Macunaíma', author: 'Mário de Andrade' })
  const loan = await page.request.post(`/api/collection/books/${bookId}/loan`, { data: { borrower: 'Pedro', lentOn: daysAgo(45), dueOn: daysAgo(15) } })
  expect(loan.ok(), await loan.text()).toBeTruthy()

  // Folha do sistema (celular) ou cópia (computador): fica registrado aqui
  await page.addInitScript(() => {
    window.__sent = []
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => window.__sent.push(data.text) })
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => window.__sent.push(text) } })
  })
  await page.goto('/books/loans')
  await page.getByRole('button', { name: 'Lembrar Pedro' }).click()
  await expect.poll(() => page.evaluate(() => window.__sent.at(-1))).toMatch(/^Oi, Pedro\. Você ainda está com "Macunaíma", que emprestei em .+\? Quando puder, me devolve\.$/)
})
