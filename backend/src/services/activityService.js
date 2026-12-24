import { db } from '../database/connection.js'
import { ACTIVITY_QUERIES as q } from '../database/queries.js'
import { schedulePostPush } from './pushService.js'

/**
 * Avisos de curtidas, comentários, respostas e seguidores novos, agrupados
 * por post ("@bia e mais 3 curtiram…"). Não há tabela de avisos: ver
 * database/queries/activity.js.
 */
export async function list(userId) {
  const { rows } = await db.query(q.LIST, [userId])
  return rows.map(row => ({
    kind: row.kind,
    at: row.at,
    unread: row.unread,
    people: row.people,
    actors: row.actors,
    ...(row.post_id ? { post: { type: row.post_type, id: row.post_id, title: row.title } } : {}),
    ...(row.body ? { body: row.body } : {})
  }))
}

export async function unreadCount(userId) {
  const { rows } = await db.query(q.UNREAD, [userId])
  return rows[0].total
}

export async function markSeen(userId) {
  await db.query(q.SEEN, [userId])
}

/** Curtiram: o dono do post é avisado no celular daqui a pouco, tudo junto. */
export function onLike(ownerId) {
  return schedulePostPush(ownerId, 'like')
}

export async function onComment({ type, id, authorId }) {
  const { rows } = await db.query(q.AUDIENCE, [type, id, authorId])
  await Promise.all(rows.map(({ id: userId }) => schedulePostPush(userId, 'comment')))
}
