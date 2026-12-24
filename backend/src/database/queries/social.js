// Seguir leitores e os avisos por e-mail de seguidores.
// Parte de database/queries.js, que reexporta todos os grupos.

import { AVATAR_FOR } from './fragments.js'
import { EVENT_SELECT } from './posts.js'

export const SOCIAL_QUERIES = {
  FOLLOW_STATUS: 'SELECT status FROM librishelf.follows WHERE follower_id = $1 AND followee_id = $2',
  // $3 = 'accepted' (seguir na hora) ou 'pending'. Um pedido que já esperava
  // passa a valer se agora dá para seguir na hora; seguir aceito não volta atrás.
  // → linha só quando algo mudou
  REQUEST_FOLLOW: `
    INSERT INTO librishelf.follows AS f (follower_id, followee_id, status, accepted_at)
    VALUES ($1, $2, $3, CASE WHEN $3 = 'accepted' THEN now() END)
    ON CONFLICT (follower_id, followee_id) DO UPDATE
      SET status = 'accepted', accepted_at = now()
      WHERE f.status = 'pending' AND EXCLUDED.status = 'accepted'
    RETURNING status
  `,
  DELETE_FOLLOW: 'DELETE FROM librishelf.follows WHERE follower_id = $1 AND followee_id = $2 AND status = ANY($3) RETURNING status',
  ACCEPT_FOLLOW: `
    UPDATE librishelf.follows SET status = 'accepted', accepted_at = now()
    WHERE follower_id = $1 AND followee_id = $2 AND status = 'pending'
    RETURNING status
  `,
  // Bloqueios (migration 007)
  IS_BLOCKED: `
    SELECT
      EXISTS (SELECT 1 FROM librishelf.blocks WHERE blocker_id = $1 AND blocked_id = $2) AS blocked_by_me,
      EXISTS (SELECT 1 FROM librishelf.blocks WHERE blocker_id = $2 AND blocked_id = $1) AS blocked_me
  `,
  BLOCK: `
    INSERT INTO librishelf.blocks (blocker_id, blocked_id) VALUES ($1, $2)
    ON CONFLICT (blocker_id, blocked_id) DO NOTHING
  `,
  DELETE_FOLLOWS_BETWEEN: `
    DELETE FROM librishelf.follows
    WHERE (follower_id = $1 AND followee_id = $2) OR (follower_id = $2 AND followee_id = $1)
  `,
  UNBLOCK: 'DELETE FROM librishelf.blocks WHERE blocker_id = $1 AND blocked_id = $2 RETURNING blocked_id',
  BLOCKED_LIST: `
    SELECT u.name AS username, bl.created_at
    FROM librishelf.blocks bl JOIN librishelf.users u ON u.id = bl.blocked_id
    WHERE bl.blocker_id = $1
    ORDER BY bl.created_at DESC
  `,
  PENDING_COUNT: `
    SELECT count(*)::int AS count
    FROM librishelf.follows f JOIN librishelf.users u ON u.id = f.follower_id
    WHERE f.followee_id = $1 AND f.status = 'pending' AND u.is_active IS NOT FALSE
  `,
  CONNECTIONS: `
    SELECT 'following' AS kind, u.name AS username, f.status, f.created_at, u.is_public, ${AVATAR_FOR('u', '$1')} AS avatar_version
    FROM librishelf.follows f JOIN librishelf.users u ON u.id = f.followee_id
    WHERE f.follower_id = $1 AND u.is_active IS NOT FALSE
    UNION ALL
    SELECT CASE WHEN f.status = 'pending' THEN 'request' ELSE 'follower' END, u.name, f.status, f.created_at, u.is_public, ${AVATAR_FOR('u', '$1')}
    FROM librishelf.follows f JOIN librishelf.users u ON u.id = f.follower_id
    WHERE f.followee_id = $1 AND u.is_active IS NOT FALSE
    ORDER BY created_at DESC
  `,
  // Feed de quem $1 segue (pedido aceito) e que mantém "aceitar seguidores"
  // ligado. $4 = tipos de post que entram (versões antigas do app não
  // conhecem todos); "adicionou" entra sempre. Fora: o que a moderação
  // ocultou e lista sem nenhum livro.
  FEED: `
    WITH followed AS (
      SELECT f.followee_id
      FROM librishelf.follows f
      JOIN librishelf.users u ON u.id = f.followee_id
      WHERE f.follower_id = $1 AND f.status = 'accepted' AND u.show_activity AND u.is_active IS NOT FALSE
    ),
    events AS (
      SELECT p.type, p.created_at AS at, p.day, p.book_id, p.user_id, p.id AS item_id
      FROM librishelf.posts p
      WHERE p.type = ANY($4) AND p.user_id IN (SELECT followee_id FROM followed) AND p.hidden_at IS NULL
        AND (p.type <> 'list' OR EXISTS (SELECT 1 FROM librishelf.list_items li WHERE li.list_id = p.id))
      UNION ALL
      SELECT 'added', b.created_at, NULL, b.id, b.user_id, NULL
      FROM librishelf.books b
      WHERE b.user_id IN (SELECT followee_id FROM followed)
    )
    ${EVENT_SELECT('$1', { cut: 280 })}
    ORDER BY e.at DESC, e.book_id DESC NULLS LAST, e.type, e.item_id
    LIMIT $2 OFFSET $3
  `
}

