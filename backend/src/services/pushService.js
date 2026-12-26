import { db } from '../database/connection.js'
import { PUSH_QUERIES as q, COLLECTION_QUERIES as cq, ACTIVITY_QUERIES as aq } from '../database/queries.js'
import { enqueue } from '../jobs/queue.js'
import { httpError } from '../utils/httpError.js'
import logger from '../utils/logger.js'
import STATUS from '../utils/statusCodes.js'
import * as entitlementService from './entitlementService.js'
import * as gateway from './pushGateway.js'

/**
 * Avisos no celular (apps das lojas). O aparelho se registra a cada abertura;
 * cada aviso é um job push.send, que confere na hora de enviar se ainda vale
 * (pedido cancelado, livro devolvido, aviso desligado).
 */
export const PUSH_JOB = 'push.send'

const MAX_ROUNDS = 4
const RETRY_MS = 15 * 60 * 1000 // o APNs pede 15 min antes de repetir um 5xx

const TEXTS = {
  pt: {
    request: ({ actor }) => ({ title: 'Pedido para seguir', body: `${actor} pediu para seguir você.` }),
    follower: ({ actor }) => ({ title: 'Novo seguidor', body: `${actor} começou a seguir você.` }),
    accepted: ({ actor }) => ({ title: 'Pedido aceito', body: `${actor} aceitou seu pedido para seguir.` }),
    loan: ({ title, borrower }) => ({ title: 'Prazo do empréstimo', body: `${title}, com ${borrower}, vence hoje.` }),
    activity: ({ kind, actor, title, body, people, total }) => {
      if (total > 1) return { title: 'Novidades na comunidade', body: `${actor} e outros leitores curtiram ou comentaram.` }
      if (kind === 'like') return { title, body: people > 1 ? `${actor} e mais ${people - 1} curtiram.` : `${actor} curtiu.` }
      // Sem texto: o comentário está marcado como spoiler
      return { title, body: body ? `${actor}: ${body}` : `${actor} comentou.` }
    }
  },
  en: {
    request: ({ actor }) => ({ title: 'Follow request', body: `${actor} asked to follow you.` }),
    follower: ({ actor }) => ({ title: 'New follower', body: `${actor} started following you.` }),
    accepted: ({ actor }) => ({ title: 'Request accepted', body: `${actor} accepted your follow request.` }),
    loan: ({ title, borrower }) => ({ title: 'Loan due', body: `${title}, lent to ${borrower}, is due today.` }),
    activity: ({ kind, actor, title, body, people, total }) => {
      if (total > 1) return { title: 'News in the community', body: `${actor} and other readers liked or commented.` }
      if (kind === 'like') return { title, body: people > 1 ? `${actor} and ${people - 1} more liked this.` : `${actor} liked this.` }
      return { title, body: body ? `${actor}: ${body}` : `${actor} commented.` }
    }
  }
}

const bad = (message, code) => httpError(message, STATUS.BAD_REQUEST, code)

function deviceToken(value) {
  if (typeof value !== 'string' || !/^[\w:.-]{32,4096}$/.test(value)) throw bad('Aparelho inválido.', 'PUSH_TOKEN_INVALID')
  return value
}

const prefsOut = row => ({ follows: row.push_follows, loans: row.push_loans, activity: row.push_activity })

export async function preferences(userId) {
  const { rows: [row] } = await db.query(q.PREFS, [userId])
  return prefsOut(row)
}

export async function setPreferences(userId, { follows, loans, activity } = {}) {
  if ([follows, loans, activity].some(value => value !== undefined && typeof value !== 'boolean')) {
    throw bad('Opção de aviso inválida.', 'PUSH_PREFS_INVALID')
  }
  const { rows: [row] } = await db.query(q.SET_PREFS, [userId, follows ?? null, loans ?? null, activity ?? null])
  return prefsOut(row)
}

/** session: o token decodificado (req.user); platform: do cabeçalho do app. */
export async function registerDevice(session, platform, { token, locale } = {}) {
  await db.query(q.UPSERT_DEVICE, [deviceToken(token), session.id, platform, session.jti, locale === 'en' ? 'en' : 'pt'])
}

export async function removeDevice(userId, token) {
  await db.query(q.DELETE_DEVICE, [deviceToken(token), userId])
}

export async function deleteStale() {
  return (await db.query(q.DELETE_STALE)).rowCount
}

