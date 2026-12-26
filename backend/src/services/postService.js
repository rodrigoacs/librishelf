import { db } from '../database/connection.js'
import { POST_QUERIES as q, POST_MODERATION_QUERIES as mq, UPDATE_QUERIES as uq } from '../database/queries.js'
import * as authRepository from '../repositories/authRepository.js'
import { httpError } from '../utils/httpError.js'
import logger from '../utils/logger.js'
import STATUS from '../utils/statusCodes.js'
import * as activityService from './activityService.js'
import { sendMail } from './mailService.js'
import { toEvent } from './socialService.js'

/**
 * Posts da comunidade: o que aparece no feed e aceita curtida e comentário.
 *
 *   review  resenha                 list    lista pública
 *   read    leitura concluída       update  texto escrito ao atualizar a leitura
 *
 * Quem vê o post pode curtir e comentar (com e-mail confirmado). Comentário:
 * apaga quem escreveu ou o dono do post. Denúncia (comentário ou atualização;
 * a de resenha está em reviewService) segue a régua das resenhas:
 * AUTO_HIDE_REPORTS contas confiáveis tiram do ar até alguém revisar.
 */
export const TYPES = Object.freeze(['review', 'list', 'read', 'update'])
export const MAX_TEXT = 1000
const REASONS = ['spoiler', 'offensive', 'spam', 'other']
const MAX_NOTE = 500
const AUTO_HIDE_REPORTS = 3
const AUTO_HIDE_MIN_ACCOUNT_DAYS = 7

const notFound = () => httpError('Post não encontrado.', STATUS.NOT_FOUND, 'POST_NOT_FOUND')
const commentNotFound = () => httpError('Comentário não encontrado.', STATUS.NOT_FOUND, 'COMMENT_NOT_FOUND')

/** Texto curto (comentário ou atualização) limpo; vazio e longo demais são 400. */
export function shortText(raw) {
  const text = typeof raw === 'string' ? raw.replace(/\r\n/g, '\n').trim() : ''
  if (!text) throw httpError('Escreva o comentário.', STATUS.BAD_REQUEST, 'COMMENT_EMPTY')
  if (text.length > MAX_TEXT) {
    throw httpError(`O comentário pode ter no máximo ${MAX_TEXT} caracteres.`, STATUS.BAD_REQUEST, 'COMMENT_TOO_LONG', { max: MAX_TEXT })
  }
  return text
}

async function ensureVerified(viewerId) {
  const viewer = await authRepository.getUserById(viewerId)
  if (!viewer?.email_verified_at) {
    throw httpError('Confirme seu e-mail para curtir, comentar ou denunciar.', STATUS.FORBIDDEN, 'EMAIL_NOT_VERIFIED_POSTS')
  }
}

/** O post, se existe e o leitor pode vê-lo; senão 404 (não revela que existe). */
async function visiblePost(type, id, viewerId) {
  if (!TYPES.includes(type)) throw notFound()
  const { rows: [post] } = await db.query(q.VISIBLE, [type, id, viewerId])
  if (!post) throw notFound()
  return post
}

const commentOut = (row, viewerId, ownerId) => ({
  id: row.id,
  body: row.body,
  hasSpoiler: row.has_spoiler,
  createdAt: row.created_at,
  author: { username: row.username, isPublic: row.is_public, avatarVersion: row.avatar_version ?? null },
  mine: row.user_id === viewerId,
  canDelete: row.user_id === viewerId || ownerId === viewerId,
  ...(row.hidden ? { hidden: true } : {})
})

/** GET /posts/:type/:id → { event, comments } */
export async function get(type, id, viewerId) {
  const post = await visiblePost(type, id, viewerId)
  const [{ rows: [event] }, { rows: comments }] = await Promise.all([
    db.query(q.EVENT, [type, id, viewerId]),
    db.query(q.COMMENTS, [type, id, viewerId])
  ])
  return {
    event: { ...toEvent(event), ...(post.hidden_at ? { hidden: true } : {}) },
    comments: comments.map(row => commentOut(row, viewerId, post.user_id))
  }
}

export async function like(type, id, viewerId, liked) {
  // Descurtir sempre pode (desfaz o que já estava feito)
  if (liked) await ensureVerified(viewerId)
  const post = await visiblePost(type, id, viewerId)
  if (post.user_id === viewerId) throw httpError('Você não pode curtir o seu próprio post.', STATUS.BAD_REQUEST, 'POST_OWN')
  const { rowCount } = await db.query((liked ? q.LIKE : q.UNLIKE)[type], [id, viewerId])
  if (liked && rowCount) await activityService.onLike(post.user_id)
  const { rows } = await db.query(q.LIKE_COUNT, [type, id])
  return { liked, likeCount: rows[0].total }
}

/** raw: { body, hasSpoiler } */
export async function comment(type, id, viewerId, raw = {}) {
  const text = shortText(raw.body)
  await ensureVerified(viewerId)
  const post = await visiblePost(type, id, viewerId)
  const { rows: [created] } = await db.query(q.ADD_COMMENT[type], [id, viewerId, text, raw.hasSpoiler === true])
  const { rows: [row] } = await db.query(q.COMMENT_BY_ID, [created.id, viewerId])
  await activityService.onComment({ type, id, authorId: viewerId })
  return commentOut(row, viewerId, post.user_id)
}

