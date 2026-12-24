-- 033 — seguir na hora
-- Idempotente: pode rodar mais de uma vez.
--
-- Quem tem biblioteca pública pode ser seguido na hora. "Aprovar quem segue
-- você" (follow_approval) volta ao pedido com aprovação. As contas que já
-- existiam continuam aprovando; as novas nascem com a opção desligada. Com a
-- biblioteca privada, o pedido sempre espera a aprovação.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS follow_approval boolean NOT NULL DEFAULT true;
ALTER TABLE librishelf.users ALTER COLUMN follow_approval SET DEFAULT false;

-- Aviso novo: "começou a seguir você"
ALTER TABLE librishelf.follow_email_queue DROP CONSTRAINT IF EXISTS follow_email_queue_kind_check;
ALTER TABLE librishelf.follow_email_queue
  ADD CONSTRAINT follow_email_queue_kind_check CHECK (kind IN ('request', 'accepted', 'follower'));
