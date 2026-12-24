-- 035 — avisos de curtidas, comentários e seguidores novos
-- Idempotente: pode rodar mais de uma vez.
--
-- Os avisos não têm tabela: saem das próprias curtidas, comentários e
-- seguidores (queries/activity.js), então apagar, ocultar ou bloquear já tira
-- o aviso. Aqui ficam só até onde a pessoa viu e até onde o celular avisou.
ALTER TABLE librishelf.users
  ADD COLUMN IF NOT EXISTS activity_seen_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS activity_pushed_at timestamptz,
  ADD COLUMN IF NOT EXISTS push_activity boolean NOT NULL DEFAULT true;
