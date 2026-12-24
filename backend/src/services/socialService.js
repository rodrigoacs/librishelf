import * as activityService from './activityService.js'
import * as socialRepository from '../repositories/socialRepository.js'
import * as authRepository from '../repositories/authRepository.js'
import STATUS from '../utils/statusCodes.js'
import { httpError } from '../utils/httpError.js'
import * as followEmails from './followEmailService.js'
import * as push from './pushService.js'

const FEED_PAGE_SIZE = 30

/** Avisos por e-mail e no celular (se a pessoa quer); não espera o envio. */
function announce(userId, kind, actorId) {
  void followEmails.notify(userId, kind, actorId)
  void push.notifyFollow(userId, kind, actorId)
}

// Mesmo erro para "não existe" e "não aceita seguidores": não confirma contas.
const NOT_AVAILABLE = 'Leitor não encontrado ou não aceita seguidores.'

async function findUser(username) {
  if (typeof username !== 'string' || !username.trim()) throw httpError(NOT_AVAILABLE, STATUS.NOT_FOUND, 'READER_NOT_AVAILABLE')
  const user = await authRepository.getUserByName(username.trim())
  if (!user) throw httpError(NOT_AVAILABLE, STATUS.NOT_FOUND, 'READER_NOT_AVAILABLE')
  return user
}

/** Biblioteca privada sempre aprova; pública, só se o dono quiser (follow_approval). */
export const needsApproval = user => !user.is_public || Boolean(user.follow_approval)

export async function requestFollow(viewerId, username) {
  const target = await findUser(username)
  if (target.id === viewerId) throw httpError('Você não pode seguir a si mesmo.', STATUS.BAD_REQUEST, 'FOLLOW_SELF')
  if (!target.show_activity) throw httpError(NOT_AVAILABLE, STATUS.NOT_FOUND, 'READER_NOT_AVAILABLE')

  // Bloqueado por ele: mesma resposta de "não aceita seguidores" (não revela o bloqueio).
  // Bloqueado por mim: aviso claro, para a pessoa saber que precisa desbloquear.
  const { blockedByMe, blockedMe } = await socialRepository.blockState(viewerId, target.id)
  if (blockedMe) throw httpError(NOT_AVAILABLE, STATUS.NOT_FOUND, 'READER_NOT_AVAILABLE')
  if (blockedByMe) throw httpError('Você bloqueou este leitor. Desbloqueie para seguir.', STATUS.CONFLICT, 'READER_BLOCKED_BY_YOU')

  const viewer = await authRepository.getUserById(viewerId)
  if (!viewer?.email_verified_at) {
    throw httpError('Confirme seu e-mail para seguir outros leitores.', STATUS.FORBIDDEN, 'EMAIL_NOT_VERIFIED_FOLLOW')
  }

  const { status, changed } = await socialRepository.requestFollow(viewerId, target.id, needsApproval(target) ? 'pending' : 'accepted')
  if (changed) {
    if (status === 'accepted') await followEmails.withdraw(target.id, 'request', viewerId)
    announce(target.id, status === 'accepted' ? 'follower' : 'request', viewerId)
  }
  return { username: target.name, status }
}

/** Cancela o pedido pendente ou deixa de seguir. */
export async function unfollow(viewerId, username) {
  const target = await findUser(username)
  await socialRepository.deleteFollow(viewerId, target.id, ['pending', 'accepted'])
  await followEmails.withdraw(target.id, 'request', viewerId)
  await followEmails.withdraw(target.id, 'follower', viewerId)
  await followEmails.withdraw(viewerId, 'accepted', target.id)
  return { username: target.name, status: null }
}

export async function acceptRequest(viewerId, username) {
  const follower = await findUser(username)
  const accepted = await socialRepository.acceptFollow(follower.id, viewerId)
  if (!accepted) throw httpError('Pedido não encontrado.', STATUS.NOT_FOUND, 'REQUEST_NOT_FOUND')
  await followEmails.withdraw(viewerId, 'request', follower.id)
  announce(follower.id, 'accepted', viewerId)
  return { username: follower.name, status: 'accepted' }
}

export async function rejectRequest(viewerId, username) {
  const follower = await findUser(username)
  const removed = await socialRepository.deleteFollow(follower.id, viewerId, ['pending'])
  if (!removed) throw httpError('Pedido não encontrado.', STATUS.NOT_FOUND, 'REQUEST_NOT_FOUND')
  await followEmails.withdraw(viewerId, 'request', follower.id)
}

