import request from 'supertest'
import app from '../../app.js'
import { db } from '../../database/connection.js'
import { queue, moderate } from '../../services/postService.js'
import { testOutbox } from '../../services/mailService.js'
import { confirmEmail } from '../helpers/confirmEmail.js'
import { tokenFrom } from '../helpers/authToken.js'
import { waitFor } from '../helpers/waitFor.js'
import { clearDatabase, closeDatabase } from '../../utils/db.js'

const tokens = {}
const ids = {}
const call = (who, method, path) => request(app)[method](path).set({ Authorization: `Bearer ${tokens[who]}` })

async function signUp(name, { verified = true, privacy } = {}) {
  await request(app).post('/auth/register').send({ acceptTerms: true, username: name, password: 'estante-7391', email: `${name}@example.com` })
  if (verified) await confirmEmail(name)
  tokens[name] = tokenFrom(await request(app).post('/auth/login').send({ username: name, password: 'estante-7391' }))
  ids[name] = (await db.query('SELECT id FROM librishelf.users WHERE name = $1', [name])).rows[0].id
  if (privacy) await call(name, 'patch', '/auth/me/visibility').send(privacy)
}

async function addBook(who, title) {
  const res = await call(who, 'post', '/library').field({ title, authors: 'Autora' })
  expect(res.statusCode).toBe(201)
  return res.body.bookId
}

const feed = async (who, kinds = 'posts') => (await call(who, 'get', '/social/feed').query({ kinds })).body.events
const comment = (who, type, id, body, extra) => call(who, 'post', `/posts/${type}/${id}/comments`).send({ body, ...extra })

let bookId
let updateId

// ana escreve; bia segue; caio não segue; dora não confirmou o e-mail
beforeAll(async () => {
  await clearDatabase()
  await signUp('ana', { privacy: { isPublic: true, showActivity: true } })
  for (const name of ['bia', 'caio', 'edu', 'fabi']) await signUp(name)
  await signUp('dora', { verified: false })
  for (const name of ['bia', 'edu', 'fabi']) {
    expect((await call(name, 'post', '/social/follow/ana')).body.status).toBe('accepted')
  }
  bookId = await addBook('ana', 'Duna')
  await call('ana', 'patch', `/library/${bookId}/status`).send({ status: 'reading' })
}, 60000)

afterAll(async () => {
  await closeDatabase()
})

describe('Comentar ao atualizar a leitura', () => {
  it('o texto vira post com a página do momento; sem texto, não', async () => {
    const plain = await call('ana', 'patch', `/library/${bookId}/progress`).send({ page: 50, totalPages: 200 })
    expect(plain.body.updateId).toBeNull()

    const res = await call('ana', 'patch', `/library/${bookId}/progress`).send({ page: 100, comment: '  Que virada na página 98.  ', hasSpoiler: true })
    expect(res.statusCode).toBe(200)
    updateId = res.body.updateId

    const updates = (await feed('bia')).filter(e => e.type === 'update')
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      title: 'Duna',
      update: { id: updateId, body: 'Que virada na página 98.', hasSpoiler: true, page: 100, percent: 50, pageCount: 200 },
      post: { type: 'update', id: updateId, mine: false, likeCount: 0, likedByMe: false, commentCount: 0 }
    })
    // Versões antigas do app não conhecem o tipo
    expect((await feed('bia', 'all')).some(e => e.type === 'update')).toBe(false)
  })

  it('só o comentário também vale; vazio, longo e livro parado são erro', async () => {
    const only = await call('ana', 'patch', `/library/${bookId}/progress`).send({ comment: 'Só um comentário.' })
    expect(only.body.reading.currentPage).toBe(100)
    expect((await call('ana', 'patch', `/library/${bookId}/progress`).send({ page: 101, comment: '   ' })).body.code).toBe('COMMENT_EMPTY')
    expect((await call('ana', 'patch', `/library/${bookId}/progress`).send({ comment: 'x'.repeat(1001) })).body.code).toBe('COMMENT_TOO_LONG')
    const other = await addBook('ana', 'Parado')
    expect((await call('ana', 'patch', `/library/${other}/progress`).send({ comment: 'Oi' })).body.code).toBe('NOT_READING')

    const list = await call('ana', 'get', `/library/${bookId}/updates`)
    expect(list.body.updates.map(item => item.body)).toEqual(['Só um comentário.', 'Que virada na página 98.'])
    expect((await call('bia', 'get', `/library/${bookId}/updates`)).statusCode).toBe(404)
    expect((await call('ana', 'delete', `/library/${bookId}/updates/${only.body.updateId}`)).statusCode).toBe(204)
    expect((await call('ana', 'get', `/library/${bookId}/updates`)).body.updates).toHaveLength(1)
  })
})

