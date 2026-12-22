-- Avisos no celular (apps das lojas). Um registro por aparelho com o app: o
-- token é o endereço do aparelho no serviço de push (APNs no iPhone, FCM no
-- Android) e muda de dono quando outra conta entra no mesmo aparelho.
CREATE TABLE IF NOT EXISTS librishelf.push_devices (
  token       text PRIMARY KEY CHECK (char_length(token) BETWEEN 32 AND 4096),
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  platform    text NOT NULL CHECK (platform IN ('ios', 'android')),
  -- Sessão que registrou: "Sair" encerra a sessão e o aparelho para de receber
  session_jti text NOT NULL CHECK (char_length(session_jti) <= 64),
  locale      text NOT NULL DEFAULT 'pt' CHECK (locale IN ('pt', 'en')),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_devices_user ON librishelf.push_devices (user_id);
-- O que avisar (Conta → Avisos). Só vale para quem permitiu avisos no aparelho.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS push_follows boolean NOT NULL DEFAULT true;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS push_loans boolean NOT NULL DEFAULT true;