export async function removeFollower(viewerId, username) {
  const follower = await findUser(username)
  const removed = await socialRepository.deleteFollow(follower.id, viewerId, ['accepted'])
  if (!removed) throw httpError('Seguidor não encontrado.', STATUS.NOT_FOUND, 'FOLLOWER_NOT_FOUND')
  await followEmails.withdraw(viewerId, 'follower', follower.id)
  await followEmails.withdraw(follower.id, 'accepted', viewerId)
}

/**
 * Bloquear: o outro deixa de ver você na comunidade (e você a ele), os
 * vínculos de seguir somem e ele não consegue pedir para seguir de novo.
 * Ele não é avisado.
 */
export async function blockUser(viewerId, username) {
  const target = await findUser(username)
  if (target.id === viewerId) throw httpError('Você não pode bloquear a si mesmo.', STATUS.BAD_REQUEST, 'BLOCK_SELF')
  await socialRepository.block(viewerId, target.id)
  await followEmails.withdrawPair(viewerId, target.id)
  return { username: target.name, blocked: true }
}

export async function unblockUser(viewerId, username) {
  const target = await findUser(username)
  await socialRepository.unblock(viewerId, target.id)
  return { username: target.name, blocked: false }
}

export async function blockedUsers(viewerId) {
  const rows = await socialRepository.blockedList(viewerId)
  return { blocked: rows.map(row => ({ username: row.username, since: row.created_at })) }
}

export async function connections(viewerId) {
  const rows = await socialRepository.connections(viewerId)
  const pick = kind => rows
    .filter(row => row.kind === kind)
    .map(row => ({ username: row.username, status: row.status, isPublic: row.is_public, since: row.created_at, avatarVersion: row.avatar_version ?? null }))

  return { following: pick('following'), followers: pick('follower'), requests: pick('request') }
}

export async function pendingCount(viewerId) {
  const [count, activity] = await Promise.all([socialRepository.pendingCount(viewerId), activityService.unreadCount(viewerId)])
  return { count, activity }
}

// Cada versão do app pede o que sabe mostrar: sem `kinds`, o feed de sempre;
// 'all', o das versões em cache que já tinham resenhas e listas; 'posts', tudo.
const FEED_KINDS = {
  all: ['read', 'review', 'list'],
  posts: ['read', 'review', 'list', 'update']
}

export async function feed(viewerId, page, kinds) {
  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1)
  const types = Object.hasOwn(FEED_KINDS, String(kinds)) ? FEED_KINDS[kinds] : ['read']
  const rows = await socialRepository.feed(viewerId, FEED_PAGE_SIZE + 1, (pageNumber - 1) * FEED_PAGE_SIZE, types)

  return {
    page: pageNumber,
    hasMore: rows.length > FEED_PAGE_SIZE,
    events: rows.slice(0, FEED_PAGE_SIZE).map(toEvent)
  }
}

const textOf = row => ({ id: row.item_id, body: row.body, truncated: Boolean(row.body_cut), hasSpoiler: Boolean(row.has_spoiler) })

/** Linha do feed (EVENT_SELECT) → evento da API. */
export function toEvent(row) {
  return {
    type: row.type,
    reread: Boolean(row.reread),
    at: row.at,
    // Leitura: o dia escolhido ('YYYY-MM-DD'), para agrupar sem o fuso
    // mover a leitura para a véspera (at é meia-noite UTC e só ordena)
    ...(row.day ? { date: row.day } : {}),
    username: row.username,
    isPublic: row.is_public,
    avatarVersion: row.avatar_version ?? null,
    bookId: row.book_id,
    coverVersion: row.cover_version,
    title: row.title,
    authors: row.authors,
    rating: row.rating,
    // "Adicionou" não é um post: sem curtida nem comentário
    ...(row.item_id
      ? { post: { type: row.type, id: row.item_id, mine: row.mine, likeCount: row.like_count, likedByMe: row.liked_by_me, commentCount: row.comment_count } }
      : {}),
    ...(row.type === 'review' ? { review: textOf(row) } : {}),
    ...(row.type === 'update' ? { update: { ...textOf(row), page: row.page, percent: row.percent, pageCount: row.page_count } } : {}),
    ...(row.type === 'list'
      ? { list: { id: row.item_id, ranked: Boolean(row.list_ranked), count: row.list_count, books: row.list_books || [] } }
      : {})
  }
}