describe('Quem vê o post', () => {
  it('dono e seguidor abrem; quem não segue recebe 404, para ver, curtir e comentar', async () => {
    expect((await call('ana', 'get', `/posts/update/${updateId}`)).body.event.post.mine).toBe(true)
    expect((await call('bia', 'get', `/posts/update/${updateId}`)).body).toMatchObject({ event: { title: 'Duna' }, comments: [] })
    expect((await call('caio', 'get', `/posts/update/${updateId}`)).statusCode).toBe(404)
    expect((await call('caio', 'post', `/posts/update/${updateId}/like`)).statusCode).toBe(404)
    expect((await comment('caio', 'update', updateId, 'Oi')).statusCode).toBe(404)
    expect((await call('bia', 'get', '/posts/livro/1')).statusCode).toBe(404)
    expect((await request(app).get(`/posts/update/${updateId}`)).statusCode).toBe(401)
  })

  it('resenha para todos de biblioteca pública: quem não segue também comenta', async () => {
    const review = (await call('ana', 'put', `/library/${bookId}/review`).send({ body: 'Areia e política.' })).body.review
    expect((await comment('caio', 'review', review.id, 'Concordo.')).statusCode).toBe(201)
    await call('ana', 'put', `/library/${bookId}/review`).send({ body: 'Areia e política.', visibility: 'followers' })
    expect((await call('caio', 'get', `/posts/review/${review.id}`)).statusCode).toBe(404)
    const page = await request(app).get(`/library/public/u/ana/book/${bookId}`).set({ Authorization: `Bearer ${tokens.bia}` })
    expect(page.body.review.commentCount).toBe(1)
  })
})

