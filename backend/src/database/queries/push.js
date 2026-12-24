export const PUSH_QUERIES = {
  UPSERT_DEVICE: `
    INSERT INTO librishelf.push_devices (token, user_id, platform, session_jti, locale)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (token) DO UPDATE
    SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, session_jti = EXCLUDED.session_jti,
        locale = EXCLUDED.locale, updated_at = now()
  `,
  DELETE_DEVICE: 'DELETE FROM librishelf.push_devices WHERE token = $1 AND user_id = $2',
  DELETE_DEAD: 'DELETE FROM librishelf.push_devices WHERE token = $1',
  // Sessão encerrada ou senha trocada depois do registro: o aparelho não recebe mais
  DEVICES: `
    SELECT d.token, d.platform, d.locale
    FROM librishelf.push_devices d
    JOIN librishelf.users u ON u.id = d.user_id AND u.is_active IS NOT FALSE
    WHERE d.user_id = $1
      AND (u.password_changed_at IS NULL OR d.updated_at >= u.password_changed_at)
      AND NOT EXISTS (SELECT 1 FROM librishelf.revoked_sessions s WHERE s.jti = d.session_jti)
  `,
  PREFS: 'SELECT push_follows, push_loans, push_activity FROM librishelf.users WHERE id = $1',
  SET_PREFS: `
    UPDATE librishelf.users
    SET push_follows = COALESCE($2, push_follows), push_loans = COALESCE($3, push_loans),
        push_activity = COALESCE($4, push_activity)
    WHERE id = $1
    RETURNING push_follows, push_loans, push_activity
  `,
  // O aviso ainda vale? Pedido pode ter sido cancelado, recusado ou bloqueado
  FOLLOW: `
    SELECT a.name AS actor
    FROM librishelf.follows f
    JOIN librishelf.users a ON a.id = $2 AND a.is_active IS NOT FALSE
    WHERE (($3 = 'request' AND f.follower_id = $2 AND f.followee_id = $1 AND f.status = 'pending')
        OR ($3 = 'accepted' AND f.follower_id = $1 AND f.followee_id = $2 AND f.status = 'accepted')
        OR ($3 = 'follower' AND f.follower_id = $2 AND f.followee_id = $1 AND f.status = 'accepted'))
  `,
  // Sem acesso há mais de 90 dias (a validade da sessão do app)
  DELETE_STALE: "DELETE FROM librishelf.push_devices WHERE updated_at < now() - interval '90 days'"
}
