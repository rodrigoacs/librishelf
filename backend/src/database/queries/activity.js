// Avisos de curtidas, comentários e seguidores (migration 035).
// Parte de database/queries.js, que reexporta todos os grupos.

import { NOT_BLOCKED, AVATAR_FOR } from './fragments.js'
import { POST_VISIBLE } from './posts.js'

const DAYS = 60

// O que os outros fizeram e interessa a $1, um por linha (kind, post, quem, quando):
//   like      curtiu um post meu        comment   comentou um post meu
//   reply     comentou um post de outra pessoa depois de mim (e ainda vejo o post)
//   follower  começou a me seguir (pedido que eu mesmo aceitei não é novidade)
// Fora: conta inativa, bloqueio entre os dois e comentário oculto. O texto
// marcado como spoiler não vai no aviso.
const COMMENT_BODY = 'CASE WHEN NOT c.has_spoiler THEN c.body END'
const EVENTS = `
  events AS (
    SELECT x.* FROM (
      SELECT 'like' AS kind, k.post_type, k.post_id, k.user_id AS actor_id, k.created_at, NULL::text AS body
      FROM librishelf.all_likes k JOIN librishelf.posts p ON p.type = k.post_type AND p.id = k.post_id
      WHERE p.user_id = $1
      UNION ALL
      SELECT 'comment', c.post_type, c.post_id, c.user_id, c.created_at, ${COMMENT_BODY}
      FROM librishelf.comments c JOIN librishelf.posts p ON p.type = c.post_type AND p.id = c.post_id
      WHERE p.user_id = $1 AND c.hidden_at IS NULL
      UNION ALL
      SELECT 'reply', c.post_type, c.post_id, c.user_id, c.created_at, ${COMMENT_BODY}
      FROM librishelf.comments c
      JOIN librishelf.posts p ON p.type = c.post_type AND p.id = c.post_id AND p.user_id <> $1
      JOIN librishelf.users pu ON pu.id = p.user_id
      WHERE c.hidden_at IS NULL AND ${POST_VISIBLE('p', 'pu', '$1')}
        AND EXISTS (SELECT 1 FROM librishelf.comments mine
                    WHERE mine.user_id = $1 AND mine.post_type = c.post_type AND mine.post_id = c.post_id AND mine.id < c.id)
      UNION ALL
      SELECT 'follower', NULL, NULL, f.follower_id, f.accepted_at, NULL
      FROM librishelf.follows f
      WHERE f.followee_id = $1 AND f.status = 'accepted' AND f.accepted_at <= f.created_at + interval '1 second'
    ) x
    JOIN librishelf.users a ON a.id = x.actor_id AND a.is_active IS NOT FALSE
    WHERE x.actor_id <> $1 AND x.created_at > now() - interval '${DAYS} days' AND ${NOT_BLOCKED('x.actor_id', '$1')}
  )`

export const ACTIVITY_QUERIES = {
  // Junta por ação e post; seguidores, por dia. actors: até 3, do mais recente
  LIST: `
    WITH ${EVENTS},
    people AS (
      SELECT kind, post_type, post_id, actor_id, CASE WHEN kind = 'follower' THEN created_at::date END AS day,
             max(created_at) AS at, (array_agg(body ORDER BY created_at DESC))[1] AS body
      FROM events GROUP BY 1, 2, 3, 4, 5
    ),
    grouped AS (
      SELECT kind, post_type, post_id, day, max(at) AS at, count(*)::int AS people,
             (array_agg(actor_id ORDER BY at DESC))[1:3] AS actors, (array_agg(body ORDER BY at DESC))[1] AS body
      FROM people GROUP BY kind, post_type, post_id, day
    )
    SELECT g.kind, g.post_type, g.post_id, g.at, g.people, left(g.body, 140) AS body,
           g.at > me.activity_seen_at AS unread, COALESCE(b.title, l.title) AS title,
           (SELECT json_agg(json_build_object('username', a.name, 'isPublic', a.is_public, 'avatarVersion', ${AVATAR_FOR('a', '$1')})
                            ORDER BY array_position(g.actors, a.id))
            FROM librishelf.users a WHERE a.id = ANY(g.actors)) AS actors
    FROM grouped g
    JOIN librishelf.users me ON me.id = $1
    LEFT JOIN librishelf.posts p ON p.type = g.post_type AND p.id = g.post_id
    LEFT JOIN librishelf.books b ON b.id = p.book_id
    LEFT JOIN librishelf.lists l ON p.type = 'list' AND l.id = p.id
    ORDER BY g.at DESC
    LIMIT 40
  `,
  UNREAD: `
    WITH ${EVENTS}
    SELECT count(DISTINCT (e.kind, e.post_type, e.post_id))::int AS total
    FROM events e JOIN librishelf.users me ON me.id = $1
    WHERE e.created_at > me.activity_seen_at
  `,
  SEEN: 'UPDATE librishelf.users SET activity_seen_at = now() WHERE id = $1',
  // Para o aviso no celular: curtidas e comentários ainda não vistos nem avisados
  // (seguidor novo já tem o próprio aviso)
  TO_PUSH: `
    WITH ${EVENTS},
    fresh AS (
      SELECT e.* FROM events e JOIN librishelf.users me ON me.id = $1
      WHERE e.kind <> 'follower' AND e.created_at > GREATEST(me.activity_seen_at, me.activity_pushed_at)
    ),
    last AS (SELECT * FROM fresh ORDER BY (kind <> 'like') DESC, created_at DESC LIMIT 1)
    SELECT last.kind, last.post_type, last.post_id, left(last.body, 120) AS body, a.name AS actor,
           COALESCE(b.title, l.title) AS title,
           (SELECT count(DISTINCT f.actor_id)::int FROM fresh f
            WHERE f.kind = last.kind AND f.post_type = last.post_type AND f.post_id = last.post_id) AS people,
           (SELECT count(DISTINCT (f.kind, f.post_type, f.post_id))::int FROM fresh f) AS total
    FROM last
    JOIN librishelf.users a ON a.id = last.actor_id
    JOIN librishelf.posts p ON p.type = last.post_type AND p.id = last.post_id
    LEFT JOIN librishelf.books b ON b.id = p.book_id
    LEFT JOIN librishelf.lists l ON p.type = 'list' AND l.id = p.id
  `,
  PUSHED: 'UPDATE librishelf.users SET activity_pushed_at = now() WHERE id = $1',
  // Quem recebe o aviso de um comentário: o dono do post e quem já comentou nele
  AUDIENCE: `
    SELECT p.user_id AS id FROM librishelf.posts p WHERE p.type = $1 AND p.id = $2 AND p.user_id <> $3
    UNION
    SELECT c.user_id FROM librishelf.comments c WHERE c.post_type = $1 AND c.post_id = $2 AND c.user_id <> $3
  `
}
