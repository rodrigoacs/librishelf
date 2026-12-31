import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { buyAnnual, subscribeMonthly } from '../support/checkout.js'

const planGroup = page => page.getByRole('region', { name: 'Plano' })
const PAYMENTS = '**/api/plan/payments'

test('o teste grátis pede confirmação: vale uma vez por conta', async ({ page }) => {
  await createAccount(page.request, { prefix: 'tes' })
  await page.goto('/settings?section=plan')
  const trial = planGroup(page).getByRole('button', { name: /^Testar o Pro por 14 dias/ })
  const dialog = page.getByRole('dialog', { name: 'Começar o teste grátis?' })

  await trial.click()
  await expect(dialog.getByText(/O teste vale uma vez por conta/)).toBeVisible()
  await dialog.getByRole('button', { name: 'Agora não' }).click()
  await expect(dialog).toBeHidden()
  await expect(planGroup(page).getByRole('button', { name: /^Plano atual .*Grátis/ })).toBeVisible()

  await trial.click()
  await dialog.getByRole('button', { name: 'Começar agora' }).click()
  const current = planGroup(page).getByRole('button', { name: /^Plano atual .*Teste grátis/ })
  await expect(current).toBeVisible()
  await expect(current).toBeFocused()
  await expect(trial).toHaveCount(0)
})

test('a desistência chega depois e não empurra o cancelar', async ({ page }) => {
  await createAccount(page.request, { prefix: 'pul' })
  await subscribeMonthly(page)
  await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible()

  let answer
  const waiting = new Promise(resolve => { answer = resolve })
  await page.route(PAYMENTS, async route => { await waiting; await route.continue() })
  await page.goto('/settings?section=plan')
  const cancel = planGroup(page).getByRole('button', { name: /^Cancelar assinatura/ })
  const withdraw = planGroup(page).getByRole('button', { name: /^Desistir da compra/ })
  await expect(cancel).toBeVisible()
  await expect(withdraw).toHaveCount(0)
  // No celular a folha da Conta ainda pode estar subindo
  await expect.poll(async () => {
    const first = (await cancel.boundingBox()).y
    await page.waitForTimeout(100)
    return (await cancel.boundingBox()).y - first
  }).toBe(0)
  const before = await cancel.boundingBox()

  answer()
  await expect(withdraw).toBeVisible()
  const after = await cancel.boundingBox()
  expect(Math.abs(after.y - before.y)).toBeLessThan(1)
  expect((await withdraw.boundingBox()).y).toBeGreaterThan(after.y)
})

test('cobranças que não carregam: avisa e deixa tentar de novo', async ({ page }) => {
  await createAccount(page.request, { prefix: 'cob' })
  await buyAnnual(page)
  await page.route(PAYMENTS, route => route.abort())
  await page.goto('/settings?section=plan')
  const retry = planGroup(page).getByRole('button', { name: /^Tentar de novo Não foi possível carregar suas cobranças/ })
  await expect(retry).toBeVisible()

  await planGroup(page).getByRole('button', { name: /^Histórico de cobranças/ }).click()
  const history = page.getByRole('dialog', { name: 'Histórico de cobranças' })
  await expect(history.getByRole('heading', { name: 'Não foi possível carregar' })).toBeVisible()
  await page.unroute(PAYMENTS)
  await history.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(history.getByText('Anual')).toBeVisible()
  await expect(history.getByRole('button', { name: 'Desistir da compra' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(history).toBeHidden()
  await expect(planGroup(page).getByRole('button', { name: /^Desistir da compra/ })).toBeVisible()
  await expect(retry).toHaveCount(0)
})

test('Pro de cortesia diz que não há cobrança, e a busca não promete cancelar', async ({ page }) => {
  await createAccount(page.request, { prefix: 'cor' })
  // Só o Admin concede: aqui só a resposta muda
  await page.route('**/api/auth/me', async route => {
    const response = await route.fetch()
    const body = await response.json()
    body.user.plan = {
      ...body.user.plan,
      pro: true,
      current: { kind: 'monthly', source: 'grant', startsAt: '2026-12-31T12:00:00Z', endsAt: '2099-01-30T12:00:00Z', renewsAt: null, lifetime: false, autoRenew: false, canceledAt: null }
    }
    await route.fulfill({ response, json: body })
  })

  await page.goto('/settings')
  const menu = page.getByRole('navigation', { name: 'Conta' })
  await menu.getByRole('searchbox', { name: 'Buscar em Conta' }).fill('cancelar')
  await expect(menu.getByText('Cancelar assinatura')).toHaveCount(0)
  await menu.getByRole('button', { name: /^Plano atual/ }).click()
  await expect(planGroup(page).getByText('Cortesia até 30 de janeiro de 2099, sem nenhuma cobrança.')).toBeVisible()
})

test('o anual diz quanto custa a menos que o mensal', async ({ page }) => {
  await page.goto('/pricing')
  await expect(page.getByRole('article', { name: 'Anual', exact: true }).getByText(/^R\$\s32,90 a menos que 12 meses do mensal\.$/)).toBeVisible()
})
