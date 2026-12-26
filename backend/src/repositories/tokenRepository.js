import { db } from '../database/connection.js'
import { TOKEN_QUERIES as q } from '../database/queries.js'
import { lockUser } from './authRepository.js'
import { transaction } from './proGrantRepository.js'

/** Cria um link novo e invalida os anteriores do mesmo tipo (só o último vale). */
export async function replaceToken(userId, purpose, tokenHash, expiresAt) {
  const client = await db.connect()
  try {
    await client.query('BEGIN')
    await client.query(q.DELETE_UNUSED, [userId, purpose])
    await client.query(q.INSERT, [userId, purpose, tokenHash, expiresAt])
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

/** Dono de um link ainda válido, sem gastar o link; senão null. */
export async function findTokenOwner(tokenHash, purpose, client = db) {
  const { rows } = await client.query(q.FIND_OWNER, [tokenHash, purpose])
  return rows[0]?.user_id ?? null
}

/**
 * Gasta o link (uma vez só, se ainda válido) e roda `apply(userId, client)` na
 * mesma transação, com a conta travada: a troca de e-mail, que apaga os links,
 * vem inteira antes ou inteira depois. → user_id, ou null se o link não vale.
 */
export async function consumeToken(tokenHash, purpose, apply) {
  return transaction(async (client) => {
    const userId = await findTokenOwner(tokenHash, purpose, client)
    if (!userId) return null
    await lockUser(userId, client)
    const { rows } = await client.query(q.CONSUME, [tokenHash, purpose])
    if (!rows[0]) return null
    await apply(userId, client)
    return userId
  })
}

/** Limpeza: links vencidos ou usados há mais de 7 dias. */
/** Links de e-mail velhos e sessões encerradas já vencidas. → linhas removidas */
export async function deleteStale() {
  const { rowCount } = await db.query(q.DELETE_STALE)
  const { rowCount: revoked } = await db.query(q.DELETE_EXPIRED_REVOCATIONS)
  return rowCount + revoked
}
