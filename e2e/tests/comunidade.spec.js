import { request } from '@playwright/test'
import { test, expect } from '../support/test.js'
import { createAccount, login } from '../support/accounts.js'
import { addBook } from '../support/library.js'
import { BASE_URL } from '../support/env.js'

/** Conta nova, noutra sessão, que pede para seguir `username`. */
async function followerOf(username, prefix = 'seg') {
  const api = await request.newContext({ baseURL: BASE_URL })
  const user = await createAccount(api, { prefix })
  const res = await api.post(`/api/social/follow/${username}`)
  expect(res.ok(), await res.text()).toBeTruthy()
  await api.dispose()
  return user
}

test('comunidade: responder aos pedidos para seguir em cima do feed', async ({ page }) => {
  const owner = await createAccount(page.request, { prefix: 'dona' })
  const allowed = await page.request.patch('/api/auth/me/visibility', { data: { showActivity: true } })
  expect(allowed.ok(), await allowed.text()).toBeTruthy()
  const first = await followerOf(owner.username)
  const second = await followerOf(owner.username, 'leitoradenomecomprido')

  // O aviso do Início já abre com todos os pedidos
  await page.goto('/community?tab=requests')
  const requests = page.getByRole('region', { name: '2 pessoas querem seguir você' })
  await expect(requests.getByRole('listitem')).toHaveCount(2)
  // Nome comprido não empurra a resposta para fora do cartão
  const card = await requests.boundingBox()
  const accept = await requests.getByRole('button', { name: `Aceitar @${second.username}` }).boundingBox()
  expect(accept.x + accept.width).toBeLessThanOrEqual(card.x + card.width)
  await requests.getByRole('button', { name: 'Ver menos' }).click()
  await expect(requests.getByRole('listitem')).toHaveCount(1)
  await requests.getByRole('button', { name: 'Ver todas' }).click()

  await requests.getByRole('button', { name: `Recusar @${second.username}` }).click()
  const left = page.getByRole('region', { name: '1 pessoa quer seguir você' })
  await left.getByRole('button', { name: `Aceitar @${first.username}` }).click()
  await expect(left).toHaveCount(0)

  await page.getByRole('tab', { name: 'Seguidores' }).click()
  await expect(page.getByRole('tabpanel', { name: 'Seguidores' }).getByText(`@${first.username}`)).toBeVisible()
})

