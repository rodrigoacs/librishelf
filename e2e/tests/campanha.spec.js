import { test, expect } from '../support/test.js'
import { newIdentity } from '../support/accounts.js'

// Origem do cadastro (pacote 63): o link do anúncio guarda a campanha no
// navegador, limpa a URL e o cadastro manda junto. A gravação na conta e a
// soma no Admin estão nos testes de integração (campaigns.test.js).
test('link de campanha: URL limpa, campanha vai no cadastro e sai do navegador', async ({ page }) => {
  const user = newIdentity('utm')
  const utmStored = () => page.evaluate(() => JSON.parse(localStorage.getItem('librishelf.utm'))?.utm ?? null)

  await page.goto('/?utm_source=instagram&utm_medium=paid&utm_campaign=boost-dez26')
  // Sem sessão, o / é a landing: a barra fica sem os utm_*
  await expect(page.getByRole('heading', { level: 1, name: 'Sua biblioteca pessoal, em todo lugar.' })).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  expect(await utmStored()).toEqual({ source: 'instagram', medium: 'paid', campaign: 'boost-dez26' })

  // Outra campanha depois não troca a primeira (first-touch)
  await page.goto('/register?utm_source=newsletter')
  await expect(page).toHaveURL(/\/register$/)
  expect((await utmStored()).source).toBe('instagram')

  await page.getByLabel('Nome de usuário').fill(user.username)
  await page.getByLabel('E-mail').fill(user.email)
  await page.getByLabel('Senha', { exact: true }).fill(user.password)
  await page.getByLabel('Confirmar senha').fill(user.password)
  await page.getByRole('checkbox', { name: /aceito os termos de uso/ }).check()

  const sent = page.waitForRequest(req => req.url().endsWith('/api/auth/register') && req.method() === 'POST')
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  expect((await sent).postDataJSON().utm).toEqual({ source: 'instagram', medium: 'paid', campaign: 'boost-dez26' })

  await expect(page.getByText('Conta criada. Enviamos um link para confirmar seu e-mail.')).toBeVisible()
  expect(await utmStored()).toBeNull()
})