// Aviso por e-mail de seguidores (migration 010)
export const FOLLOW_EMAIL_QUERIES = {
  // Só entra na fila quem quer o aviso e tem e-mail confirmado
  ENQUEUE: `
    INSERT INTO librishelf.follow_email_queue (user_id, kind, actor_id)
    SELECT u.id, $2, $3 FROM librishelf.users u
    WHERE u.id = $1 AND u.follow_emails AND u.email_verified_at IS NOT NULL AND u.is_active IS NOT FALSE
    ON CONFLICT (user_id, kind, actor_id) DO NOTHING
    RETURNING user_id
  `,
  DEQUEUE: 'DELETE FROM librishelf.follow_email_queue WHERE user_id = $1 AND kind = $2 AND actor_id = $3',
  // Bloqueio: some tudo entre os dois, nos dois sentidos
  DEQUEUE_PAIR: `
    DELETE FROM librishelf.follow_email_queue
    WHERE (user_id = $1 AND actor_id = $2) OR (user_id = $2 AND actor_id = $1)
  `,
  CLEAR_USER: 'DELETE FROM librishelf.follow_email_queue WHERE user_id = $1',
  // Quem tem aviso na fila e já pode receber (último e-mail há mais de $1 segundos)
  DUE_USERS: `
    SELECT DISTINCT q.user_id
    FROM librishelf.follow_email_queue q
    JOIN librishelf.users u ON u.id = q.user_id
    WHERE u.follow_emails
      AND (u.follow_email_sent_at IS NULL OR u.follow_email_sent_at <= now() - make_interval(secs => $1))
    LIMIT 200
  `,
  // Reserva o envio (vale com mais de um processo): só um consegue
  CLAIM: `
    WITH prev AS (SELECT follow_email_sent_at FROM librishelf.users WHERE id = $1)
    UPDATE librishelf.users u
    SET follow_email_sent_at = now()
    WHERE u.id = $1 AND u.follow_emails AND u.email_verified_at IS NOT NULL AND u.is_active IS NOT FALSE
      AND (u.follow_email_sent_at IS NULL OR u.follow_email_sent_at <= now() - make_interval(secs => $2))
      AND EXISTS (SELECT 1 FROM librishelf.follow_email_queue q WHERE q.user_id = u.id)
    RETURNING u.id, u.name, u.email, u.email_locale, (SELECT follow_email_sent_at FROM prev) AS previous_sent_at, now() AS claimed_at
  `,
  RELEASE: 'UPDATE librishelf.users SET follow_email_sent_at = $2 WHERE id = $1',
  // Avisos que ainda valem: pedido ainda pendente / seguir ainda aceito, sem bloqueio
  PENDING_ITEMS: `
    SELECT q.kind, q.actor_id, a.name AS actor, q.created_at
    FROM librishelf.follow_email_queue q
    JOIN librishelf.users a ON a.id = q.actor_id
    WHERE q.user_id = $1
      AND a.is_active IS NOT FALSE
      AND (
        (q.kind = 'request' AND EXISTS (SELECT 1 FROM librishelf.follows f
          WHERE f.follower_id = q.actor_id AND f.followee_id = q.user_id AND f.status = 'pending'))
        OR
        (q.kind = 'accepted' AND EXISTS (SELECT 1 FROM librishelf.follows f
          WHERE f.follower_id = q.user_id AND f.followee_id = q.actor_id AND f.status = 'accepted'))
        OR
        (q.kind = 'follower' AND EXISTS (SELECT 1 FROM librishelf.follows f
          WHERE f.follower_id = q.actor_id AND f.followee_id = q.user_id AND f.status = 'accepted'))
      )
      AND NOT EXISTS (SELECT 1 FROM librishelf.blocks b
        WHERE (b.blocker_id = q.user_id AND b.blocked_id = q.actor_id) OR (b.blocker_id = q.actor_id AND b.blocked_id = q.user_id))
    ORDER BY q.created_at
  `,
  DELETE_UPTO: 'DELETE FROM librishelf.follow_email_queue WHERE user_id = $1 AND created_at <= $2',
  SET_PREFS: `
    UPDATE librishelf.users
    SET follow_emails = COALESCE($2, follow_emails),
        email_locale = COALESCE($3, email_locale),
        updated_at = now()
    WHERE id = $1
    RETURNING follow_emails, email_locale
  `
}