test('comunidade: comentar a leitura, curtir e responder no feed', async ({ page }) => {
  // Quem escreve: participa da comunidade e está lendo um livro
  const writer = await createAccount(page.request, { prefix: 'esc' })
  await page.request.patch('/api/auth/me/visibility', { data: { isPublic: true, showActivity: true } })
  const { bookId } = await addBook(page.request, { title: 'Torto arado', author: 'Itamar Vieira Junior', pages: 264 })
  await page.request.patch(`/api/library/${bookId}/status`, { data: { status: 'reading' } })

  await page.goto('/')
  await page.getByRole('button', { name: 'Atualizar página de Torto arado' }).click()
  const card = page.getByRole('article')
  await card.getByLabel('Página atual').fill('132')
  await card.getByRole('textbox', { name: 'Comentário sobre a leitura' }).fill('A voz da Bibiana me pegou de vez.')
  await expect(card.getByText('Aparece no feed de quem segue você.')).toBeVisible()
  await card.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Comentário publicado')).toBeVisible()

  // Quem segue (biblioteca pública: entra na hora) vê, curte e responde
  await page.request.post('/api/auth/logout')
  const reader = await createAccount(page.request, { prefix: 'lei' })
  expect((await (await page.request.post(`/api/social/follow/${writer.username}`)).json()).status).toBe('accepted')
  await page.goto('/community')
  const post = page.getByRole('listitem').filter({ hasText: 'comentou a leitura de Torto arado' })
  await expect(post).toContainText('Página 132 de 264')
  await post.getByRole('button', { name: 'Curtir' }).click()
  await expect(post.getByRole('button', { name: 'Descurtir' })).toContainText('1')
  await post.getByRole('button', { name: 'Comentar' }).click()

  const sheet = page.getByRole('dialog', { name: 'Comentários' })
  await expect(sheet.getByText('Ainda não há comentários.')).toBeVisible()
  await sheet.getByRole('textbox', { name: 'Escreva um comentário' }).fill('Também fiquei assim nessa parte.')
  await sheet.getByRole('button', { name: 'Enviar' }).click()
  await expect(sheet.getByRole('list', { name: 'Comentários' }).getByRole('listitem')).toContainText(`@${reader.username}`)
  await sheet.getByRole('button', { name: 'Fechar' }).click()
  await expect(sheet).toBeHidden()
  await expect(post.getByRole('button', { name: '1 comentário' })).toBeVisible()

  // De volta a quem escreveu: o sino avisa e leva ao post
  await login(page.request, writer)
  await page.goto('/community')
  await page.getByRole('button', { name: /^Avisos, \d novos$/ }).click()
  const notices = page.getByRole('dialog', { name: 'Avisos' })
  await expect(notices.getByRole('button', { name: `@${reader.username} curtiu Torto arado` })).toBeVisible()
  await notices.getByRole('button', { name: `@${reader.username} comentou em Torto arado` }).click()
  await expect(sheet.getByText('Também fiquei assim nessa parte.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.getByRole('button', { name: 'Avisos', exact: true })).toBeVisible()

  // A resposta também está no livro aberto
  await page.goto(`/books?book=${bookId}`)
  const mine = page.getByRole('region', { name: 'Comentários da leitura' })
  await mine.getByRole('button', { name: '1 comentário' }).click()
  await expect(sheet.getByText('Também fiquei assim nessa parte.')).toBeVisible()
})

test('comunidade: o comentário da leitura não some sem perguntar', async ({ page }) => {
  await createAccount(page.request, { prefix: 'ras' })
  const { bookId } = await addBook(page.request, { title: 'Torto arado', author: 'Itamar Vieira Junior', pages: 264 })
  await page.request.patch(`/api/library/${bookId}/status`, { data: { status: 'reading' } })

  await page.goto('/')
  const update = page.getByRole('button', { name: 'Atualizar página de Torto arado' })
  await update.click()
  const comment = page.getByRole('article').getByRole('textbox', { name: 'Comentário sobre a leitura' })
  await comment.fill('Escrevi bastante aqui.')
  await page.getByRole('article').getByRole('button', { name: 'Cancelar' }).click()
  const ask = page.getByRole('dialog', { name: 'Descartar alterações?' })
  await ask.getByRole('button', { name: 'Continuar editando' }).click()
  // O título some antes de a janela terminar de fechar: espera a janela
  await expect(page.locator('.confirm-dialog')).toHaveCount(0)
  await expect(comment).toHaveValue('Escrevi bastante aqui.')

  await comment.press('Escape')
  await ask.getByRole('button', { name: 'Descartar' }).click()
  await expect(comment).toHaveCount(0)
  await expect(update).toBeFocused()

  // No livro aberto, fechar também pergunta
  await page.goto(`/books?book=${bookId}`)
  const book = page.getByRole('dialog', { name: 'Torto arado' })
  await book.getByRole('button', { name: /Atualizar/ }).click()
  await book.getByRole('textbox', { name: 'Comentário sobre a leitura' }).fill('Outro texto.')
  await page.keyboard.press('Escape')
  await ask.getByRole('button', { name: 'Descartar' }).click()
  await expect(book.getByRole('textbox', { name: 'Comentário sobre a leitura' })).toHaveCount(0)
})

test('comunidade: spoiler no comentário e denúncia da resenha pelo feed', async ({ page }) => {
  const writer = await createAccount(page.request, { prefix: 'res' })
  await page.request.patch('/api/auth/me/visibility', { data: { isPublic: true, showActivity: true } })
  const { bookId } = await addBook(page.request, { title: 'Dom Casmurro', author: 'Machado de Assis' })
  await page.request.put(`/api/library/${bookId}/review`, { data: { body: 'O narrador esconde o jogo.' } })

  const reader = await createAccount(page.request, { prefix: 'den' })
  await page.request.post(`/api/social/follow/${writer.username}`)
  await page.goto('/community')
  const post = page.getByRole('listitem').filter({ hasText: 'resenhou Dom Casmurro' })
  // O perfil não tem menu nem barra de abas: o voltar é o do topo
  await post.getByRole('link', { name: `@${writer.username}` }).click()
  await expect(page).toHaveURL(`/u/${writer.username}`)
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL(/\/community/)
  await post.getByRole('button', { name: 'Comentar' }).click()
  const sheet = page.getByRole('dialog', { name: 'Comentários' })
  const field = sheet.getByRole('textbox', { name: 'Escreva um comentário' })

  // Acima do limite: avisa em vez de cortar, e não envia
  await field.fill('a'.repeat(1001))
  await expect(sheet.getByRole('alert')).toHaveText('O comentário pode ter no máximo 1000 caracteres.')
  await field.fill('No fim, a dúvida fica.')
  await sheet.getByRole('checkbox', { name: 'Contém spoiler' }).check()
  await sheet.getByRole('button', { name: 'Enviar' }).click()
  await expect(sheet.getByRole('status')).toHaveText('Comentário enviado')
  await expect(field).toBeFocused()

  // Denúncia: sem motivo marcado de saída
  await sheet.getByRole('button', { name: 'Denunciar resenha' }).click()
  const report = page.getByRole('dialog', { name: 'Denunciar resenha' })
  await report.getByRole('button', { name: 'Enviar denúncia' }).click()
  await expect(report.getByRole('alert')).toHaveText('Escolha um motivo.')
  await report.getByRole('radio', { name: 'Spam ou propaganda' }).check()
  await report.getByRole('button', { name: 'Enviar denúncia' }).click()
  await expect(report).toBeHidden()
  await expect(page.getByText(/Denúncia enviada/)).toBeVisible()

  // Quem escreveu a resenha só lê o comentário se pedir
  await login(page.request, writer)
  await page.goto('/community')
  await page.getByRole('button', { name: /^Avisos/ }).click()
  await page.getByRole('dialog', { name: 'Avisos' }).getByRole('button', { name: `@${reader.username} comentou em Dom Casmurro` }).click()
  await expect(sheet.getByText('No fim, a dúvida fica.')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Contém spoiler: mostrar' }).click()
  await expect(sheet.getByText('No fim, a dúvida fica.')).toBeVisible()
})
