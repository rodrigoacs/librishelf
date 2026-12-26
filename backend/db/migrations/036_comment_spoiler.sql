-- 036 — spoiler nos comentários
-- Idempotente: pode rodar mais de uma vez.
--
-- Quem comenta avisa que o texto tem spoiler: aparece coberto até a pessoa
-- pedir para ver, e o trecho não sai nos avisos (queries/activity.js).
ALTER TABLE librishelf.comments ADD COLUMN IF NOT EXISTS has_spoiler boolean NOT NULL DEFAULT false;
