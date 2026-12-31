import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { waitForMail } from '../support/mail.js'
import { buyAnnual, fakeSubscriptions, openAnnualCheckout, payOnFake, subscribeMonthly, PAY_PIX } from '../support/checkout.js'

const longDate = date => date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
const planGroup = page => page.getByRole('region', { name: 'Plano' })
const nextMonth = () => {
  const date = new Date()
  const day = date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth() + 1)
  if (date.getUTCDate() < day) date.setUTCDate(0)
  return date
}

test('assinar o mensal e cancelar em Conta', async ({ page }) => {
  const user = await createAccount(page.request, { prefix: 'men' })
  await subscribeMonthly(page)

  // A data é a da próxima cobrança, sem os dias de folga
  const charge = longDate(nextMonth())
  await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible()
  await expect(page.getByText(`A próxima cobrança é em ${charge}.`)).toBeVisible()
  const mail = await waitForMail(page.request, user.email, /Pagamento confirmado no Librishelf/)
  expect(mail.text).toContain(`Próxima cobrança: ${charge}`)

  // Planos: não dá para assinar por cima, e o botão leva a onde se cancela
  await page.goto('/pricing')
  await expect(page.getByText(`Seu plano: Mensal, renova em ${charge}.`)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Assinar' })).toHaveCount(0)
  await page.getByRole('article', { name: 'Mensal', exact: true }).getByRole('link', { name: 'Gerenciar ou cancelar' }).click()

  await expect(planGroup(page).getByText(`Renova em ${charge}.`)).toBeVisible()
  await planGroup(page).getByRole('button', { name: `Cancelar assinatura As cobranças param e o Pro vale até ${charge}.` }).click()
  const dialog = page.getByRole('dialog', { name: 'Cancelar a assinatura?' })
  await expect(dialog.getByText(`Seu Pro vale até ${charge}`)).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar assinatura' }).click()

  await expect(planGroup(page).getByText(`Cancelado. Vale até ${charge}.`)).toBeVisible()
  await expect(planGroup(page).getByRole('button', { name: /^Cancelar assinatura/ })).toHaveCount(0)
  // A linha tocada sumiu: o foco fica onde está o resultado
  await expect(planGroup(page).getByRole('button', { name: /^Plano atual/ })).toBeFocused()
  const receipt = await waitForMail(page.request, user.email, /Assinatura cancelada no Librishelf/)
  expect(receipt.text).toContain(`Pro ativo até: ${charge}`)
  expect((await fakeSubscriptions(page.request, user.email)).map(item => item.status)).toEqual(['cancelled'])
})

test('comprar o anual com o mensal ativo encerra a assinatura', async ({ page }) => {
  const user = await createAccount(page.request, { prefix: 'tro' })
  await subscribeMonthly(page)
  await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible()

  await openAnnualCheckout(page)
  await payOnFake(page, PAY_PIX)
  await expect(page.getByText(/Este plano começa em .*, quando o atual acabar/)).toBeVisible()

  // A fila cancela no Mercado Pago: nunca os dois cobrando
  await expect.poll(async () => (await fakeSubscriptions(page.request, user.email)).map(item => item.status), { timeout: 15_000 }).toEqual(['cancelled'])
  await page.goto('/settings?section=plan')
  await expect(planGroup(page).getByText(/^Vale até .*\. Depois, Anual até /)).toBeVisible()
})

test('assinar o mensal com o anual em dia: começa depois e dá para cancelar', async ({ page }) => {
  const user = await createAccount(page.request, { prefix: 'age' })
  await buyAnnual(page)
  await subscribeMonthly(page)
  await expect(page.getByRole('heading', { name: 'Assinatura confirmada' })).toBeVisible()
  await expect(page.getByText(/^Nada foi cobrado agora\./)).toBeVisible()

  await page.goto('/settings?section=plan')
  await expect(planGroup(page).getByText(/Depois, continua no mensal\./)).toBeVisible()
  await planGroup(page).getByRole('button', { name: /^Cancelar assinatura/ }).click()
  await page.getByRole('dialog', { name: 'Cancelar a assinatura?' }).getByRole('button', { name: 'Cancelar assinatura' }).click()
  await expect(page.getByText('Assinatura cancelada.')).toBeVisible()
  expect((await fakeSubscriptions(page.request, user.email)).map(item => item.status)).toEqual(['cancelled'])
})
