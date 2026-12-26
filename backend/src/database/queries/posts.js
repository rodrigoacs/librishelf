// Posts da comunidade (feed, comentários e curtidas).
// Parte de database/queries.js, que reexporta todos os grupos.

import { NOT_BLOCKED, AUTHORS_OF, AVATAR_FOR } from './fragments.js'

// Quem vê o post p (dono u) sendo o leitor `viewer`: o próprio dono; seguidor
// aceito (com "aceitar seguidores" ligado); e, nos posts abertos, qualquer
// leitor se a biblioteca é pública. Nunca: oculto pela moderação, conta
// inativa ou bloqueio entre os dois.
export const POST_VISIBLE = (p, u, viewer) => `(
  ${u}.id = ${viewer} OR (
    ${p}.hidden_at IS NULL AND ${u}.is_active IS NOT FALSE AND ${NOT_BLOCKED(`${u}.id`, viewer)}
    AND ((${p}.is_open AND ${u}.is_public)
      OR (${u}.show_activity AND EXISTS (
        SELECT 1 FROM librishelf.follows f
        WHERE f.follower_id = ${viewer} AND f.followee_id = ${u}.id AND f.status = 'accepted')))
  )
)`

// Comentário c que `viewer` vê: o próprio (mesmo oculto) ou o que está no ar,
// de conta ativa e sem bloqueio
const COMMENT_VISIBLE = (c, u, viewer) => `(${c}.user_id = ${viewer}
  OR (${c}.hidden_at IS NULL AND ${u}.is_active IS NOT FALSE AND ${NOT_BLOCKED(`${c}.user_id`, viewer)}))`

/** Quantos comentários do post `viewer` vê; type e id são expressões SQL. */
export const COMMENT_COUNT = (type, id, viewer) => `(
  SELECT count(*)::int FROM librishelf.comments c JOIN librishelf.users cu ON cu.id = c.user_id
  WHERE c.post_type = ${type} AND c.post_id = ${id} AND ${COMMENT_VISIBLE('c', 'cu', viewer)})`

/**
 * Eventos no formato do feed, a partir da CTE `events` (type, at, day,
 * book_id, user_id, item_id; item_id nulo = "adicionou", que não é um post).
 * cut: até quantas letras do texto vão (o feed corta; a tela do post, não).
 */
export const EVENT_SELECT = (viewer, { cut }) => `
    SELECT e.type, e.at, e.day, e.book_id, COALESCE(b.title, l.title) AS title, b.rating, b.cover_version,
           u.name AS username, u.is_public, ${AVATAR_FOR('u', viewer)} AS avatar_version,
           e.item_id, (e.user_id = ${viewer}) AS mine,
           CASE WHEN e.book_id IS NOT NULL THEN ${AUTHORS_OF('e.book_id')} END AS authors,
           (e.type = 'read' AND EXISTS (
             SELECT 1 FROM librishelf.readings r JOIN librishelf.readings p ON p.book_id = r.book_id AND p.finished_on IS NOT NULL
             WHERE r.id = e.item_id AND (p.finished_on, p.id) < (r.finished_on, r.id)
           )) AS reread,
           left(COALESCE(rv.body, up.body), ${cut}) AS body,
           char_length(COALESCE(rv.body, up.body)) > ${cut} AS body_cut,
           COALESCE(rv.has_spoiler, up.has_spoiler) AS has_spoiler,
           up.page, up.percent, b.page_count,
           l.ranked AS list_ranked,
           CASE WHEN e.type = 'list' THEN (SELECT count(*)::int FROM librishelf.list_items li WHERE li.list_id = e.item_id) END AS list_count,
           CASE WHEN e.type = 'list' THEN (
             SELECT json_agg(json_build_object('bookId', x.id, 'title', x.title, 'coverVersion', x.cover_version, 'position', x.position) ORDER BY x.position)
             FROM (
               SELECT lb.id, lb.title, lb.cover_version, li.position
               FROM librishelf.list_items li JOIN librishelf.books lb ON lb.id = li.book_id
               WHERE li.list_id = e.item_id ORDER BY li.position LIMIT 5
             ) x
           ) END AS list_books,
           (SELECT count(*)::int FROM librishelf.all_likes k WHERE k.post_type = e.type AND k.post_id = e.item_id) AS like_count,
           EXISTS (SELECT 1 FROM librishelf.all_likes k WHERE k.post_type = e.type AND k.post_id = e.item_id AND k.user_id = ${viewer}) AS liked_by_me,
           ${COMMENT_COUNT('e.type', 'e.item_id', viewer)} AS comment_count
    FROM events e
    JOIN librishelf.users u ON u.id = e.user_id
    LEFT JOIN librishelf.books b ON b.id = e.book_id
    LEFT JOIN librishelf.reviews rv ON e.type = 'review' AND rv.id = e.item_id
    LEFT JOIN librishelf.reading_updates up ON e.type = 'update' AND up.id = e.item_id
    LEFT JOIN librishelf.lists l ON e.type = 'list' AND l.id = e.item_id`