/** kind: request | follower | accepted. Aviso é extra: nunca derruba o seguir/aceitar. */
export async function notifyFollow(userId, kind, actorId) {
  if (!gateway.anyConfigured()) return
  try {
    await enqueue(PUSH_JOB, { kind, userId, actorId })
  } catch (error) {
    logger.error('Aviso no celular não entrou na fila', { userId, kind, message: error.message })
  }
}

// Espera para juntar: comentário avisa em até 2 min; curtida, em até 30
const ACTIVITY_WAIT_MIN = { comment: 2, like: 30 }

/** Um job por pessoa e janela: dez curtidas seguidas viram um aviso só. */
export async function schedulePostPush(userId, kind) {
  if (!gateway.anyConfigured()) return
  const wait = ACTIVITY_WAIT_MIN[kind] * 60 * 1000
  const slot = Math.floor(Date.now() / wait) + 1
  try {
    await enqueue(PUSH_JOB, { kind: 'activity', userId }, { dedupeKey: `push:activity:${userId}:${kind}:${slot}`, runAt: new Date(slot * wait) })
  } catch (error) {
    logger.error('Aviso no celular não entrou na fila', { userId, kind, message: error.message })
  }
}

export function scheduleLoan(loan, runAt) {
  return enqueue(PUSH_JOB, { kind: 'loan', userId: loan.user_id, loanId: loan.id, dueOn: loan.due_on }, {
    dedupeKey: `push:loan:${loan.id}:${loan.due_on}`,
    runAt
  })
}

// O que o aviso diz, ou null se deixou de valer
const FOLLOW_TABS = { request: 'requests', follower: 'followers', accepted: 'following' }

async function followContent({ kind, userId, actorId }) {
  const { rows: [row] } = await db.query(q.FOLLOW, [userId, actorId, kind])
  return row && {
    params: row,
    pref: 'follows',
    path: `/community?tab=${FOLLOW_TABS[kind]}`,
    collapseId: `${kind}-${actorId}`
  }
}

async function loanContent({ loanId, dueOn }) {
  const { rows: [row] } = await db.query(cq.REMINDER, [loanId])
  if (!row || row.returned_on || !row.remind || row.due_on !== dueOn) return null
  if (!(await entitlementService.hasPro(row.user_id))) return null
  return { params: row, pref: 'loans', path: '/books/loans', collapseId: `loan-${loanId}` }
}

// Nada novo (já viu no app, apagaram, descurtiram) = sem aviso
async function activityContent({ userId, summary }) {
  // summary: nova tentativa do mesmo aviso
  const row = summary ?? (await db.query(aq.TO_PUSH, [userId])).rows[0]
  if (!row) return null
  await db.query(aq.PUSHED, [userId])
  const path = row.total > 1 ? '/community?tab=activity' : `/community?post=${row.post_type}-${row.post_id}`
  return { params: row, pref: 'activity', path, collapseId: 'activity', keep: { summary: row } }
}

const CONTENT = { request: followContent, follower: followContent, accepted: followContent, loan: loanContent, activity: activityContent }

/**
 * Job push.send. Falha passageira volta à fila só para os aparelhos que
 * faltaram (`only`): quem já recebeu não recebe de novo.
 */
export async function send(payload) {
  const { kind, userId, only, round = 1 } = payload
  const { rows } = await db.query(q.DEVICES, [userId])
  const devices = rows.filter(device => gateway.isConfigured(device.platform) && (!only || only.includes(device.token)))
  if (!devices.length) return { skipped: 'sem aparelho' }

  const content = await CONTENT[kind](payload)
  if (!content) return { skipped: 'não vale mais' }
  if (!(await preferences(userId))[content.pref]) return { skipped: 'aviso desligado' }

  const { path, collapseId, params } = content
  const results = await Promise.all(devices.map(async device => {
    const message = { ...TEXTS[device.locale][kind](params), path, collapseId }
    return { ...device, ...await gateway.deliver(device, message) }
  }))

  const byOutcome = outcome => results.filter(result => result.outcome === outcome)
  await Promise.all(byOutcome('dead').map(({ token }) => db.query(q.DELETE_DEAD, [token])))
  for (const { platform, detail } of byOutcome('failed')) logger.error('Aviso no celular recusado', { userId, platform, detail })

  const retry = byOutcome('retry').map(({ token }) => token)
  if (retry.length && round < MAX_ROUNDS) {
    await enqueue(PUSH_JOB, { ...payload, ...content.keep, only: retry, round: round + 1 }, { runAt: new Date(Date.now() + RETRY_MS * round) })
  }
  return { sent: byOutcome('sent').length, removed: byOutcome('dead').length, retry: retry.length }
}
