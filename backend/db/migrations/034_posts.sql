-- 034 — posts da comunidade: comentários, curtidas e texto ao atualizar a leitura
-- Idempotente: pode rodar mais de uma vez.
--
-- Um post é algo que aparece no feed: resenha, lista pública, leitura
-- concluída ou atualização da leitura com texto. Comentários e curtidas
-- apontam para o post por uma coluna de cada tipo (com chave estrangeira:
-- apagou o post, somem junto); post_type e post_id repetem isso para as
-- consultas. Quem vê um post está em database/queries/posts.js.

-- Texto que a pessoa escreve ao atualizar a página ou a %
CREATE TABLE IF NOT EXISTS librishelf.reading_updates (
  id            serial PRIMARY KEY,
  reading_id    integer NOT NULL REFERENCES librishelf.readings(id) ON DELETE CASCADE,
  book_id       integer NOT NULL REFERENCES librishelf.books(id) ON DELETE CASCADE,
  user_id       integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  body          text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  has_spoiler   boolean NOT NULL DEFAULT false,
  page          integer,
  percent       smallint,
  hidden_at     timestamptz,
  hidden_reason text,
  reviewed_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reading_updates_user ON librishelf.reading_updates (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reading_updates_book ON librishelf.reading_updates (book_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reading_updates_reading ON librishelf.reading_updates (reading_id);

CREATE TABLE IF NOT EXISTS librishelf.comments (
  id            serial PRIMARY KEY,
  review_id     integer REFERENCES librishelf.reviews(id) ON DELETE CASCADE,
  list_id       integer REFERENCES librishelf.lists(id) ON DELETE CASCADE,
  reading_id    integer REFERENCES librishelf.readings(id) ON DELETE CASCADE,
  update_id     integer REFERENCES librishelf.reading_updates(id) ON DELETE CASCADE,
  user_id       integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  body          text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  hidden_at     timestamptz,
  hidden_reason text,
  reviewed_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  post_type     text NOT NULL GENERATED ALWAYS AS (CASE
                  WHEN review_id IS NOT NULL THEN 'review' WHEN list_id IS NOT NULL THEN 'list'
                  WHEN reading_id IS NOT NULL THEN 'read' ELSE 'update' END) STORED,
  post_id       integer NOT NULL GENERATED ALWAYS AS (COALESCE(review_id, list_id, reading_id, update_id)) STORED,
  CONSTRAINT comments_one_post CHECK (num_nonnulls(review_id, list_id, reading_id, update_id) = 1)
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON librishelf.comments (post_type, post_id, id);
CREATE INDEX IF NOT EXISTS idx_comments_user ON librishelf.comments (user_id);
CREATE INDEX IF NOT EXISTS idx_comments_review ON librishelf.comments (review_id) WHERE review_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_comments_list ON librishelf.comments (list_id) WHERE list_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_comments_reading ON librishelf.comments (reading_id) WHERE reading_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_comments_update ON librishelf.comments (update_id) WHERE update_id IS NOT NULL;

-- Curtidas dos outros posts (as de resenha continuam em review_likes)
CREATE TABLE IF NOT EXISTS librishelf.post_likes (
  list_id    integer REFERENCES librishelf.lists(id) ON DELETE CASCADE,
  reading_id integer REFERENCES librishelf.readings(id) ON DELETE CASCADE,
  update_id  integer REFERENCES librishelf.reading_updates(id) ON DELETE CASCADE,
  user_id    integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  post_type  text NOT NULL GENERATED ALWAYS AS (CASE
               WHEN list_id IS NOT NULL THEN 'list' WHEN reading_id IS NOT NULL THEN 'read' ELSE 'update' END) STORED,
  post_id    integer NOT NULL GENERATED ALWAYS AS (COALESCE(list_id, reading_id, update_id)) STORED,
  CONSTRAINT post_likes_one_post CHECK (num_nonnulls(list_id, reading_id, update_id) = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_post_likes ON librishelf.post_likes (post_type, post_id, user_id);
CREATE INDEX IF NOT EXISTS idx_post_likes_user ON librishelf.post_likes (user_id);
CREATE INDEX IF NOT EXISTS idx_post_likes_reading ON librishelf.post_likes (reading_id) WHERE reading_id IS NOT NULL;

-- Denúncias de comentário ou de atualização da leitura (uma por pessoa)
CREATE TABLE IF NOT EXISTS librishelf.post_reports (
  id          serial PRIMARY KEY,
  comment_id  integer REFERENCES librishelf.comments(id) ON DELETE CASCADE,
  update_id   integer REFERENCES librishelf.reading_updates(id) ON DELETE CASCADE,
  reporter_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  reason      text NOT NULL CHECK (reason IN ('spoiler', 'offensive', 'spam', 'other')),
  note        text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT post_reports_one_target CHECK (num_nonnulls(comment_id, update_id) = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_post_reports_comment ON librishelf.post_reports (comment_id, reporter_id) WHERE comment_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_post_reports_update ON librishelf.post_reports (update_id, reporter_id) WHERE update_id IS NOT NULL;

-- Todos os posts num lugar só. is_open: quem vê a biblioteca pública também
-- vê (resenha para todos e lista pública); o resto é só para seguidores.
CREATE OR REPLACE VIEW librishelf.posts AS
  SELECT 'review'::text AS type, r.id, r.user_id, r.book_id, r.created_at, NULL::text AS day, r.hidden_at, (r.visibility = 'public') AS is_open
  FROM librishelf.reviews r
  UNION ALL
  SELECT 'list', l.id, l.user_id, NULL::integer, l.created_at, NULL, NULL::timestamptz, true
  FROM librishelf.lists l WHERE l.is_public
  UNION ALL
  -- day: a data da leitura como foi escolhida (sem fuso); created_at só ordena
  SELECT 'read', rd.id, b.user_id, b.id, (rd.finished_on::timestamp AT TIME ZONE 'UTC'), to_char(rd.finished_on, 'YYYY-MM-DD'), NULL::timestamptz, false
  FROM librishelf.readings rd JOIN librishelf.books b ON b.id = rd.book_id WHERE rd.finished_on IS NOT NULL
  UNION ALL
  SELECT 'update', ru.id, ru.user_id, ru.book_id, ru.created_at, NULL, ru.hidden_at, false
  FROM librishelf.reading_updates ru;

CREATE OR REPLACE VIEW librishelf.all_likes AS
  SELECT 'review'::text AS post_type, rl.review_id AS post_id, rl.user_id, rl.created_at FROM librishelf.review_likes rl
  UNION ALL
  SELECT pl.post_type, pl.post_id, pl.user_id, pl.created_at FROM librishelf.post_likes pl;
