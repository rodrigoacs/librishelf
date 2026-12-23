import { request } from '@playwright/test'
import { test, expect } from '../support/test.js'
import { createAccount } from '../support/accounts.js'
import { BASE_URL } from '../support/env.js'

/** Conta nova, noutra sessão, que pede para seguir `username`. */
async function followerOf(username) {
  const api = await request.newContext({ baseURL: BASE_URL })
  const user = await createAccount(api, { prefix: 'seg' })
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
  const second = await followerOf(owner.username)

  // O aviso do Início já abre com todos os pedidos
  await page.goto('/community?tab=requests')
  const requests = page.getByRole('region', { name: '2 pessoas querem seguir você' })
  await expect(requests.getByRole('listitem')).toHaveCount(2)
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
