import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'

const CSV = 'Título;Autor\nVidas Secas;Graciliano Ramos\nO Cortiço;Aluísio Azevedo\n'

test('importação: a origem muda os passos e a planilha leva à prévia', async ({ page }) => {
  await createAccount(page.request, { prefix: 'imp' })
  await page.goto('/import')

  const sources = page.getByRole('group', { name: 'De onde vêm seus livros?' })
  await expect(sources.getByRole('radio', { name: /Goodreads/ })).toBeChecked()
  await expect(page.getByText('Abra o Goodreads no computador')).toBeVisible()

  await sources.getByText('Skoob').click()
  await expect(page.getByRole('link', { name: 'Ver o passo a passo' })).toHaveAttribute('href', '/import/skoob')

  await sources.getByText('Planilha ou outro app').click()
  await expect(page.getByText('Deixe um livro por linha')).toBeVisible()
  await page.getByLabel('Escolher arquivo .csv').setInputFiles({ name: 'livros.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) })
  await expect(page.getByRole('heading', { name: 'Prévia' })).toBeVisible()
  await expect(page.getByText('Vidas Secas')).toBeVisible()
})

test('importação: soltar o arquivo vale na tela inteira', async ({ page }) => {
  await createAccount(page.request, { prefix: 'sol' })
  await page.goto('/import')
  await expect(page.getByText('De onde vêm seus livros?')).toBeVisible()

  const drop = name => page.evaluate(([name, csv]) => {
    const data = new DataTransfer()
    data.items.add(new File([csv], name, { type: name.endsWith('.csv') ? 'text/csv' : 'image/png' }))
    document.querySelector('h1').dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
  }, [name, CSV])

  await drop('capa.png')
  await expect(page.getByText('Envie um arquivo CSV.')).toBeVisible()
  await drop('livros.csv')
  await expect(page.getByRole('heading', { name: 'Prévia' })).toBeVisible()
})
