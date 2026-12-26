import { db } from "../database/connection.js"
import { AUTH_QUERIES as q, TOKEN_QUERIES } from "../database/queries.js"
import { transaction } from "./proGrantRepository.js"

async function getUserByLogin(login) {
  const result = await db.query(q.FIND_USER_FOR_LOGIN, [login])
  return result.rows[0] || null
}

// Só pelo nome de usuário (sem e-mail): usado nas rotas públicas, para que
// /public/u/<e-mail> não sirva de oráculo de "esse e-mail tem conta?".
async function getUserByName(name) {
  const result = await db.query(q.FIND_USER_BY_NAME, [name])
  return result.rows[0] || null
}

async function getUserById(id) {
  const result = await db.query(q.FIND_USER_BY_ID, [id])
  return result.rows[0] || null
}

async function markLogin(id) {
  await db.query(q.MARK_LOGIN, [id])
}

async function markSeen(id) {
  await db.query(q.MARK_SEEN, [id])
}

async function getSessionById(id, jti) {
  const result = await db.query(q.FIND_SESSION_BY_ID, [id, jti])
  return result.rows[0] || null
}

/** expiresAt: o exp do JWT (segundos Unix). */
async function revokeSession(jti, userId, expiresAt) {
  await db.query(q.REVOKE_SESSION, [jti, userId, expiresAt])
}

async function getPasswordHashById(id) {
  const result = await db.query(q.FIND_PASSWORD_HASH_BY_ID, [id])
  return result.rows[0] || null
}

async function getUserByEmail(email) {
  const result = await db.query(q.FIND_USER_BY_EMAIL, [email])
  return result.rows[0] || null
}

/** Para quem e em que idioma mandar um aviso da conta. */
async function getMailTarget(id) {
  const { rows } = await db.query(q.MAIL_TARGET, [id])
  return rows[0] ?? null
}

async function markEmailVerified(id, client = db) {
  const result = await client.query(q.MARK_EMAIL_VERIFIED, [id])
  return result.rows[0] || null
}

/** Dentro de transação: trava a linha da conta até o COMMIT. */
async function lockUser(id, client) {
  await client.query(q.LOCK_USER, [id])
}

/** Cria a conta já com o aceite dos termos na versão `termsVersion`. */
/** utm: { source, medium, campaign, content, term } já validado (utils/utm.js). */
async function createUser(username, hashedPassword, email, termsVersion, utm = {}) {
  const result = await db.query(q.CREATE_USER, [
    username, hashedPassword, email, termsVersion,
    utm.source ?? null, utm.medium ?? null, utm.campaign ?? null, utm.content ?? null, utm.term ?? null
  ])
  return result.rows[0]
}

/** changedAt: relógio da API, comparado com o iat dos tokens (middlewares/auth.js). */
async function updatePassword(id, hashedPassword, { changedAt = new Date(), client = db } = {}) {
  const result = await client.query(q.UPDATE_PASSWORD, [id, hashedPassword, changedAt])
  return result.rows[0] || null
}

async function setPrivacy(id, { isPublic, showInCommunity, showActivity, allowIndexing, followApproval }) {
  const result = await db.query(q.SET_PRIVACY, [id, isPublic, showInCommunity, showActivity, allowIndexing, followApproval])
  return result.rows[0] || null
}

/**
 * Remove o usuário e devolve os ids dos livros que ele tinha, para o service
 * apagar as capas do disco. Livros e vínculos saem pelo ON DELETE CASCADE.
 */
async function deleteUser(id) {
  const client = await db.connect()

  try {
    await client.query('BEGIN')
    const { rows } = await client.query(q.LIST_BOOK_IDS_BY_USER, [id])
    await client.query(q.DELETE_USER, [id])
    await client.query('COMMIT')
    return rows.map(row => row.id)
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

/** Outro usuário já usa este e-mail ou nome (sem diferenciar maiúsculas)? */
async function isEmailTaken(email, exceptId) {
  const result = await db.query(q.EMAIL_TAKEN, [email, exceptId])
  return result.rowCount > 0
}

async function isNameTaken(name, exceptId) {
  const result = await db.query(q.NAME_TAKEN, [name, exceptId])
  return result.rowCount > 0
}

/**
 * Troca o e-mail e apaga os links pendentes (senha e confirmação): eles foram
 * para a caixa antiga e não provam nada sobre a nova.
 */
async function updateEmail(id, email) {
  return transaction(async (client) => {
    const { rows } = await client.query(q.UPDATE_EMAIL, [id, email])
    await client.query(TOKEN_QUERIES.DELETE_ALL_UNUSED, [id])
    return rows[0] ?? null
  })
}

async function updateName(id, name) {
  const result = await db.query(q.UPDATE_NAME, [id, name])
  return result.rows[0] ?? null
}

export {
  isEmailTaken,
  isNameTaken,
  updateEmail,
  updateName,
  getUserByLogin,
  getUserByName,
  markLogin,
  markSeen,
  getUserById,
  getUserByEmail,
  getMailTarget,
  lockUser,
  markEmailVerified,
  getSessionById,
  revokeSession,
  getPasswordHashById,
  createUser,
  updatePassword,
  setPrivacy,
  deleteUser
}
