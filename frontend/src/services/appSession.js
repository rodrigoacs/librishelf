/**
 * Sessão no app das lojas: o token fica no armazenamento seguro do aparelho
 * (Keychain/Keystore) e vai no Authorization. No site nada disso é usado: o
 * cookie httpOnly cuida de tudo e estas funções devolvem vazio.
 */
const KEY = 'session'

let client = '' // 'ios/1.0.0'
let storage = null // { get, set, remove } assíncronos (services/native/boot.js)
let token = null
let mediaToken = null

export async function startAppSession({ platform, version, store }) {
  client = `${platform}/${version}`
  storage = store
  token = await storage.get(KEY).catch(() => null)
}

export function appHeaders() {
  if (!client) return {}
  return { 'X-Librishelf-App': client, ...(token && { Authorization: `Bearer ${token}` }) }
}

/** Resposta do login, da troca de senha ou nome e do /auth/me: guarda o que veio de novo. */
export async function receiveSession({ token: next, mediaToken: media } = {}) {
  if (!client) return
  if (media) mediaToken = media
  if (!next || next === token) return
  token = next
  await storage.set(KEY, next)
}

export async function forgetSession() {
  if (!client) return
  token = null
  mediaToken = null
  await storage.remove(KEY)
}

/** A <img> não manda Authorization: no app, a imagem leva um token só de leitura na URL. */
export function withMedia(url) {
  if (!url || !mediaToken) return url
  return `${url}${url.includes('?') ? '&' : '?'}media=${encodeURIComponent(mediaToken)}`
}
