import { test, expect } from '../support/test.js'

// Licença do código (AGPL): o aviso precisa estar à mão em toda versão, com o
// link do código. A lista de bibliotecas sai do build (licenses.txt).
test('licença e créditos: aviso, link do código e licença das bibliotecas', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Documentos legais' }).getByRole('link', { name: 'Licença' }).click()
  await expect(page).toHaveURL(/\/license$/)
  await expect(page).toHaveTitle('Licença e créditos · Librishelf')
  await expect(page.getByRole('heading', { level: 1, name: 'Licença e créditos' })).toBeVisible()

  await expect(page.getByText(/^Copyright © .+ Rodrigo Soares\.$/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'github.com/rodrigoacs/librishelf' }).first())
    .toHaveAttribute('href', 'https://github.com/rodrigoacs/librishelf')
  await expect(page.getByRole('link', { name: 'GNU Affero General Public License' })).toBeVisible()
  // Os Termos têm data e aviso de rascunho; a licença do código, não
  await expect(page.getByText(/Última atualização/)).toHaveCount(0)

  const library = page.getByRole('button', { name: /vue-router/ })
  await expect(library).toHaveAttribute('aria-expanded', 'false')
  await library.click()
  await expect(library).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText(/Eduardo San Martin Morote/)).toBeVisible()
})
