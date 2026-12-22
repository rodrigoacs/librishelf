export const APPLE_QUERIES = {
  ACCOUNT_TOKEN: 'SELECT apple_account_token FROM librishelf.users WHERE id = $1',
  USER_BY_TOKEN: 'SELECT id FROM librishelf.users WHERE apple_account_token = $1',

  // Pro que já vale por outro caminho (site, concedido): não vender outro por cima
  OTHER_PRO: `
    SELECT ends_at FROM librishelf.entitlements
    WHERE user_id = $1 AND source NOT IN ('apple', 'trial') AND status = 'active'
      AND (ends_at IS NULL OR ends_at > now())
    ORDER BY ends_at DESC NULLS FIRST
    LIMIT 1
  `,
  RENEWING: `
    SELECT 1 FROM librishelf.entitlements
    WHERE user_id = $1 AND source = 'apple' AND status = 'active' AND auto_renew AND ends_at > now()
  `,

  OWNER_LOCK: "SELECT user_id FROM librishelf.entitlements WHERE source = 'apple' AND external_id = $1 FOR UPDATE",

  // Uma linha por assinatura (external_id = originalTransactionId), que segue
  // as renovações e a troca de plano. Revogado no Admin continua revogado.
  UPSERT_ENTITLEMENT: `
    INSERT INTO librishelf.entitlements (user_id, kind, source, starts_at, ends_at, status, auto_renew, canceled_at, external_id)
    VALUES ($1, $2, 'apple', $3, $4, $5, $6, CASE WHEN $6 THEN NULL ELSE now() END, $7)
    ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL DO UPDATE
    SET kind = EXCLUDED.kind,
        ends_at = EXCLUDED.ends_at,
        status = CASE WHEN entitlements.status = 'canceled' THEN 'canceled' ELSE EXCLUDED.status END,
        auto_renew = EXCLUDED.auto_renew,
        canceled_at = CASE WHEN EXCLUDED.auto_renew THEN NULL ELSE COALESCE(entitlements.canceled_at, now()) END,
        updated_at = now()
    RETURNING id, status
  `,
  UPSERT_PAYMENT: `
    INSERT INTO librishelf.payments (user_id, offer_code, provider, external_id, amount_cents, currency, status, entitlement_id, paid_at, refunded_at, raw)
    VALUES ($1, $2, 'apple', $3, $4, $5, $6, $7, $8, $9, $10)
    ON CONFLICT (provider, external_id) DO UPDATE
    SET status = EXCLUDED.status, refunded_at = EXCLUDED.refunded_at, updated_at = now()
  `,

  // Renovação que devia ter chegado: vence em 1 dia ou venceu há até 60 (o
  // prazo em que a Apple ainda tenta cobrar)
  RECONCILE: `
    SELECT external_id FROM librishelf.entitlements
    WHERE source = 'apple' AND auto_renew AND status IN ('active', 'expired')
      AND ends_at BETWEEN now() - interval '60 days' AND now() + interval '1 day'
    LIMIT 500
  `
}