export async function removeComment(commentId, viewerId) {
  const { rows } = await db.query(q.DELETE_COMMENT, [commentId, viewerId])
  if (!rows.length) throw commentNotFound()
}

// Atualizações da leitura (o livro já foi conferido por quem chama)

export async function updatesOf(bookId, userId) {
  const { rows } = await db.query(uq.OF_BOOK, [bookId, userId])
  return rows.map(row => ({
    id: row.id,
    readingId: row.reading_id,
    body: row.body,
    hasSpoiler: row.has_spoiler,
    page: row.page,
    percent: row.percent,
    createdAt: row.created_at,
    hidden: row.hidden,
    likeCount: row.like_count,
    commentCount: row.comment_count
  }))
}

export async function removeUpdate(bookId, updateId, userId) {
  const { rows } = await db.query(uq.DELETE, [updateId, bookId, userId])
  if (!rows.length) throw commentNotFound()
}

// Denúncias

/** kind: 'comment' | 'update'. { reason, note? }, uma por pessoa. */
export async function report(kind, id, viewerId, raw = {}) {
  await ensureVerified(viewerId)
  const { rows: [target] } = await db.query(mq[kind].TARGET, [id, viewerId])
  if (!target) throw commentNotFound()
  if (target.user_id === viewerId) throw httpError('Você não pode denunciar o seu próprio comentário.', STATUS.BAD_REQUEST, 'COMMENT_OWN')
  if (!REASONS.includes(raw.reason)) {
    throw httpError("Campo 'reason' inválido.", STATUS.BAD_REQUEST, 'FIELD_INVALID', { field: 'reason' })
  }
  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, MAX_NOTE) : ''

  const { rows } = await db.query(mq[kind].REPORT, [id, viewerId, raw.reason, note || null])
  if (rows.length === 0) return { reported: true, duplicate: true }

  const { rows: [{ total, trusted }] } = await db.query(mq[kind].OPEN_REPORTS, [id, AUTO_HIDE_MIN_ACCOUNT_DAYS])
  const hidden = trusted >= AUTO_HIDE_REPORTS && (await db.query(mq[kind].AUTO_HIDE, [id])).rows.length > 0
  void notifyAdmin({ username: target.username, body: target.body, hasSpoiler: target.has_spoiler, reason: raw.reason, note, total, hidden })
  return { reported: true, duplicate: false }
}

async function notifyAdmin({ username, body, hasSpoiler, reason, note, total, hidden }) {
  const to = process.env.ADMIN_EMAIL?.trim()
  if (!to) {
    logger.warn('Comentário denunciado (ADMIN_EMAIL não definido: sem e-mail)', { username, reason, total, hidden })
    return
  }
  const text = [
    `Comentário de @${username} denunciado (${reason}).`,
    `Texto${hasSpoiler ? ' (marcado como spoiler)' : ''}: ${body}`,
    note ? `Observação: ${note}` : null,
    `Denúncias abertas: ${total}${hidden ? ', ocultado automaticamente' : ''}.`,
    'Revise em Admin → Moderação → Comentários.'
  ].filter(Boolean).join('\n')
  try {
    await sendMail({ to, subject: `[Librishelf] Comentário denunciado: @${username}`, text })
  } catch (err) {
    logger.error('E-mail de denúncia de comentário não foi enviado', { username, message: err.message })
  }
}

// Moderação (admin)

/** Comentários e atualizações denunciados juntos, do mais recente para o mais antigo. */
export async function queue(status = 'open') {
  if (!['open', 'hidden', 'all'].includes(status)) {
    throw httpError("Parâmetro 'status' inválido.", STATUS.BAD_REQUEST, 'PARAM_INVALID', { param: 'status' })
  }
  const found = await Promise.all(Object.values(mq).map(({ QUEUE }) => db.query(QUEUE, [status])))
  return found.flatMap(({ rows }) => rows)
    .sort((a, b) => b.last_report_at - a.last_report_at)
    .map(row => ({
      kind: row.kind,
      id: row.id,
      userId: row.user_id,
      username: row.username,
      body: row.body,
      hasSpoiler: row.has_spoiler,
      hidden: Boolean(row.hidden_at),
      active: row.active,
      reports: { open: row.open_count, total: row.total_count, lastAt: row.last_report_at, reasons: row.reasons, notes: row.notes }
    }))
}

/** action: 'keep' (no ar, zera as denúncias) | 'hide' (fora do ar) */
export async function moderate(kind, id, action) {
  if (!Object.hasOwn(mq, kind) || !['keep', 'hide'].includes(action)) {
    throw httpError('Ação inválida.', STATUS.BAD_REQUEST, 'FIELD_INVALID', { field: 'action' })
  }
  const { rows } = await db.query(action === 'keep' ? mq[kind].SHOW : mq[kind].HIDE, [id])
  if (!rows.length) throw commentNotFound()
  return { kind, id, action }
}
