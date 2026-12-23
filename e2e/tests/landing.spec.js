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
  await expect(page.getByRole('heading', { level: 2, name: 'Para quem tem mais livros do que memória' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Janela Adicionar livro/ })).toBeVisible()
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

test('estante: emprestar mostra a ficha, devolver desfaz e as setas andam entre os livros', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('list', { name: /^Livros do momento/ }).getByText('Emprestado para Ana')).toBeVisible()
  const shelf = page.getByRole('list', { name: /^Clássicos/ })

  await shelf.getByRole('button', { name: 'Emprestar A hora da estrela, de Clarice Lispector' }).click()
  await expect(page.getByText(/^A hora da estrela emprestado para João até \d+ de [a-zç]+\.$/)).toBeVisible()
  await expect(shelf.getByRole('button', { name: 'Devolver' })).toHaveCount(1)
  await expect(shelf.getByRole('button', { name: 'Devolver' })).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(page.getByText('A hora da estrela voltou para a estante.')).toBeVisible()
  await expect(shelf.getByRole('button', { name: 'Devolver' })).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await expect(shelf.getByRole('button', { name: /Emprestar O Hobbit/ })).toBeFocused()
})

test('largo: a estante e o rodapé cabem na largura do conteúdo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no celular a estante rola de ponta a ponta')
  for (const width of [1024, 1280, 2560]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.locator('.books .book').last().waitFor({ state: 'attached' })
    const right = selector => page.locator(selector).evaluateAll(els => Math.max(...els.map(el => el.getBoundingClientRect().right)))
    const limit = await right('.landing-pricing') + 1
    expect(await right('.plank')).toBeLessThanOrEqual(limit)
    expect(await right('.books li')).toBeLessThanOrEqual(limit)
    expect(await right('.landing-footer > *')).toBeLessThanOrEqual(limit)
    expect(await page.locator('.landing-footer').evaluate(el => el.clientHeight)).toBeLessThan(60)
  }
})

test('página pública: a prévia acompanha o nome digitado', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Veja como ficaria a sua').fill('José Lima!')
  const preview = page.getByRole('group', { name: 'Prévia da página pública' })
  await expect(preview.getByText('Biblioteca de JoséLima')).toBeVisible()
  await expect(preview.getByText('librishelf.com/u/JoséLima')).toBeVisible()
  // A página corta o que sobra para o lado: a prévia precisa caber na tela
  const { x, width } = await preview.boundingBox()
  expect(x + width).toBeLessThanOrEqual(page.viewportSize().width)
})

test('largo: os atalhos do topo levam à seção, abaixo da barra presa', async ({ page, isMobile }) => {
  test.skip(isMobile, 'os atalhos só aparecem no largo')
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('link', { name: 'Preço' }).click()
  await expect(page).toHaveURL(/#pricing$/)
  await expect.poll(() => page.locator('#pricing').evaluate(el => Math.round(el.getBoundingClientRect().top))).toBeLessThan(160)
  expect(await page.locator('#pricing').evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThan(69)
})

test('celular: "Criar conta grátis" fica embaixo durante a rolagem e some no fim', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'no largo a barra do topo é que fica presa')
  const bar = page.locator('.landing-sticky-cta').getByRole('link', { name: 'Criar conta grátis' })
  await page.goto('/')
  await expect(page.getByRole('heading', HERO)).toBeVisible()
  await expect(bar).toHaveCount(0)

  await page.getByRole('heading', { level: 2, name: 'O que mais dá para fazer' }).scrollIntoViewIfNeeded()
  await expect(bar).toBeVisible()

  await page.getByRole('heading', { level: 2, name: 'Comece pela sua estante' }).scrollIntoViewIfNeeded()
  await expect(bar).toHaveCount(0)
})