const COMMENT_COLUMNS = viewer => `
  c.id, c.body, c.has_spoiler, c.created_at, c.user_id, (c.hidden_at IS NOT NULL) AS hidden,
  u.name AS username, u.is_public, ${AVATAR_FOR('u', viewer)} AS avatar_version`

// Coluna de cada tipo de post em comments e post_likes
const POST_COLUMNS = { review: 'review_id', list: 'list_id', read: 'reading_id', update: 'update_id' }
const byType = build => Object.fromEntries(Object.entries(POST_COLUMNS).map(([type, column]) => [type, build(column)]))

export const POST_QUERIES = {
  // $1 tipo, $2 id, $3 leitor: o dono do post, se o leitor pode vê-lo
  VISIBLE: `
    SELECT p.type, p.id, p.user_id, p.hidden_at FROM librishelf.posts p JOIN librishelf.users u ON u.id = p.user_id
    WHERE p.type = $1 AND p.id = $2 AND ${POST_VISIBLE('p', 'u', '$3')}
  `,
  EVENT: `
    WITH events AS (
      SELECT p.type, p.created_at AS at, p.day, p.book_id, p.user_id, p.id AS item_id
      FROM librishelf.posts p WHERE p.type = $1 AND p.id = $2
    )
    ${EVENT_SELECT('$3', { cut: 5000 })}
  `,
  LIKE: {
    ...byType(column => `INSERT INTO librishelf.post_likes (${column}, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING user_id`),
    review: 'INSERT INTO librishelf.review_likes (review_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING user_id'
  },
  UNLIKE: {
    ...byType(column => `DELETE FROM librishelf.post_likes WHERE ${column} = $1 AND user_id = $2`),
    review: 'DELETE FROM librishelf.review_likes WHERE review_id = $1 AND user_id = $2'
  },
  LIKE_COUNT: 'SELECT count(*)::int AS total FROM librishelf.all_likes WHERE post_type = $1 AND post_id = $2',

  COMMENTS: `
    SELECT ${COMMENT_COLUMNS('$3')}
    FROM librishelf.comments c JOIN librishelf.users u ON u.id = c.user_id
    WHERE c.post_type = $1 AND c.post_id = $2 AND ${COMMENT_VISIBLE('c', 'u', '$3')}
    ORDER BY c.id
    LIMIT 300
  `,
  COMMENT_BY_ID: `
    SELECT ${COMMENT_COLUMNS('$2')}
    FROM librishelf.comments c JOIN librishelf.users u ON u.id = c.user_id WHERE c.id = $1
  `,
  ADD_COMMENT: byType(column => `INSERT INTO librishelf.comments (${column}, user_id, body, has_spoiler) VALUES ($1, $2, $3, $4) RETURNING id`),
  // Quem escreveu ou o dono do post
  DELETE_COMMENT: `
    DELETE FROM librishelf.comments c
    WHERE c.id = $1 AND (c.user_id = $2 OR EXISTS (
      SELECT 1 FROM librishelf.posts p WHERE p.type = c.post_type AND p.id = c.post_id AND p.user_id = $2))
    RETURNING c.id
  `
}

