-- Origem do cadastro (pacote 63): parâmetros UTM do link de divulgação que
-- trouxe a pessoa (first-touch, guardados no navegador por até 30 dias e
-- mandados no cadastro). Só a API valida (minúsculas, [a-z0-9_-], até 100);
-- sem campanha = tudo nulo. Usado só no Admin (aba Campanhas).
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_source text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_medium text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_campaign text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_content text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_term text;