describe('Curtir e comentar', () => {
  it('curte e descurte cada tipo; não o próprio nem sem e-mail confirmado', async () => {
    const done = await addBook('ana', 'Lido')
    await call('ana', 'patch', `/library/${done}/status`).send({ status: 'read' })
    const list = (await db.query("INSERT INTO librishelf.lists (user_id, title, is_public) VALUES ($1, 'Favoritos', true) RETURNING id", [ids.ana])).rows[0]
    await db.query('INSERT INTO librishelf.list_items (list_id, book_id, position) VALUES ($1, $2, 1)', [list.id, done])

    const posts = (await feed('bia')).filter(e => e.post).map(e => e.post)
    expect(new Set(posts.map(post => post.type))).toEqual(new Set(['update', 'review', 'list', 'read']))
    for (const { type, id } of posts) {
      expect((await call('bia', 'post', `/posts/${type}/${id}/like`)).body).toEqual({ liked: true, likeCount: 1 })
      expect((await call('bia', 'post', `/posts/${type}/${id}/like`)).body.likeCount).toBe(1)
    }
    expect((await feed('bia')).filter(e => e.post).every(e => e.post.likedByMe && e.post.likeCount === 1)).toBe(true)
    expect((await call('bia', 'delete', `/posts/update/${updateId}/like`)).body).toEqual({ liked: false, likeCount: 0 })
    expect((await call('ana', 'post', `/posts/update/${updateId}/like`)).body.code).toBe('POST_OWN')
    expect((await call('dora', 'post', `/posts/update/${updateId}/like`)).body.code).toBe('EMAIL_NOT_VERIFIED_POSTS')
  })

  it('comenta; apaga quem escreveu ou o dono do post', async () => {
    const first = (await comment('bia', 'update', updateId, 'Eu também não esperava.')).body
    const second = (await comment('edu', 'update', updateId, 'Sem spoiler, gente.')).body
    expect(first).toMatchObject({ body: 'Eu também não esperava.', mine: true, canDelete: true, author: { username: 'bia' } })

    const seen = (await call('bia', 'get', `/posts/update/${updateId}`)).body
    expect(seen.comments.map(item => [item.author.username, item.mine, item.canDelete])).toEqual([['bia', true, true], ['edu', false, false]])
    expect(seen.event.post.commentCount).toBe(2)

    expect((await call('bia', 'delete', `/posts/comments/${second.id}`)).statusCode).toBe(404)
    expect((await call('ana', 'delete', `/posts/comments/${second.id}`)).statusCode).toBe(204)
    expect((await call('bia', 'delete', `/posts/comments/${first.id}`)).statusCode).toBe(204)
    expect((await comment('bia', 'update', updateId, '')).body.code).toBe('COMMENT_EMPTY')
  })

  it('marca o comentário com spoiler; o aviso não mostra o texto', async () => {
    const { body } = await comment('bia', 'update', updateId, 'Ela morre no fim.', { hasSpoiler: true })
    expect(body.hasSpoiler).toBe(true)
    const plain = (await comment('edu', 'update', updateId, 'Sem nada demais.', { hasSpoiler: 'sim' })).body
    expect(plain.hasSpoiler).toBe(false)
    expect((await call('fabi', 'get', `/posts/update/${updateId}`)).body.comments.map(item => item.hasSpoiler)).toEqual([true, false])

    await call('edu', 'delete', `/posts/comments/${plain.id}`)
    const notice = (await call('ana', 'get', '/social/activity')).body.items.find(item => item.kind === 'comment' && item.post.id === updateId)
    expect(notice.actors[0].username).toBe('bia')
    expect(notice).not.toHaveProperty('body')
    expect((await call('bia', 'get', '/auth/me/export')).body.comments.at(-1)).toMatchObject({ text: 'Ela morre no fim.', hasSpoiler: true })
    await call('bia', 'delete', `/posts/comments/${body.id}`)
  })

  it('bloqueio esconde o comentário entre os dois', async () => {
    const { body } = await comment('edu', 'update', updateId, 'Do edu')
    await call('fabi', 'post', '/social/blocks/edu')
    expect((await call('fabi', 'get', `/posts/update/${updateId}`)).body).toMatchObject({ comments: [], event: { post: { commentCount: 0 } } })
    expect((await call('bia', 'get', `/posts/update/${updateId}`)).body.comments).toHaveLength(1)
    await call('fabi', 'delete', '/social/blocks/edu')
    await call('edu', 'delete', `/posts/comments/${body.id}`)
  })
})

describe('Denunciar e moderar', () => {
  const report = (who, kind, id, reason = 'spam') => call(who, 'post', `/posts/reports/${kind}/${id}`).send({ reason, note: 'Veja isto' })

  it('três contas antigas tiram do ar; quem escreveu ainda vê, marcado como oculto; o admin devolve', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com'
    await db.query("UPDATE librishelf.users SET created_at = now() - interval '30 days'")
    const { body: { id } } = await comment('edu', 'update', updateId, 'Compre já')
    expect((await report('edu', 'comment', id)).body.code).toBe('COMMENT_OWN')
    expect((await report('bia', 'comment', id, 'feio')).statusCode).toBe(400)
    expect((await report('caio', 'comment', id)).statusCode).toBe(404) // não vê o post

    expect((await report('bia', 'comment', id)).body).toEqual({ reported: true, duplicate: false })
    expect((await report('bia', 'comment', id)).body.duplicate).toBe(true)
    expect(await waitFor(() => testOutbox().some(mail => mail.subject.includes('Comentário denunciado: @edu')))).toBe(true)
    await report('fabi', 'comment', id)
    expect((await call('bia', 'get', `/posts/update/${updateId}`)).body.comments).toHaveLength(1)
    await report('ana', 'comment', id)
    expect((await call('bia', 'get', `/posts/update/${updateId}`)).body.comments).toEqual([])
    expect((await call('edu', 'get', `/posts/update/${updateId}`)).body.comments[0]).toMatchObject({ id, hidden: true })

    expect((await queue('hidden')).map(item => [item.kind, item.id, item.reports.total])).toEqual([['comment', id, 3]])
    expect((await queue('hidden'))[0]).toMatchObject({ hasSpoiler: false, reports: { notes: ['Veja isto'] } })
    await moderate('comment', id, 'keep')
    expect(await queue('open')).toEqual([])
    expect((await call('bia', 'get', `/posts/update/${updateId}`)).body.comments).toHaveLength(1)
    delete process.env.ADMIN_EMAIL
  })

  it('atualização oculta some do feed e do post', async () => {
    await report('bia', 'update', updateId)
    await moderate('update', updateId, 'hide')
    expect((await feed('bia')).some(e => e.type === 'update')).toBe(false)
    expect((await call('bia', 'get', `/posts/update/${updateId}`)).statusCode).toBe(404)
    expect((await call('ana', 'get', `/posts/update/${updateId}`)).body.event.hidden).toBe(true)
    await moderate('update', updateId, 'keep')
    expect((await call('bia', 'get', `/posts/update/${updateId}`)).statusCode).toBe(200)
  })
})

