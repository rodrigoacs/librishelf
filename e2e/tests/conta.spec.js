import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'

test('conta: seções, busca e o link antigo dos e-mails', async ({ page }, info) => {
  await createAccount(page.request, { prefix: 'cta' })
  await page.goto('/settings')
  const menu = page.getByRole('navigation', { name: 'Conta' })

  await menu.getByRole('button', { name: /^Página pública/ }).click()
  await expect(page).toHaveURL(/section=public/)
  await expect(page.getByRole('switch', { name: 'Tornar minha biblioteca pública' })).toBeVisible()
  if (info.project.name !== 'desktop') {
    await expect(menu).toHaveCount(0)
    await page.getByRole('button', { name: 'Voltar para Conta' }).click()
    await expect(page).toHaveURL(/\/settings$/)
  }

  await menu.getByRole('searchbox', { name: 'Buscar em Conta' }).fill('historico')
  await menu.getByRole('button', { name: /^Histórico de cobranças/ }).click()
  await expect(page.getByRole('region', { name: 'Plano' }).getByRole('button', { name: /^Plano atual/ })).toBeVisible()

  // Descadastro por e-mail: a âncora abre a seção certa
  await page.goto('/settings#settings-notifications')
  await expect(page.locator('#settings-notifications').getByRole('switch')).toBeVisible()
})
