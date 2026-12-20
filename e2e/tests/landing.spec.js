import { test, expect } from '../support/test.js'
import { createAccount, newIdentity } from '../support/accounts.js'

// Landing (a rota / sem sessão): o que o visitante vê, os links e o ?ref= de
// divulgação indo junto no cadastro. A tradução do ref em source + medium e a
// soma no Admin estão nos testes de integração (campaigns.test.js).
const HERO = { level: 1, name: 'Sua biblioteca pessoal, em todo lugar.' }

test('visitante vê a landing e os links de Entrar, Termos e Privacidade funcionam', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', HERO)).toBeVisible()
  await expect(page).toHaveTitle('Sua biblioteca pessoal, em todo lugar · Librishelf')
  await expect(page.getByRole('heading', { level: 2, name: 'O que dá para fazer' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Tela de Início no celular/ })).toBeVisible()
  // Sem o menu do app (barra de abas ou menu lateral)
  await expect(page.getByRole('link', { name: 'Biblioteca', exact: true })).toHaveCount(0)

  const footer = page.getByRole('navigation', { name: 'Documentos legais' })
  await footer.getByRole('link', { name: 'Termos de uso' }).click()
  await expect(page).toHaveURL(/\/terms$/)
  await page.goBack()
  await expect(page.getByRole('heading', HERO)).toBeVisible()
  await footer.getByRole('link', { name: 'Privacidade', exact: true }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await page.goBack()
  await expect(page.getByRole('heading', HERO)).toBeVisible()

  await page.getByRole('link', { name: 'Entrar', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
})

test('"Criar conta" leva ao cadastro e o ?ref= vai junto', async ({ page }) => {
  const user = newIdentity('ref')
  await page.goto('/?ref=ig-anuncio')
  await expect(page.getByRole('heading', HERO)).toBeVisible()
  expect(new URL(page.url()).search).toBe('')

  await page.getByRole('link', { name: 'Criar conta grátis' }).first().click()
  await expect(page).toHaveURL(/\/register$/)

  await page.getByLabel('Nome de usuário').fill(user.username)
  await page.getByLabel('E-mail').fill(user.email)
  await page.getByLabel('Senha', { exact: true }).fill(user.password)
  await page.getByLabel('Confirmar senha').fill(user.password)
  await page.getByRole('checkbox', { name: /aceito os termos de uso/ }).check()

  const sent = page.waitForRequest(req => req.url().endsWith('/api/auth/register') && req.method() === 'POST')
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  expect((await sent).postDataJSON().utm).toEqual({ ref: 'ig-anuncio' })
  await expect(page.getByText('Conta criada. Enviamos um link para confirmar seu e-mail.')).toBeVisible()
})

test('com sessão, o / é o Início', async ({ page }) => {
  await createAccount(page.request, { prefix: 'raiz' })
  await page.goto('/')
  await expect(page).toHaveURL(/\/$/)
  await expect(page).toHaveTitle('Início · Librishelf')
  await expect(page.getByRole('heading', HERO)).toHaveCount(0)
})

test('Vanguarda: o número vem do servidor e o bloco some sem vagas ou sem resposta', async ({ page }) => {
  const title = { level: 2, name: /Os 100 primeiros leitores/ }
  const answer = response => page.route('**/api/plan/vanguarda', route => route.fulfill(response))

  await answer({ json: { slotsLeft: 42 } })
  await page.goto('/')
  await expect(page.getByRole('heading', title)).toBeVisible()
  await expect(page.getByText('Restam 42 vagas')).toBeVisible()

  await page.unrouteAll()
  await answer({ json: { slotsLeft: 0 } })
  await page.reload()
  await expect(page.getByRole('heading', HERO)).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Seus livros, suas regras' })).toBeVisible()
  await expect(page.getByRole('heading', title)).toHaveCount(0)

  await page.unrouteAll()
  await answer({ status: 503, json: { error: 'fora do ar' } })
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: 'Seus livros, suas regras' })).toBeVisible()
  await expect(page.getByRole('heading', title)).toHaveCount(0)
})

test('celular: "Criar conta grátis" fica embaixo durante a rolagem e some no fim', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'no largo a barra do topo é que fica presa')
  const bar = page.locator('.landing-sticky-cta').getByRole('link', { name: 'Criar conta grátis' })
  await page.goto('/')
  await expect(page.getByRole('heading', HERO)).toBeVisible()
  await expect(bar).toHaveCount(0)

  await page.getByRole('heading', { level: 2, name: 'O que dá para fazer' }).scrollIntoViewIfNeeded()
  await expect(bar).toBeVisible()

  await page.getByRole('heading', { level: 2, name: 'Comece pela sua estante' }).scrollIntoViewIfNeeded()
  await expect(bar).toHaveCount(0)
})