// Texto ao atualizar a leitura (reading_updates)
export const UPDATE_QUERIES = {
  ADD: `
    INSERT INTO librishelf.reading_updates (reading_id, book_id, user_id, body, has_spoiler, page, percent)
    VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
  `,
  OF_BOOK: `
    SELECT up.id, up.reading_id, up.body, up.has_spoiler, up.page, up.percent, up.created_at, (up.hidden_at IS NOT NULL) AS hidden,
           (SELECT count(*)::int FROM librishelf.post_likes k WHERE k.update_id = up.id) AS like_count,
           ${COMMENT_COUNT("'update'", 'up.id', '$2')} AS comment_count
    FROM librishelf.reading_updates up
    WHERE up.book_id = $1 AND up.user_id = $2
    ORDER BY up.id DESC
  `,
  DELETE: 'DELETE FROM librishelf.reading_updates WHERE id = $1 AND book_id = $2 AND user_id = $3 RETURNING id'
}

// Denúncias e moderação: comentários e atualizações têm as mesmas colunas
const REPORT_TARGETS = {
  comment: { table: 'comments', column: 'comment_id' },
  update: { table: 'reading_updates', column: 'update_id' }
}
const OPEN = 't.reviewed_at IS NULL OR pr.created_at > t.reviewed_at'

export const POST_MODERATION_QUERIES = Object.fromEntries(Object.entries(REPORT_TARGETS).map(([kind, { table, column }]) => [kind, {
  // $1 id, $2 leitor: o que ele está vendo (o post do comentário também tem de ser visível)
  TARGET: `
    SELECT t.id, t.user_id, t.body, t.has_spoiler, u.name AS username
    FROM librishelf.${table} t
    JOIN librishelf.users u ON u.id = t.user_id
    JOIN librishelf.posts p ON ${kind === 'comment' ? 'p.type = t.post_type AND p.id = t.post_id' : "p.type = 'update' AND p.id = t.id"}
    JOIN librishelf.users pu ON pu.id = p.user_id
    WHERE t.id = $1 AND ${POST_VISIBLE('p', 'pu', '$2')} AND ${COMMENT_VISIBLE('t', 'u', '$2')}
  `,
  REPORT: `
    INSERT INTO librishelf.post_reports (${column}, reporter_id, reason, note) VALUES ($1, $2, $3, $4)
    ON CONFLICT DO NOTHING RETURNING id
  `,
  // trusted: a mesma régua das resenhas (contas confirmadas, ativas, com mais de $2 dias)
  OPEN_REPORTS: `
    SELECT count(DISTINCT pr.reporter_id)::int AS total,
           count(DISTINCT pr.reporter_id) FILTER (
             WHERE r.email_verified_at IS NOT NULL AND r.is_active IS NOT FALSE
               AND r.created_at < now() - make_interval(days => $2))::int AS trusted
    FROM librishelf.post_reports pr
    JOIN librishelf.${table} t ON t.id = pr.${column}
    JOIN librishelf.users r ON r.id = pr.reporter_id
    WHERE pr.${column} = $1 AND (${OPEN})
  `,
  AUTO_HIDE: `UPDATE librishelf.${table} SET hidden_at = now(), hidden_reason = 'reports' WHERE id = $1 AND hidden_at IS NULL RETURNING id`,
  HIDE: `UPDATE librishelf.${table} SET hidden_at = now(), hidden_reason = 'moderation', reviewed_at = now() WHERE id = $1 RETURNING id`,
  SHOW: `UPDATE librishelf.${table} SET hidden_at = NULL, hidden_reason = NULL, reviewed_at = now() WHERE id = $1 RETURNING id`,
  // Fila do admin: open (denúncia depois da última revisão) | hidden | all
  QUEUE: `
    SELECT '${kind}' AS kind, t.id, t.body, t.has_spoiler, t.hidden_at, u.id AS user_id, u.name AS username, (u.is_active IS NOT FALSE) AS active,
           count(pr.id) FILTER (WHERE ${OPEN})::int AS open_count, count(pr.id)::int AS total_count,
           max(pr.created_at) AS last_report_at, array_agg(DISTINCT pr.reason) AS reasons,
           array_remove(array_agg(DISTINCT pr.note), NULL) AS notes
    FROM librishelf.${table} t
    JOIN librishelf.users u ON u.id = t.user_id
    JOIN librishelf.post_reports pr ON pr.${column} = t.id
    GROUP BY t.id, u.id
    HAVING CASE $1
      WHEN 'open' THEN count(pr.id) FILTER (WHERE ${OPEN}) > 0
      WHEN 'hidden' THEN t.hidden_at IS NOT NULL
      ELSE true
    END
    ORDER BY max(pr.created_at) DESC
    LIMIT 200
  `
}]))