describe('Avisos', () => {
  const activity = async who => (await call(who, 'get', '/social/activity')).body.items
  const unread = async who => (await call(who, 'get', '/social/requests/count')).body.activity

  it('junta por post, avisa quem já comentou e zera ao ver', async () => {
    await call('ana', 'post', '/social/activity/seen')
    await call('bia', 'post', '/social/activity/seen')
    for (const who of ['bia', 'edu', 'fabi']) await call(who, 'post', `/posts/update/${updateId}/like`)
    await comment('bia', 'update', updateId, 'Primeiro')
    await comment('edu', 'update', updateId, 'Depois da bia')
    expect(await unread('ana')).toBe(2)

    const items = (await activity('ana')).filter(item => item.unread)
    expect(items.find(item => item.kind === 'like')).toMatchObject({ people: 3, post: { type: 'update', id: updateId, title: 'Duna' } })
    expect(items.find(item => item.kind === 'like').actors[0].username).toBe('fabi')
    expect(items.find(item => item.kind === 'comment')).toMatchObject({ body: 'Depois da bia' })
    // Seguidores que entraram na hora também estão lá (já vistos)
    expect((await activity('ana')).find(item => item.kind === 'follower')).toMatchObject({ people: 3, unread: false })
    // Quem comentou antes recebe a resposta; quem comentou por último, nada
    expect((await activity('bia')).filter(item => item.unread)).toMatchObject([{ kind: 'reply', body: 'Depois da bia', actors: [{ username: 'edu' }] }])
    expect((await activity('edu')).filter(item => item.kind === 'reply' && item.body === 'Depois da bia')).toEqual([])

    expect((await call('ana', 'post', '/social/activity/seen')).statusCode).toBe(204)
    expect(await unread('ana')).toBe(0)
  })

  it('descurtir, bloquear e ocultar tiram o aviso', async () => {
    await call('fabi', 'delete', `/posts/update/${updateId}/like`)
    await call('ana', 'post', '/social/blocks/edu')
    const like = (await activity('ana')).find(item => item.kind === 'like' && item.post.type === 'update')
    expect([like.people, like.actors.map(actor => actor.username)]).toEqual([1, ['bia']])
    await call('ana', 'delete', '/social/blocks/edu')
  })
})

describe('Apagar', () => {
  it('voltar para "Quero ler" apaga a leitura e o que veio com ela; a exportação traz os dados', async () => {
    await comment('bia', 'update', updateId, 'Último')
    const mine = (await call('bia', 'get', '/auth/me/export')).body
    expect(mine.comments.at(-1)).toMatchObject({ post: 'update', author: 'ana', text: 'Último' })
    await call('ana', 'patch', `/library/${bookId}/status`).send({ status: 'want' })
    expect((await db.query('SELECT 1 FROM librishelf.reading_updates')).rowCount).toBe(0)
    expect((await db.query('SELECT 1 FROM librishelf.comments WHERE update_id IS NOT NULL')).rowCount).toBe(0)
  })
})
