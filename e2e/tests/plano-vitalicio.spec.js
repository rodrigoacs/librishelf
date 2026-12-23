import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'

test('quem tem o Pro para sempre vê o que já é seu, com as ofertas fechadas', async ({ page }) => {
  await createAccount(page.request, { prefix: 'vit' })
  // A Vanguarda depende das 100 primeiras contas: aqui só a resposta muda
  await page.route('**/api/auth/me', async route => {
    const response = await route.fetch()
    const body = await response.json()
    body.user.plan = {
      ...body.user.plan,
      pro: true,
      current: { kind: 'vanguarda', source: 'grant', startsAt: '2026-12-01T00:00:00Z', endsAt: null, lifetime: true, autoRenew: false, canceledAt: null }
    }
    await route.fulfill({ response, json: body })
  })

  await page.goto('/pricing')
  await expect(page.getByRole('heading', { level: 1, name: 'Seu plano' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Você já tem tudo do Pro, para sempre.' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'Anual', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: /Ver os planos à venda/ }).click()
  await expect(page.getByRole('article', { name: 'Anual', exact: true })).toBeVisible()

  await page.getByRole('link', { name: /Estatísticas avançadas/ }).click()
  await expect(page).toHaveURL(/\/dashboard\?tab=habits$/)
})
