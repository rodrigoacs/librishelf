import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { JWT_ALGORITHMS, purposeKey, sessionKey } from './keys.js'

const DAY_SECONDS = 24 * 60 * 60
const WEB_TTL = 7 * DAY_SECONDS
const APP_TTL = 90 * DAY_SECONDS
// Token do app com mais de uma semana é trocado no próximo /auth/me
const APP_RENEW_AFTER = 7 * DAY_SECONDS

const nowSeconds = () => Math.floor(Date.now() / 1000)
const mediaKey = () => purposeKey('media')

/**
 * Token da sessão. O jti identifica a sessão: "Sair" guarda o jti em
 * revoked_sessions e o middleware passa a recusá-lo.
 *
 *   site → cookie httpOnly, 7 dias
 *   app  → { app: true }, 90 dias, no armazenamento seguro do aparelho. Ao
 *          renovar, o jti continua o mesmo: sair encerra todas as cópias.
 */
export function issueSessionToken({ id, name }, { app = false, jti } = {}) {
  return jwt.sign(
    { id, username: name, ...(app && { app: true }) },
    sessionKey(),
    { expiresIn: app ? APP_TTL : WEB_TTL, algorithm: 'HS256', jwtid: jti ?? crypto.randomBytes(16).toString('base64url') }
  )
}

/** Sessão do app perto de completar uma semana: token novo; senão, undefined. */
export function renewAppToken(session, name) {
  if (session.app !== true || nowSeconds() - session.iat < APP_RENEW_AFTER) return undefined
  return issueSessionToken({ id: session.id, name }, { app: true, jti: session.jti })
}

/**
 * Token das imagens privadas no app: a <img> não manda Authorization, então
 * ele vai na URL (?media=). Só serve para ler imagem (middlewares/auth.js),
 * vence em até dois dias e cai junto com a sessão. Sai igual o dia todo, para
 * a URL não mudar e o cache da imagem valer.
 */
export function issueMediaToken({ id, jti, iat }) {
  const exp = (Math.floor(nowSeconds() / DAY_SECONDS) + 2) * DAY_SECONDS
  return jwt.sign({ id, jti, iat, exp }, mediaKey(), { algorithm: 'HS256' })
}

export function verifyMediaToken(token) {
  return jwt.verify(token, mediaKey(), { algorithms: JWT_ALGORITHMS })
}
