-- =============================================================================
-- Librishelf — schema completo do banco (estado após todas as migrations)
--
-- Instalação nova:   psql -d SEU_BANCO -f backend/db/schema.sql
-- Banco existente:   aplique só os arquivos de backend/db/migrations/ em ordem.
-- =============================================================================

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;

-- SCHEMA: librishelf
CREATE SCHEMA librishelf;

-- FUNCTION: add_book(text, text, text, text, text[], text, text, integer)
CREATE FUNCTION librishelf.add_book(p_title text, p_pubdate text, p_author_name text, p_publisher_name text, p_tags text[], p_read_date text, p_isbn text, p_user_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_author_id INTEGER;
    v_publisher_id INTEGER := NULL; -- Inicia como NULL
    v_tag_id INTEGER;
    v_book_id INTEGER;
    v_tag_name TEXT;
BEGIN
    
    -- 1. Encontrar ou Inserir o Autor (Sua lógica está correta)
    -- (Assumindo que o autor é obrigatório e nunca será nulo)
    SELECT id INTO v_author_id FROM librishelf.authors WHERE name = p_author_name;
    IF NOT FOUND THEN
        INSERT INTO librishelf.authors (name) VALUES (p_author_name)
        RETURNING id INTO v_author_id;
    END IF;

    -- 2. Encontrar ou Inserir a Editora (LÓGICA CORRIGIDA)
    -- Só execute este bloco se p_publisher_name NÃO for nulo E NÃO for vazio
    IF p_publisher_name IS NOT NULL AND p_publisher_name <> '' THEN
        SELECT id INTO v_publisher_id FROM librishelf.publishers WHERE name = p_publisher_name;

        IF NOT FOUND THEN
            INSERT INTO librishelf.publishers (name) VALUES (p_publisher_name)
            RETURNING id INTO v_publisher_id;
        END IF;
    END IF;
    -- Se p_publisher_name for nulo, v_publisher_id permanecerá NULL.

    -- 3. Inserir o Livro principal
    -- Esta query agora funciona mesmo se v_publisher_id for NULL
    INSERT INTO librishelf.books (
        title, 
        publication_date, 
        read_date, 
        isbn, 
        user_id, 
        publisher_id -- Esta coluna DEVE aceitar NULLs
    ) VALUES (
        p_title,
        p_pubdate::DATE,
        p_read_date::DATE,
        p_isbn,
        p_user_id,
        v_publisher_id -- Insere o ID encontrado ou NULL
    )
    RETURNING id INTO v_book_id;

    -- 4. Ligar o Livro ao Autor (Sua lógica está correta)
    INSERT INTO librishelf.books_authors_link (book_id, author_id)
    VALUES (v_book_id, v_author_id);

    -- 5. Iterar (LOOP) sobre o array de Tags (Sua lógica está correta)
    FOREACH v_tag_name IN ARRAY p_tags
    LOOP
        SELECT id INTO v_tag_id FROM librishelf.tags WHERE name = v_tag_name;
        
        IF NOT FOUND THEN
            INSERT INTO librishelf.tags (name) VALUES (v_tag_name)
            RETURNING id INTO v_tag_id;
        END IF;

        INSERT INTO librishelf.books_tags_link (book_id, tag_id)
        VALUES (v_book_id, v_tag_id);
    END LOOP;

    -- 6. Retornar o ID do novo livro
    RETURN v_book_id;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Erro ao inserir livro: %', SQLERRM;
        RAISE;
END;
$$;

-- FUNCTION: update_book(integer, text, text, text, text, text[], text, text)
CREATE FUNCTION librishelf.update_book(p_book_id integer, p_title text, p_pubdate text, p_author_name text, p_publisher_name text, p_tags text[], p_read_date text, p_isbn text) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_author_id INTEGER;
    v_publisher_id INTEGER := NULL;
    v_tag_id INTEGER;
    v_tag_name TEXT;
BEGIN
    
    -- 1. Encontrar ou Inserir o Autor
    SELECT id INTO v_author_id FROM librishelf.authors WHERE name = p_author_name;
    IF NOT FOUND THEN
        INSERT INTO librishelf.authors (name) VALUES (p_author_name)
        RETURNING id INTO v_author_id;
    END IF;

    -- 2. Encontrar ou Inserir a Editora (com a lógica de NULL que fizemos)
    IF p_publisher_name IS NOT NULL AND p_publisher_name <> '' THEN
        SELECT id INTO v_publisher_id FROM librishelf.publishers WHERE name = p_publisher_name;
        IF NOT FOUND THEN
            INSERT INTO librishelf.publishers (name) VALUES (p_publisher_name)
            RETURNING id INTO v_publisher_id;
        END IF;
    END IF;

    -- 3. Atualizar a tabela principal 'books'
    UPDATE librishelf.books
    SET 
        title = p_title,
        publication_date = p_pubdate::DATE,
        read_date = p_read_date::DATE,
        isbn = p_isbn,
        publisher_id = v_publisher_id
    WHERE id = p_book_id;

    -- 4. Substituir Autores (DELETE + INSERT)
    DELETE FROM librishelf.books_authors_link WHERE book_id = p_book_id;
    INSERT INTO librishelf.books_authors_link (book_id, author_id)
    VALUES (p_book_id, v_author_id);

    -- 5. Substituir Tags (DELETE + INSERT)
    DELETE FROM librishelf.books_tags_link WHERE book_id = p_book_id;
    
    FOREACH v_tag_name IN ARRAY p_tags
    LOOP
        SELECT id INTO v_tag_id FROM librishelf.tags WHERE name = v_tag_name;
        IF NOT FOUND THEN
            INSERT INTO librishelf.tags (name) VALUES (v_tag_name)
            RETURNING id INTO v_tag_id;
        END IF;
        
        INSERT INTO librishelf.books_tags_link (book_id, tag_id)
        VALUES (p_book_id, v_tag_id);
    END LOOP;

EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Erro ao atualizar livro: %', SQLERRM;
        RAISE;
END;
$$;

-- TABLE: authors
CREATE TABLE librishelf.authors (
    id integer NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);

-- SEQUENCE: authors_id_seq
CREATE SEQUENCE librishelf.authors_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- SEQUENCE OWNED BY: authors_id_seq
ALTER SEQUENCE librishelf.authors_id_seq OWNED BY librishelf.authors.id;

-- TABLE: books
CREATE TABLE librishelf.books (
    id integer NOT NULL,
    title text NOT NULL,
    read_date timestamp without time zone,
    publication_date timestamp without time zone,
    series_index real,
    isbn text,
    last_modified timestamp without time zone DEFAULT now(),
    user_id integer NOT NULL,
    publisher_id integer
);

-- TABLE: books_authors_link
CREATE TABLE librishelf.books_authors_link (
    book_id integer NOT NULL,
    author_id integer NOT NULL
);

-- SEQUENCE: books_id_seq
CREATE SEQUENCE librishelf.books_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- SEQUENCE OWNED BY: books_id_seq
ALTER SEQUENCE librishelf.books_id_seq OWNED BY librishelf.books.id;

-- TABLE: books_tags_link
CREATE TABLE librishelf.books_tags_link (
    book_id integer NOT NULL,
    tag_id integer NOT NULL
);

-- TABLE: publishers
CREATE TABLE librishelf.publishers (
    id integer NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);

-- SEQUENCE: publishers_id_seq
CREATE SEQUENCE librishelf.publishers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- SEQUENCE OWNED BY: publishers_id_seq
ALTER SEQUENCE librishelf.publishers_id_seq OWNED BY librishelf.publishers.id;

-- TABLE: tags
CREATE TABLE librishelf.tags (
    id integer NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);

-- SEQUENCE: tags_id_seq
CREATE SEQUENCE librishelf.tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- SEQUENCE OWNED BY: tags_id_seq
ALTER SEQUENCE librishelf.tags_id_seq OWNED BY librishelf.tags.id;

-- TABLE: users
CREATE TABLE librishelf.users (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash text NOT NULL,
    role character varying(50) DEFAULT 'user'::character varying,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);

-- SEQUENCE: users_id_seq
CREATE SEQUENCE librishelf.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- SEQUENCE OWNED BY: users_id_seq
ALTER SEQUENCE librishelf.users_id_seq OWNED BY librishelf.users.id;

-- DEFAULT: authors id
ALTER TABLE ONLY librishelf.authors ALTER COLUMN id SET DEFAULT nextval('librishelf.authors_id_seq'::regclass);

-- DEFAULT: books id
ALTER TABLE ONLY librishelf.books ALTER COLUMN id SET DEFAULT nextval('librishelf.books_id_seq'::regclass);

-- DEFAULT: publishers id
ALTER TABLE ONLY librishelf.publishers ALTER COLUMN id SET DEFAULT nextval('librishelf.publishers_id_seq'::regclass);

-- DEFAULT: tags id
ALTER TABLE ONLY librishelf.tags ALTER COLUMN id SET DEFAULT nextval('librishelf.tags_id_seq'::regclass);

-- DEFAULT: users id
ALTER TABLE ONLY librishelf.users ALTER COLUMN id SET DEFAULT nextval('librishelf.users_id_seq'::regclass);

-- CONSTRAINT: authors authors_name_key
ALTER TABLE ONLY librishelf.authors
    ADD CONSTRAINT authors_name_key UNIQUE (name);

-- CONSTRAINT: authors authors_pkey
ALTER TABLE ONLY librishelf.authors
    ADD CONSTRAINT authors_pkey PRIMARY KEY (id);

-- CONSTRAINT: books_authors_link books_authors_link_pkey
ALTER TABLE ONLY librishelf.books_authors_link
    ADD CONSTRAINT books_authors_link_pkey PRIMARY KEY (book_id, author_id);

-- CONSTRAINT: books books_pkey
ALTER TABLE ONLY librishelf.books
    ADD CONSTRAINT books_pkey PRIMARY KEY (id);

-- CONSTRAINT: books_tags_link books_tags_link_pkey
ALTER TABLE ONLY librishelf.books_tags_link
    ADD CONSTRAINT books_tags_link_pkey PRIMARY KEY (book_id, tag_id);

-- CONSTRAINT: publishers publishers_name_key
ALTER TABLE ONLY librishelf.publishers
    ADD CONSTRAINT publishers_name_key UNIQUE (name);

-- CONSTRAINT: publishers publishers_pkey
ALTER TABLE ONLY librishelf.publishers
    ADD CONSTRAINT publishers_pkey PRIMARY KEY (id);

-- CONSTRAINT: tags tags_name_key
ALTER TABLE ONLY librishelf.tags
    ADD CONSTRAINT tags_name_key UNIQUE (name);

-- CONSTRAINT: tags tags_pkey
ALTER TABLE ONLY librishelf.tags
    ADD CONSTRAINT tags_pkey PRIMARY KEY (id);

-- CONSTRAINT: users users_email_key
ALTER TABLE ONLY librishelf.users
    ADD CONSTRAINT users_email_key UNIQUE (email);

-- CONSTRAINT: users users_name_key
ALTER TABLE ONLY librishelf.users
    ADD CONSTRAINT users_name_key UNIQUE (name);

-- CONSTRAINT: users users_pkey
ALTER TABLE ONLY librishelf.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

-- INDEX: idx_books_isbn_user
CREATE UNIQUE INDEX idx_books_isbn_user ON librishelf.books USING btree (isbn, user_id) WHERE (isbn IS NOT NULL);

-- INDEX: idx_books_title
CREATE INDEX idx_books_title ON librishelf.books USING btree (title);

-- FK CONSTRAINT: books_authors_link fk_author
ALTER TABLE ONLY librishelf.books_authors_link
    ADD CONSTRAINT fk_author FOREIGN KEY (author_id) REFERENCES librishelf.authors(id) ON DELETE CASCADE;

-- FK CONSTRAINT: books_authors_link fk_book
ALTER TABLE ONLY librishelf.books_authors_link
    ADD CONSTRAINT fk_book FOREIGN KEY (book_id) REFERENCES librishelf.books(id) ON DELETE CASCADE;

-- FK CONSTRAINT: books_tags_link fk_book
ALTER TABLE ONLY librishelf.books_tags_link
    ADD CONSTRAINT fk_book FOREIGN KEY (book_id) REFERENCES librishelf.books(id) ON DELETE CASCADE;

-- FK CONSTRAINT: books fk_publisher
ALTER TABLE ONLY librishelf.books
    ADD CONSTRAINT fk_publisher FOREIGN KEY (publisher_id) REFERENCES librishelf.publishers(id) ON DELETE SET NULL;

-- FK CONSTRAINT: books_tags_link fk_tag
ALTER TABLE ONLY librishelf.books_tags_link
    ADD CONSTRAINT fk_tag FOREIGN KEY (tag_id) REFERENCES librishelf.tags(id) ON DELETE CASCADE;

-- FK CONSTRAINT: books fk_user
ALTER TABLE ONLY librishelf.books
    ADD CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES librishelf.users(id) ON DELETE CASCADE;

-- =============================================================================
-- Migrations já incorporadas a este arquivo
-- =============================================================================


-- Bibliotecas passam a ser privadas por padrão; o usuário liga em Configurações.
ALTER TABLE librishelf.users
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;

-- Tokens emitidos antes desta data são recusados (troca de senha derruba as
-- outras sessões).
ALTER TABLE librishelf.users
  ADD COLUMN IF NOT EXISTS password_changed_at timestamp with time zone;

-- Toda listagem filtra por user_id; até aqui era seq scan em books.
CREATE INDEX IF NOT EXISTS idx_books_user_id
  ON librishelf.books (user_id);

-- A PK dos vínculos começa por book_id; os filtros e o dashboard também
-- partem de author_id / tag_id.
CREATE INDEX IF NOT EXISTS idx_books_authors_link_author_id
  ON librishelf.books_authors_link (author_id);

CREATE INDEX IF NOT EXISTS idx_books_tags_link_tag_id
  ON librishelf.books_tags_link (tag_id);

CREATE TABLE IF NOT EXISTS librishelf.schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamp without time zone NOT NULL DEFAULT now()
);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('001_public_opt_in_and_indexes')
ON CONFLICT (version) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 002 — vários autores por livro
-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- Ordem dos autores
-- ---------------------------------------------------------------------------
ALTER TABLE librishelf.books_authors_link
  ADD COLUMN IF NOT EXISTS position smallint NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- Separa nomes compostos já existentes
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  composite RECORD;
  part TEXT;
  part_index INT;
  new_author_id INT;
BEGIN
  FOR composite IN
    SELECT a.id, a.name
    FROM librishelf.authors a
    WHERE a.name LIKE '%,%'
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(string_to_array(a.name, ',')) AS p(piece)
        WHERE array_length(regexp_split_to_array(btrim(p.piece), '\s+'), 1) < 2
           OR btrim(p.piece) = ''
      )
  LOOP
    part_index := 0;

    FOREACH part IN ARRAY string_to_array(composite.name, ',')
    LOOP
      part := btrim(part);

      INSERT INTO librishelf.authors (name) VALUES (part)
      ON CONFLICT (name) DO NOTHING;
      SELECT id INTO new_author_id FROM librishelf.authors WHERE name = part;

      -- Cada livro que apontava para o nome composto passa a apontar para as
      -- partes, na ordem em que estavam escritas.
      INSERT INTO librishelf.books_authors_link (book_id, author_id, position)
      SELECT bal.book_id, new_author_id, bal.position + part_index
      FROM librishelf.books_authors_link bal
      WHERE bal.author_id = composite.id
      ON CONFLICT (book_id, author_id) DO NOTHING;

      part_index := part_index + 1;
    END LOOP;

    DELETE FROM librishelf.authors WHERE id = composite.id;  -- vínculos saem em cascata
    RAISE NOTICE 'Autor composto separado: %', composite.name;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- Funções novas (assinaturas antigas removidas para não haver ambiguidade)
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS librishelf.add_book(text, text, text, text, text[], text, text, integer);
DROP FUNCTION IF EXISTS librishelf.update_book(integer, text, text, text, text, text[], text, text);

-- Encontra ou cria um nome numa tabela de nomes únicos, sem corrida.
CREATE OR REPLACE FUNCTION librishelf.upsert_name_id(p_table regclass, p_name text)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_id integer;
BEGIN
  EXECUTE format('INSERT INTO %s (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', p_table) USING p_name;
  EXECUTE format('SELECT id FROM %s WHERE name = $1', p_table) INTO v_id USING p_name;
  RETURN v_id;
END;
$$;

-- Normaliza uma lista: tira espaços, vazios e repetidos, mantendo a 1ª ocorrência.
CREATE OR REPLACE FUNCTION librishelf.clean_name_list(p_names text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(array_agg(name ORDER BY first_pos), ARRAY[]::text[])
  FROM (
    SELECT btrim(n) AS name, min(ord) AS first_pos
    FROM unnest(COALESCE(p_names, ARRAY[]::text[])) WITH ORDINALITY AS t(n, ord)
    WHERE btrim(n) <> ''
    GROUP BY btrim(n)
  ) cleaned
$$;

CREATE OR REPLACE FUNCTION librishelf.set_book_relations(p_book_id integer, p_authors text[], p_tags text[])
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_name text;
  v_pos integer := 0;
BEGIN
  DELETE FROM librishelf.books_authors_link WHERE book_id = p_book_id;
  FOREACH v_name IN ARRAY librishelf.clean_name_list(p_authors)
  LOOP
    INSERT INTO librishelf.books_authors_link (book_id, author_id, position)
    VALUES (p_book_id, librishelf.upsert_name_id('librishelf.authors', v_name), v_pos);
    v_pos := v_pos + 1;
  END LOOP;

  DELETE FROM librishelf.books_tags_link WHERE book_id = p_book_id;
  FOREACH v_name IN ARRAY librishelf.clean_name_list(p_tags)
  LOOP
    INSERT INTO librishelf.books_tags_link (book_id, tag_id)
    VALUES (p_book_id, librishelf.upsert_name_id('librishelf.tags', v_name));
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION librishelf.add_book(
  p_title text, p_pubdate text, p_authors text[], p_publisher_name text,
  p_tags text[], p_read_date text, p_isbn text, p_user_id integer
) RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_book_id integer;
  v_publisher_id integer := NULL;
BEGIN
  IF cardinality(librishelf.clean_name_list(p_authors)) = 0 THEN
    RAISE EXCEPTION 'Pelo menos um autor é obrigatório' USING ERRCODE = '22023';
  END IF;

  IF p_publisher_name IS NOT NULL AND btrim(p_publisher_name) <> '' THEN
    v_publisher_id := librishelf.upsert_name_id('librishelf.publishers', btrim(p_publisher_name));
  END IF;

  INSERT INTO librishelf.books (title, publication_date, read_date, isbn, user_id, publisher_id)
  VALUES (p_title, p_pubdate::date, p_read_date::date, p_isbn, p_user_id, v_publisher_id)
  RETURNING id INTO v_book_id;

  PERFORM librishelf.set_book_relations(v_book_id, p_authors, p_tags);

  RETURN v_book_id;
END;
$$;

CREATE OR REPLACE FUNCTION librishelf.update_book(
  p_book_id integer, p_title text, p_pubdate text, p_authors text[],
  p_publisher_name text, p_tags text[], p_read_date text, p_isbn text
) RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_publisher_id integer := NULL;
BEGIN
  IF cardinality(librishelf.clean_name_list(p_authors)) = 0 THEN
    RAISE EXCEPTION 'Pelo menos um autor é obrigatório' USING ERRCODE = '22023';
  END IF;

  IF p_publisher_name IS NOT NULL AND btrim(p_publisher_name) <> '' THEN
    v_publisher_id := librishelf.upsert_name_id('librishelf.publishers', btrim(p_publisher_name));
  END IF;

  UPDATE librishelf.books
  SET title = p_title,
      publication_date = p_pubdate::date,
      read_date = p_read_date::date,
      isbn = p_isbn,
      publisher_id = v_publisher_id,
      last_modified = now()
  WHERE id = p_book_id;

  PERFORM librishelf.set_book_relations(p_book_id, p_authors, p_tags);
END;
$$;

INSERT INTO librishelf.schema_migrations (version)
VALUES ('002_multiple_authors')
ON CONFLICT (version) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 003 — nomes por usuário, ISBN normalizado, avaliação, comunidade e seguidores
-- ---------------------------------------------------------------------------
-- ===========================================================================
-- ISBN
-- ===========================================================================

-- ISBN-10 ou ISBN-13 (com ou sem hífen/espaço) → ISBN-13 com dígito
-- verificador conferido. Qualquer outra coisa → NULL.
CREATE OR REPLACE FUNCTION librishelf.normalize_isbn13(p_isbn text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
PARALLEL SAFE
AS $$
DECLARE
  d text;
  total int := 0;
  i int;
  digit int;
BEGIN
  IF p_isbn IS NULL THEN
    RETURN NULL;
  END IF;

  d := upper(regexp_replace(p_isbn, '[^0-9Xx]', '', 'g'));

  IF length(d) = 10 THEN
    IF d !~ '^[0-9]{9}[0-9X]$' THEN
      RETURN NULL;
    END IF;

    FOR i IN 1..10 LOOP
      digit := CASE WHEN substr(d, i, 1) = 'X' THEN 10 ELSE substr(d, i, 1)::int END;
      total := total + digit * (11 - i);
    END LOOP;

    IF total % 11 <> 0 THEN
      RETURN NULL;
    END IF;

    d := '978' || substr(d, 1, 9);
    total := 0;
    FOR i IN 1..12 LOOP
      total := total + substr(d, i, 1)::int * CASE WHEN i % 2 = 1 THEN 1 ELSE 3 END;
    END LOOP;

    RETURN d || ((10 - total % 10) % 10)::text;
  END IF;

  IF length(d) = 13 AND d ~ '^97[89][0-9]{10}$' THEN
    FOR i IN 1..13 LOOP
      total := total + substr(d, i, 1)::int * CASE WHEN i % 2 = 1 THEN 1 ELSE 3 END;
    END LOOP;

    IF total % 10 <> 0 THEN
      RETURN NULL;
    END IF;

    RETURN d;
  END IF;

  RETURN NULL;
END;
$$;

ALTER TABLE librishelf.books
  ADD COLUMN IF NOT EXISTS isbn13 text
  GENERATED ALWAYS AS (librishelf.normalize_isbn13(isbn)) STORED;

CREATE INDEX IF NOT EXISTS idx_books_isbn13 ON librishelf.books (isbn13) WHERE isbn13 IS NOT NULL;

-- ===========================================================================
-- Avaliação, Open Library e data de cadastro
-- ===========================================================================

ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS rating smallint;
ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS ol_work_key text;
ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS ol_edition_key text;
ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS created_at timestamp with time zone;

UPDATE librishelf.books SET created_at = COALESCE(last_modified, now()) WHERE created_at IS NULL;
ALTER TABLE librishelf.books ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE librishelf.books ALTER COLUMN created_at SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'books_rating_range') THEN
    ALTER TABLE librishelf.books ADD CONSTRAINT books_rating_range CHECK (rating BETWEEN 1 AND 5);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_books_ol_work_key ON librishelf.books (ol_work_key) WHERE ol_work_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_books_user_created ON librishelf.books (user_id, created_at DESC);

-- ===========================================================================
-- Privacidade da comunidade
-- ===========================================================================

ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS show_in_community boolean NOT NULL DEFAULT false;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS show_activity boolean NOT NULL DEFAULT false;

-- ===========================================================================
-- Seguidores
-- ===========================================================================

CREATE TABLE IF NOT EXISTS librishelf.follows (
  follower_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  followee_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  accepted_at timestamp with time zone,
  PRIMARY KEY (follower_id, followee_id),
  CONSTRAINT follows_not_self CHECK (follower_id <> followee_id),
  CONSTRAINT follows_status_valid CHECK (status IN ('pending', 'accepted'))
);

CREATE INDEX IF NOT EXISTS idx_follows_followee ON librishelf.follows (followee_id, status);

-- ===========================================================================
-- Nomes por usuário
-- ===========================================================================

ALTER TABLE librishelf.authors    ADD COLUMN IF NOT EXISTS user_id integer;
ALTER TABLE librishelf.publishers ADD COLUMN IF NOT EXISTS user_id integer;
ALTER TABLE librishelf.tags       ADD COLUMN IF NOT EXISTS user_id integer;

-- Unicidade global sai antes de criar as cópias por usuário.
ALTER TABLE librishelf.authors    DROP CONSTRAINT IF EXISTS authors_name_key;
ALTER TABLE librishelf.publishers DROP CONSTRAINT IF EXISTS publishers_name_key;
ALTER TABLE librishelf.tags       DROP CONSTRAINT IF EXISTS tags_name_key;

-- --- Autores ---------------------------------------------------------------
DO $$
DECLARE
  pair RECORD;
  new_id integer;
BEGIN
  -- Dono = menor user_id entre quem usa o registro.
  UPDATE librishelf.authors a
  SET user_id = owners.user_id
  FROM (
    SELECT bal.author_id, min(b.user_id) AS user_id
    FROM librishelf.books_authors_link bal
    JOIN librishelf.books b ON b.id = bal.book_id
    GROUP BY bal.author_id
  ) owners
  WHERE a.id = owners.author_id AND a.user_id IS NULL;

  -- Os outros usuários ganham uma cópia e seus vínculos passam para ela.
  FOR pair IN
    SELECT DISTINCT bal.author_id, b.user_id, a.name
    FROM librishelf.books_authors_link bal
    JOIN librishelf.books b ON b.id = bal.book_id
    JOIN librishelf.authors a ON a.id = bal.author_id
    WHERE a.user_id <> b.user_id
  LOOP
    SELECT id INTO new_id FROM librishelf.authors
    WHERE user_id = pair.user_id AND name = pair.name
    ORDER BY id LIMIT 1;

    IF new_id IS NULL THEN
      INSERT INTO librishelf.authors (name, user_id) VALUES (pair.name, pair.user_id) RETURNING id INTO new_id;
    END IF;

    INSERT INTO librishelf.books_authors_link (book_id, author_id, position)
    SELECT bal.book_id, new_id, bal.position
    FROM librishelf.books_authors_link bal
    JOIN librishelf.books b ON b.id = bal.book_id
    WHERE bal.author_id = pair.author_id AND b.user_id = pair.user_id
    ON CONFLICT (book_id, author_id) DO NOTHING;

    DELETE FROM librishelf.books_authors_link bal
    USING librishelf.books b
    WHERE b.id = bal.book_id AND bal.author_id = pair.author_id AND b.user_id = pair.user_id;

    new_id := NULL;
  END LOOP;

  DELETE FROM librishelf.authors WHERE user_id IS NULL;  -- sem nenhum livro

  -- Mescla nomes que só diferem em maiúsculas/espaços (mantém o menor id).
  FOR pair IN
    SELECT a.id AS dup_id, keep.id AS keep_id
    FROM librishelf.authors a
    JOIN LATERAL (
      SELECT min(k.id) AS id FROM librishelf.authors k
      WHERE k.user_id = a.user_id AND lower(btrim(k.name)) = lower(btrim(a.name))
    ) keep ON keep.id <> a.id
  LOOP
    INSERT INTO librishelf.books_authors_link (book_id, author_id, position)
    SELECT book_id, pair.keep_id, position FROM librishelf.books_authors_link WHERE author_id = pair.dup_id
    ON CONFLICT (book_id, author_id) DO NOTHING;
    DELETE FROM librishelf.authors WHERE id = pair.dup_id;
  END LOOP;
END
$$;

-- --- Tags ------------------------------------------------------------------
DO $$
DECLARE
  pair RECORD;
  new_id integer;
BEGIN
  UPDATE librishelf.tags t
  SET user_id = owners.user_id
  FROM (
    SELECT btl.tag_id, min(b.user_id) AS user_id
    FROM librishelf.books_tags_link btl
    JOIN librishelf.books b ON b.id = btl.book_id
    GROUP BY btl.tag_id
  ) owners
  WHERE t.id = owners.tag_id AND t.user_id IS NULL;

  FOR pair IN
    SELECT DISTINCT btl.tag_id, b.user_id, t.name
    FROM librishelf.books_tags_link btl
    JOIN librishelf.books b ON b.id = btl.book_id
    JOIN librishelf.tags t ON t.id = btl.tag_id
    WHERE t.user_id <> b.user_id
  LOOP
    SELECT id INTO new_id FROM librishelf.tags
    WHERE user_id = pair.user_id AND name = pair.name
    ORDER BY id LIMIT 1;

    IF new_id IS NULL THEN
      INSERT INTO librishelf.tags (name, user_id) VALUES (pair.name, pair.user_id) RETURNING id INTO new_id;
    END IF;

    INSERT INTO librishelf.books_tags_link (book_id, tag_id)
    SELECT btl.book_id, new_id
    FROM librishelf.books_tags_link btl
    JOIN librishelf.books b ON b.id = btl.book_id
    WHERE btl.tag_id = pair.tag_id AND b.user_id = pair.user_id
    ON CONFLICT (book_id, tag_id) DO NOTHING;

    DELETE FROM librishelf.books_tags_link btl
    USING librishelf.books b
    WHERE b.id = btl.book_id AND btl.tag_id = pair.tag_id AND b.user_id = pair.user_id;

    new_id := NULL;
  END LOOP;

  DELETE FROM librishelf.tags WHERE user_id IS NULL;

  FOR pair IN
    SELECT t.id AS dup_id, keep.id AS keep_id
    FROM librishelf.tags t
    JOIN LATERAL (
      SELECT min(k.id) AS id FROM librishelf.tags k
      WHERE k.user_id = t.user_id AND lower(btrim(k.name)) = lower(btrim(t.name))
    ) keep ON keep.id <> t.id
  LOOP
    INSERT INTO librishelf.books_tags_link (book_id, tag_id)
    SELECT book_id, pair.keep_id FROM librishelf.books_tags_link WHERE tag_id = pair.dup_id
    ON CONFLICT (book_id, tag_id) DO NOTHING;
    DELETE FROM librishelf.tags WHERE id = pair.dup_id;
  END LOOP;
END
$$;

-- --- Editoras --------------------------------------------------------------
DO $$
DECLARE
  pair RECORD;
  new_id integer;
BEGIN
  UPDATE librishelf.publishers p
  SET user_id = owners.user_id
  FROM (
    SELECT publisher_id, min(user_id) AS user_id
    FROM librishelf.books
    WHERE publisher_id IS NOT NULL
    GROUP BY publisher_id
  ) owners
  WHERE p.id = owners.publisher_id AND p.user_id IS NULL;

  FOR pair IN
    SELECT DISTINCT b.publisher_id, b.user_id, p.name
    FROM librishelf.books b
    JOIN librishelf.publishers p ON p.id = b.publisher_id
    WHERE p.user_id <> b.user_id
  LOOP
    SELECT id INTO new_id FROM librishelf.publishers
    WHERE user_id = pair.user_id AND name = pair.name
    ORDER BY id LIMIT 1;

    IF new_id IS NULL THEN
      INSERT INTO librishelf.publishers (name, user_id) VALUES (pair.name, pair.user_id) RETURNING id INTO new_id;
    END IF;

    UPDATE librishelf.books SET publisher_id = new_id
    WHERE publisher_id = pair.publisher_id AND user_id = pair.user_id;

    new_id := NULL;
  END LOOP;

  DELETE FROM librishelf.publishers WHERE user_id IS NULL;

  FOR pair IN
    SELECT p.id AS dup_id, keep.id AS keep_id
    FROM librishelf.publishers p
    JOIN LATERAL (
      SELECT min(k.id) AS id FROM librishelf.publishers k
      WHERE k.user_id = p.user_id AND lower(btrim(k.name)) = lower(btrim(p.name))
    ) keep ON keep.id <> p.id
  LOOP
    UPDATE librishelf.books SET publisher_id = pair.keep_id WHERE publisher_id = pair.dup_id;
    DELETE FROM librishelf.publishers WHERE id = pair.dup_id;
  END LOOP;
END
$$;

-- --- Restrições ------------------------------------------------------------
ALTER TABLE librishelf.authors    ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE librishelf.publishers ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE librishelf.tags       ALTER COLUMN user_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_authors_user_name    ON librishelf.authors    (user_id, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_publishers_user_name ON librishelf.publishers (user_id, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_tags_user_name       ON librishelf.tags       (user_id, lower(name));

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_authors_user') THEN
    ALTER TABLE librishelf.authors ADD CONSTRAINT fk_authors_user
      FOREIGN KEY (user_id) REFERENCES librishelf.users(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_publishers_user') THEN
    ALTER TABLE librishelf.publishers ADD CONSTRAINT fk_publishers_user
      FOREIGN KEY (user_id) REFERENCES librishelf.users(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_tags_user') THEN
    ALTER TABLE librishelf.tags ADD CONSTRAINT fk_tags_user
      FOREIGN KEY (user_id) REFERENCES librishelf.users(id) ON DELETE CASCADE;
  END IF;

  -- FK composta: o livro só pode apontar para editora do mesmo usuário.
  -- Ao apagar a editora, só publisher_id vira NULL (user_id fica).
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'publishers_id_user_key') THEN
    ALTER TABLE librishelf.publishers ADD CONSTRAINT publishers_id_user_key UNIQUE (id, user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_books_publisher_owner') THEN
    ALTER TABLE librishelf.books DROP CONSTRAINT IF EXISTS fk_publisher;
    ALTER TABLE librishelf.books ADD CONSTRAINT fk_books_publisher_owner
      FOREIGN KEY (publisher_id, user_id) REFERENCES librishelf.publishers(id, user_id)
      ON DELETE SET NULL (publisher_id);
  END IF;
END
$$;

-- Vínculos de autor/tag: mesmo dono do livro (os vínculos não têm user_id,
-- então a garantia é por trigger).
CREATE OR REPLACE FUNCTION librishelf.check_same_owner()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  book_owner integer;
  name_owner integer;
BEGIN
  SELECT user_id INTO book_owner FROM librishelf.books WHERE id = NEW.book_id;

  IF TG_TABLE_NAME = 'books_authors_link' THEN
    SELECT user_id INTO name_owner FROM librishelf.authors WHERE id = NEW.author_id;
  ELSE
    SELECT user_id INTO name_owner FROM librishelf.tags WHERE id = NEW.tag_id;
  END IF;

  IF book_owner IS DISTINCT FROM name_owner THEN
    RAISE EXCEPTION 'Vínculo entre usuários diferentes em %', TG_TABLE_NAME USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_books_authors_same_owner ON librishelf.books_authors_link;
CREATE TRIGGER trg_books_authors_same_owner
  BEFORE INSERT OR UPDATE ON librishelf.books_authors_link
  FOR EACH ROW EXECUTE FUNCTION librishelf.check_same_owner();

DROP TRIGGER IF EXISTS trg_books_tags_same_owner ON librishelf.books_tags_link;
CREATE TRIGGER trg_books_tags_same_owner
  BEFORE INSERT OR UPDATE ON librishelf.books_tags_link
  FOR EACH ROW EXECUTE FUNCTION librishelf.check_same_owner();

-- ===========================================================================
-- Funções de livro (versões por usuário)
-- ===========================================================================

DROP FUNCTION IF EXISTS librishelf.add_book(text, text, text[], text, text[], text, text, integer);
DROP FUNCTION IF EXISTS librishelf.update_book(integer, text, text, text[], text, text[], text, text);
DROP FUNCTION IF EXISTS librishelf.set_book_relations(integer, text[], text[]);
DROP FUNCTION IF EXISTS librishelf.upsert_name_id(regclass, text);

-- Remove espaços, vazios e repetidos (sem diferenciar maiúsculas), mantendo a 1ª grafia.
CREATE OR REPLACE FUNCTION librishelf.clean_name_list(p_names text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(array_agg(name ORDER BY first_pos), ARRAY[]::text[])
  FROM (
    SELECT DISTINCT ON (lower(regexp_replace(btrim(n), '\s+', ' ', 'g')))
      regexp_replace(btrim(n), '\s+', ' ', 'g') AS name,
      ord AS first_pos
    FROM unnest(COALESCE(p_names, ARRAY[]::text[])) WITH ORDINALITY AS t(n, ord)
    WHERE btrim(n) <> ''
    ORDER BY lower(regexp_replace(btrim(n), '\s+', ' ', 'g')), ord
  ) cleaned
$$;

-- Encontra (sem diferenciar maiúsculas) ou cria o nome do usuário, sem corrida.
CREATE OR REPLACE FUNCTION librishelf.upsert_name_id(p_table regclass, p_user_id integer, p_name text)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_id integer;
BEGIN
  EXECUTE format(
    'INSERT INTO %s (name, user_id) VALUES ($1, $2) ON CONFLICT (user_id, (lower(name))) DO NOTHING',
    p_table
  ) USING p_name, p_user_id;

  EXECUTE format('SELECT id FROM %s WHERE user_id = $1 AND lower(name) = lower($2)', p_table)
    INTO v_id USING p_user_id, p_name;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION librishelf.set_book_relations(p_book_id integer, p_authors text[], p_tags text[])
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_user_id integer;
  v_name text;
  v_pos integer := 0;
BEGIN
  SELECT user_id INTO v_user_id FROM librishelf.books WHERE id = p_book_id;

  DELETE FROM librishelf.books_authors_link WHERE book_id = p_book_id;
  FOREACH v_name IN ARRAY librishelf.clean_name_list(p_authors)
  LOOP
    INSERT INTO librishelf.books_authors_link (book_id, author_id, position)
    VALUES (p_book_id, librishelf.upsert_name_id('librishelf.authors', v_user_id, v_name), v_pos);
    v_pos := v_pos + 1;
  END LOOP;

  DELETE FROM librishelf.books_tags_link WHERE book_id = p_book_id;
  FOREACH v_name IN ARRAY librishelf.clean_name_list(p_tags)
  LOOP
    INSERT INTO librishelf.books_tags_link (book_id, tag_id)
    VALUES (p_book_id, librishelf.upsert_name_id('librishelf.tags', v_user_id, v_name));
  END LOOP;
END;
$$;

-- Remove autores/editoras/tags do usuário que não têm mais nenhum livro.
CREATE OR REPLACE FUNCTION librishelf.prune_user_names(p_user_id integer)
RETURNS void
LANGUAGE sql
AS $$
  DELETE FROM librishelf.authors a
  WHERE a.user_id = p_user_id
    AND NOT EXISTS (SELECT 1 FROM librishelf.books_authors_link bal WHERE bal.author_id = a.id);

  DELETE FROM librishelf.tags t
  WHERE t.user_id = p_user_id
    AND NOT EXISTS (SELECT 1 FROM librishelf.books_tags_link btl WHERE btl.tag_id = t.id);

  DELETE FROM librishelf.publishers p
  WHERE p.user_id = p_user_id
    AND NOT EXISTS (SELECT 1 FROM librishelf.books b WHERE b.publisher_id = p.id);
$$;

CREATE OR REPLACE FUNCTION librishelf.add_book(
  p_title text, p_pubdate text, p_authors text[], p_publisher_name text,
  p_tags text[], p_read_date text, p_isbn text, p_user_id integer,
  p_rating smallint DEFAULT NULL, p_ol_work_key text DEFAULT NULL, p_ol_edition_key text DEFAULT NULL
) RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_book_id integer;
  v_publisher_id integer := NULL;
BEGIN
  IF cardinality(librishelf.clean_name_list(p_authors)) = 0 THEN
    RAISE EXCEPTION 'Pelo menos um autor é obrigatório' USING ERRCODE = '22023';
  END IF;

  IF p_publisher_name IS NOT NULL AND btrim(p_publisher_name) <> '' THEN
    v_publisher_id := librishelf.upsert_name_id('librishelf.publishers', p_user_id, btrim(p_publisher_name));
  END IF;

  INSERT INTO librishelf.books (
    title, publication_date, read_date, isbn, user_id, publisher_id, rating, ol_work_key, ol_edition_key
  ) VALUES (
    p_title, p_pubdate::date, p_read_date::date, p_isbn, p_user_id, v_publisher_id, p_rating, p_ol_work_key, p_ol_edition_key
  )
  RETURNING id INTO v_book_id;

  PERFORM librishelf.set_book_relations(v_book_id, p_authors, p_tags);

  RETURN v_book_id;
END;
$$;

CREATE OR REPLACE FUNCTION librishelf.update_book(
  p_book_id integer, p_title text, p_pubdate text, p_authors text[],
  p_publisher_name text, p_tags text[], p_read_date text, p_isbn text,
  p_rating smallint DEFAULT NULL, p_ol_work_key text DEFAULT NULL, p_ol_edition_key text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_user_id integer;
  v_publisher_id integer := NULL;
BEGIN
  IF cardinality(librishelf.clean_name_list(p_authors)) = 0 THEN
    RAISE EXCEPTION 'Pelo menos um autor é obrigatório' USING ERRCODE = '22023';
  END IF;

  SELECT user_id INTO v_user_id FROM librishelf.books WHERE id = p_book_id;

  IF p_publisher_name IS NOT NULL AND btrim(p_publisher_name) <> '' THEN
    v_publisher_id := librishelf.upsert_name_id('librishelf.publishers', v_user_id, btrim(p_publisher_name));
  END IF;

  UPDATE librishelf.books
  SET title = p_title,
      publication_date = p_pubdate::date,
      read_date = p_read_date::date,
      isbn = p_isbn,
      publisher_id = v_publisher_id,
      rating = p_rating,
      -- Chaves do Open Library: novas quando vêm preenchidas; mantidas se o
      -- ISBN não mudou; apagadas se o ISBN mudou (apontariam para outro livro).
      -- (Nas expressões do SET, isbn13 ainda é o valor antigo.)
      ol_work_key = CASE
        WHEN p_ol_work_key IS NOT NULL THEN p_ol_work_key
        WHEN librishelf.normalize_isbn13(p_isbn) IS DISTINCT FROM isbn13 THEN NULL
        ELSE ol_work_key
      END,
      ol_edition_key = CASE
        WHEN p_ol_edition_key IS NOT NULL THEN p_ol_edition_key
        WHEN librishelf.normalize_isbn13(p_isbn) IS DISTINCT FROM isbn13 THEN NULL
        ELSE ol_edition_key
      END,
      last_modified = now()
  WHERE id = p_book_id;

  PERFORM librishelf.set_book_relations(p_book_id, p_authors, p_tags);
  PERFORM librishelf.prune_user_names(v_user_id);
END;
$$;

INSERT INTO librishelf.schema_migrations (version)
VALUES ('003_per_user_names_and_community')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 004 — e-mail confirmado e links de uso único
-- ===========================================================================
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

CREATE TABLE IF NOT EXISTS librishelf.user_tokens (
  id          bigserial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  purpose     text NOT NULL CHECK (purpose IN ('reset_password', 'verify_email')),
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_tokens_user_purpose
  ON librishelf.user_tokens (user_id, purpose);

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON librishelf.users (lower(email));

INSERT INTO librishelf.schema_migrations (version)
VALUES ('004_email_tokens')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 005 — status de leitura ("Quero ler" / "Lendo") e meta anual
-- ===========================================================================
-- "Lido" continua sendo read_date preenchida. reading_status guarda os outros
-- dois estados: 'want' (quero ler) e 'reading' (lendo — inclusive releitura de
-- um livro que já tem data de leitura). NULL = só está na estante.
ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS reading_status text;
ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS started_at timestamp without time zone;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'books_reading_status_check'
      AND conrelid = 'librishelf.books'::regclass
  ) THEN
    ALTER TABLE librishelf.books
      ADD CONSTRAINT books_reading_status_check CHECK (reading_status IN ('want', 'reading'));
  END IF;
END $$;

-- "Lendo agora" e "Quero ler" são consultados direto (Início, filtros, painel).
CREATE INDEX IF NOT EXISTS idx_books_user_reading_status
  ON librishelf.books (user_id, reading_status)
  WHERE reading_status IS NOT NULL;

-- Meta de livros lidos por ano.
CREATE TABLE IF NOT EXISTS librishelf.reading_goals (
  user_id    integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  year       integer NOT NULL CHECK (year BETWEEN 1900 AND 2200),
  target     integer NOT NULL CHECK (target BETWEEN 1 AND 1000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, year)
);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('005_reading_status_and_goals')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 006 — série/volume e anotação pessoal
-- ===========================================================================
-- Nome da série ("Duna"). O número do volume usa a coluna series_index, que
-- já existia (real: aceita 1.5 para contos entre volumes).
ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS series text;

-- Anotação pessoal: só o dono vê (nunca sai na biblioteca pública).
ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS notes text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'books_series_length_check' AND conrelid = 'librishelf.books'::regclass) THEN
    ALTER TABLE librishelf.books ADD CONSTRAINT books_series_length_check CHECK (char_length(series) <= 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'books_notes_length_check' AND conrelid = 'librishelf.books'::regclass) THEN
    ALTER TABLE librishelf.books ADD CONSTRAINT books_notes_length_check CHECK (char_length(notes) <= 5000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'books_series_index_check' AND conrelid = 'librishelf.books'::regclass) THEN
    ALTER TABLE librishelf.books ADD CONSTRAINT books_series_index_check CHECK (series_index IS NULL OR (series_index >= 0 AND series_index <= 9999)) NOT VALID; -- dados antigos não são revalidados
  END IF;
END $$;

-- Filtro e lista de séries do usuário.
CREATE INDEX IF NOT EXISTS idx_books_user_series
  ON librishelf.books (user_id, lower(series))
  WHERE series IS NOT NULL;

INSERT INTO librishelf.schema_migrations (version)
VALUES ('006_series_and_notes')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 007 — bloquear leitores
-- ===========================================================================
--
-- Quem bloqueia some para o bloqueado (e vice-versa) na comunidade: "quem tem
-- este livro", busca de leitores, recomendações e pedidos para seguir. Ao
-- bloquear, os vínculos de seguir entre os dois são apagados.
CREATE TABLE IF NOT EXISTS librishelf.blocks (
  blocker_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  blocked_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT blocks_not_self CHECK (blocker_id <> blocked_id)
);

-- A checagem é nos dois sentidos: o índice cobre a busca por quem foi bloqueado.
CREATE INDEX IF NOT EXISTS idx_blocks_blocked ON librishelf.blocks (blocked_id, blocker_id);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('007_blocks')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 008 — aparecer em buscadores
-- ===========================================================================
--
-- Bibliotecas públicas ficam fora dos buscadores (noindex) a menos que o dono
-- ligue esta opção na Conta. Só vale enquanto a biblioteca for pública.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS allow_indexing boolean NOT NULL DEFAULT false;

INSERT INTO librishelf.schema_migrations (version)
VALUES ('008_search_indexing')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 009 — releituras e progresso de leitura
-- ===========================================================================
--
-- Cada leitura vira uma linha em librishelf.readings (início, fim, nota
-- opcional daquela leitura e progresso). Ler de novo não apaga a anterior.
--
-- books.read_date, books.started_at e books.reading_status = 'reading' passam
-- a ser um resumo das leituras, mantido por librishelf.sync_book_reading()
-- (trigger em readings). Assim o payload do livro e as consultas antigas
-- continuam valendo:
--   read_date      = fim da leitura concluída mais recente
--   started_at     = início da leitura em andamento
--   reading_status = 'reading' se há leitura em andamento; 'want' só fica
--                    enquanto o livro não tem nenhuma leitura
--
-- books.page_count: total de páginas (Open Library ou digitado), usado no
-- progresso e na retrospectiva.

ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS page_count integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'books_page_count_check' AND conrelid = 'librishelf.books'::regclass
  ) THEN
    ALTER TABLE librishelf.books
      ADD CONSTRAINT books_page_count_check CHECK (page_count BETWEEN 1 AND 20000);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS librishelf.readings (
  id                  serial PRIMARY KEY,
  book_id             integer NOT NULL REFERENCES librishelf.books(id) ON DELETE CASCADE,
  started_on          date,
  finished_on         date,
  rating              smallint CHECK (rating BETWEEN 1 AND 5),
  current_page        integer CHECK (current_page BETWEEN 0 AND 20000),
  progress_percent    smallint CHECK (progress_percent BETWEEN 0 AND 100),
  progress_updated_at timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT readings_dates_order CHECK (started_on IS NULL OR finished_on IS NULL OR started_on <= finished_on)
);

-- No máximo uma leitura em andamento por livro.
CREATE UNIQUE INDEX IF NOT EXISTS idx_readings_one_open
  ON librishelf.readings (book_id) WHERE finished_on IS NULL;

CREATE INDEX IF NOT EXISTS idx_readings_book_finished
  ON librishelf.readings (book_id, finished_on DESC);

-- Painel, meta e filtros por ano/mês contam leituras concluídas.
CREATE INDEX IF NOT EXISTS idx_readings_finished
  ON librishelf.readings (finished_on) WHERE finished_on IS NOT NULL;

-- Recalcula o resumo das leituras em books.
CREATE OR REPLACE FUNCTION librishelf.sync_book_reading(p_book_id integer)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_last_finished date;
  v_open_started  date;
  v_has_open      boolean;
  v_has_any       boolean;
BEGIN
  SELECT max(finished_on),
         bool_or(finished_on IS NULL),
         count(*) > 0
    INTO v_last_finished, v_has_open, v_has_any
    FROM librishelf.readings
   WHERE book_id = p_book_id;

  SELECT started_on INTO v_open_started
    FROM librishelf.readings
   WHERE book_id = p_book_id AND finished_on IS NULL;

  UPDATE librishelf.books
     SET read_date = v_last_finished::timestamp,
         started_at = CASE WHEN coalesce(v_has_open, false) THEN v_open_started::timestamp ELSE NULL END,
         reading_status = CASE
           WHEN coalesce(v_has_open, false) THEN 'reading'
           WHEN v_has_any THEN NULL
           WHEN reading_status = 'want' THEN 'want'
           ELSE NULL
         END
   WHERE id = p_book_id
     AND (read_date::date IS DISTINCT FROM v_last_finished
          OR started_at::date IS DISTINCT FROM (CASE WHEN coalesce(v_has_open, false) THEN v_open_started END)
          OR reading_status IS DISTINCT FROM (CASE
               WHEN coalesce(v_has_open, false) THEN 'reading'
               WHEN v_has_any THEN NULL
               WHEN reading_status = 'want' THEN 'want'
               ELSE NULL
             END));
END;
$$;

CREATE OR REPLACE FUNCTION librishelf.readings_sync_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM librishelf.sync_book_reading(OLD.book_id);
    RETURN OLD;
  END IF;
  PERFORM librishelf.sync_book_reading(NEW.book_id);
  IF TG_OP = 'UPDATE' AND OLD.book_id <> NEW.book_id THEN
    PERFORM librishelf.sync_book_reading(OLD.book_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS readings_sync ON librishelf.readings;
CREATE TRIGGER readings_sync
  AFTER INSERT OR UPDATE OR DELETE ON librishelf.readings
  FOR EACH ROW EXECUTE FUNCTION librishelf.readings_sync_trigger();

-- Leituras que já existem (só livros ainda sem nenhuma linha em readings).
-- Um INSERT só: o SELECT lê o estado de antes (o trigger de resumo roda no
-- fim do comando, então uma linha não interfere na outra).
--   Lido:            leitura concluída em read_date (início = started_at, se
--                    não for releitura em andamento e não vier depois do fim)
--   Lendo:           leitura em andamento desde started_at
--   Lendo + já lido: releitura → as duas
WITH src AS (
  SELECT b.id, b.read_date, b.started_at, b.reading_status, coalesce(b.created_at, now()) AS created_at
    FROM librishelf.books b
   WHERE (b.read_date IS NOT NULL OR b.reading_status = 'reading')
     AND NOT EXISTS (SELECT 1 FROM librishelf.readings r WHERE r.book_id = b.id)
)
INSERT INTO librishelf.readings (book_id, started_on, finished_on, created_at, updated_at)
SELECT id,
       CASE WHEN reading_status IS DISTINCT FROM 'reading'
                 AND started_at IS NOT NULL
                 AND started_at::date <= read_date::date
            THEN started_at::date END,
       read_date::date,
       created_at,
       now()
  FROM src
 WHERE read_date IS NOT NULL
UNION ALL
SELECT id, started_at::date, NULL, created_at, now()
  FROM src
 WHERE reading_status = 'reading';

INSERT INTO librishelf.schema_migrations (version)
VALUES ('009_readings_and_progress')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 010 — aviso por e-mail de seguidores
-- ===========================================================================
--
-- Opt-in na Conta: e-mail quando alguém pede para seguir e quando aceitam
-- o seu pedido. No máximo um e-mail a cada N horas por pessoa (padrão 6);
-- o que acontece no intervalo vai junto no próximo (fila abaixo).
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS follow_emails boolean NOT NULL DEFAULT false;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS follow_email_sent_at timestamptz;
-- Idioma dos avisos (o do app quando a pessoa ligou a opção)
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS email_locale text NOT NULL DEFAULT 'pt';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_email_locale_check' AND conrelid = 'librishelf.users'::regclass
  ) THEN
    ALTER TABLE librishelf.users
      ADD CONSTRAINT users_email_locale_check CHECK (email_locale IN ('pt', 'en'));
  END IF;
END $$;

-- Avisos esperando o próximo e-mail. Saem da fila quando o e-mail vai, ou
-- quando deixam de valer (pedido cancelado/recusado, bloqueio, opção desligada).
CREATE TABLE IF NOT EXISTS librishelf.follow_email_queue (
  user_id    integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('request', 'accepted')),
  actor_id   integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, actor_id)
);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('010_follow_emails')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 011 — resenhas públicas
-- ===========================================================================
--
-- Uma resenha por livro da estante (as anotações continuam privadas, em
-- books.notes). Quem vê: "public" (quem vê a biblioteca pública; na
-- comunidade do livro, só se o autor participa da comunidade) ou
-- "followers" (só seguidores aprovados). Bloqueio esconde nos dois sentidos.
-- Moderação: denúncias vão por e-mail para quem administra; com 3 denúncias
-- de pessoas diferentes a resenha some até alguém revisar (hidden_at).
CREATE TABLE IF NOT EXISTS librishelf.reviews (
  id          serial PRIMARY KEY,
  book_id     integer NOT NULL UNIQUE REFERENCES librishelf.books(id) ON DELETE CASCADE,
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  body        text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  has_spoiler boolean NOT NULL DEFAULT false,
  visibility  text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'followers')),
  hidden_at   timestamptz,
  hidden_reason text,
  reviewed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_user ON librishelf.reviews (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS librishelf.review_likes (
  review_id  integer NOT NULL REFERENCES librishelf.reviews(id) ON DELETE CASCADE,
  user_id    integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, user_id)
);

CREATE TABLE IF NOT EXISTS librishelf.review_reports (
  id          serial PRIMARY KEY,
  review_id   integer NOT NULL REFERENCES librishelf.reviews(id) ON DELETE CASCADE,
  reporter_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  reason      text NOT NULL CHECK (reason IN ('spoiler', 'offensive', 'spam', 'other')),
  note        text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (review_id, reporter_id)
);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('011_reviews')
ON CONFLICT (version) DO NOTHING;

-- 012 — listas de livros
CREATE TABLE IF NOT EXISTS librishelf.lists (
  id          serial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  title       text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  description text CHECK (description IS NULL OR char_length(description) <= 1000),
  is_public   boolean NOT NULL DEFAULT false,
  ranked      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lists_user ON librishelf.lists (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS librishelf.list_items (
  list_id  integer NOT NULL REFERENCES librishelf.lists(id) ON DELETE CASCADE,
  book_id  integer NOT NULL REFERENCES librishelf.books(id) ON DELETE CASCADE,
  position integer NOT NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_list_items_order ON librishelf.list_items (list_id, position);
-- "Em quais listas está este livro?" e o CASCADE ao apagar o livro
CREATE INDEX IF NOT EXISTS idx_list_items_book ON librishelf.list_items (book_id);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('012_lists')
ON CONFLICT (version) DO NOTHING;

-- 013 — área administrativa
-- Suspensão usa o is_active que já existe (as consultas públicas e a sessão
-- já recusam is_active = false); aqui só entram quando e por quê.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS suspended_at timestamptz;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS suspended_reason text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS last_login_at timestamptz;

-- Registro do que foi feito pela administração. Nada da pessoa é copiado para
-- cá (excluir a conta apaga tudo, como diz a política): o alvo vira NULL e
-- details guarda só o motivo escrito pela administração.
CREATE TABLE IF NOT EXISTS librishelf.admin_actions (
  id               serial PRIMARY KEY,
  admin_id         integer REFERENCES librishelf.users(id) ON DELETE SET NULL,
  action           text NOT NULL CHECK (action IN ('admin.unlock', 'review.hide', 'review.show', 'user.suspend', 'user.reactivate')),
  target_user_id   integer REFERENCES librishelf.users(id) ON DELETE SET NULL,
  target_review_id integer,
  details          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_actions_created ON librishelf.admin_actions (created_at DESC, id DESC);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('013_admin')
ON CONFLICT (version) DO NOTHING;

-- 014 — área administrativa: último acesso, contadores de uso e novas ações
-- Último acesso (não só login: a sessão dura 7 dias). Gravado no máximo 1x/hora.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

-- Contadores agregados por dia (sem usuário, sem IP): buscas no Open Library,
-- leitura por câmera, importações, limites atingidos...
CREATE TABLE IF NOT EXISTS librishelf.usage_counters (
  day   date NOT NULL,
  event text NOT NULL CHECK (char_length(event) <= 60),
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event)
);

ALTER TABLE librishelf.admin_actions DROP CONSTRAINT IF EXISTS admin_actions_action_check;
ALTER TABLE librishelf.admin_actions ADD CONSTRAINT admin_actions_action_check
  CHECK (action IN ('admin.unlock', 'review.hide', 'review.show', 'user.suspend', 'user.reactivate', 'user.resend_verification', 'email.test'));

INSERT INTO librishelf.schema_migrations (version)
VALUES ('014_admin_metrics')
ON CONFLICT (version) DO NOTHING;

-- 015 — usuário e e-mail únicos sem diferenciar maiúsculas; sair encerra a sessão
--
-- "Demo" e "demo" (ou DEMO@exemplo.test e demo@exemplo.test) eram contas
-- diferentes. Antes de criar os índices, confere se há duplicatas: se houver,
-- a migration para com a lista e nada é alterado (cada caso se decide à mão).
DO $$
DECLARE
  dup_names  text;
  dup_emails text;
BEGIN
  SELECT string_agg(k, ', ') INTO dup_names
  FROM (SELECT lower(name) AS k FROM librishelf.users GROUP BY 1 HAVING count(*) > 1) d;

  SELECT string_agg(k, ', ') INTO dup_emails
  FROM (SELECT lower(email) AS k FROM librishelf.users GROUP BY 1 HAVING count(*) > 1) d;

  IF dup_names IS NOT NULL OR dup_emails IS NOT NULL THEN
    RAISE EXCEPTION 'Contas duplicadas sem diferenciar maiúsculas. Nomes: %. E-mails: %. Resolva antes de migrar.',
      COALESCE(dup_names, '-'), COALESCE(dup_emails, '-');
  END IF;
END $$;

-- E-mail guardado sempre em minúsculas (o cadastro e a troca já gravam assim)
UPDATE librishelf.users SET email = lower(email) WHERE email <> lower(email);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_name_lower ON librishelf.users (lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON librishelf.users (lower(email));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_email_lowercase_check' AND conrelid = 'librishelf.users'::regclass
  ) THEN
    ALTER TABLE librishelf.users
      ADD CONSTRAINT users_email_lowercase_check CHECK (email = lower(email));
  END IF;
END $$;

-- Os índices acima cobrem estes (único exato e busca por lower(email))
ALTER TABLE librishelf.users DROP CONSTRAINT IF EXISTS users_name_key;
ALTER TABLE librishelf.users DROP CONSTRAINT IF EXISTS users_email_key;
DROP INDEX IF EXISTS librishelf.idx_users_email_lower;

-- Sessões encerradas em "Sair": o id do token (jti) fica aqui até o token
-- vencer (7 dias); depois disso o próprio JWT já é recusado e a linha sai.
CREATE TABLE IF NOT EXISTS librishelf.revoked_sessions (
  jti        text PRIMARY KEY CHECK (char_length(jti) <= 64),
  user_id    integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_sessions_user ON librishelf.revoked_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_revoked_sessions_expires ON librishelf.revoked_sessions (expires_at);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('015_users_case_and_sessions')
ON CONFLICT (version) DO NOTHING;

-- 016 — versão da capa no livro; índices das chaves usadas pelo ON DELETE CASCADE
--
-- books.cover_version: null = livro sem capa (o app desenha uma e não pede a
-- imagem ao servidor); um número = tem capa, e o número entra como ?v= na URL
-- para furar o cache quando a capa é trocada. Cada capa gravada recebe o
-- próximo número da sequência, que nunca se repete.
--
-- Esta migration só cria a coluna (vazia). O migrate.js, logo depois dela e na
-- mesma transação, preenche a coluna a partir dos arquivos {id}.avif/{id}.jpg
-- da pasta de capas (UPLOAD_DIR). Para refazer essa conferência depois (pasta
-- restaurada de backup, por exemplo): npm run covers:sync (ou covers:sync:docker).
CREATE SEQUENCE IF NOT EXISTS librishelf.cover_version_seq AS integer;

ALTER TABLE librishelf.books ADD COLUMN IF NOT EXISTS cover_version integer;

-- Sem índice, apagar uma conta ou uma editora percorre a tabela inteira
-- procurando as linhas a apagar (ou a anular) em cascata.
CREATE INDEX IF NOT EXISTS idx_review_likes_user ON librishelf.review_likes (user_id);
CREATE INDEX IF NOT EXISTS idx_review_reports_reporter ON librishelf.review_reports (reporter_id);
CREATE INDEX IF NOT EXISTS idx_follow_email_queue_actor ON librishelf.follow_email_queue (actor_id);
CREATE INDEX IF NOT EXISTS idx_books_publisher ON librishelf.books (publisher_id) WHERE publisher_id IS NOT NULL;

INSERT INTO librishelf.schema_migrations (version)
VALUES ('016_cover_version_and_fk_indexes')
ON CONFLICT (version) DO NOTHING;

-- 017 — foto de perfil
--
-- users.avatar_version: null = sem foto (o app mostra a inicial); um número =
-- tem foto, e o número entra na URL para furar o cache quando a foto muda.
-- Os arquivos ficam em UPLOAD_DIR/avatars/{id}-{sm|lg}.{avif|jpg}.
-- users.avatar_visibility: quem vê a foto — 'everyone' (todo mundo que vê o
-- nome), 'followers' (só quem segue, aprovado) ou 'nobody' (só a própria
-- pessoa). Os outros veem a inicial.
-- users.avatar_hidden_at: a foto saiu do ar por denúncias (ocultação
-- automática ou da moderação) até alguém revisar; o arquivo continua.
-- users.avatar_reviewed_at: a moderação revisou e manteve a foto; denúncias
-- anteriores a isso não contam mais.
CREATE SEQUENCE IF NOT EXISTS librishelf.avatar_version_seq AS integer;

ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS avatar_version integer;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS avatar_visibility text NOT NULL DEFAULT 'followers';
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS avatar_hidden_at timestamptz;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS avatar_hidden_reason text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS avatar_reviewed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_avatar_visibility_check') THEN
    ALTER TABLE librishelf.users
      ADD CONSTRAINT users_avatar_visibility_check CHECK (avatar_visibility IN ('everyone', 'followers', 'nobody'));
  END IF;
END $$;

-- Denúncias de foto: valem para a versão denunciada (trocar a foto começa do zero)
CREATE TABLE IF NOT EXISTS librishelf.avatar_reports (
  id             serial PRIMARY KEY,
  user_id        integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  avatar_version integer NOT NULL,
  reporter_id    integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  reason         text NOT NULL CHECK (reason IN ('offensive', 'impersonation', 'spam', 'other')),
  note           text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, avatar_version, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_avatar_reports_user ON librishelf.avatar_reports (user_id, avatar_version);
CREATE INDEX IF NOT EXISTS idx_avatar_reports_reporter ON librishelf.avatar_reports (reporter_id);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('017_user_avatars')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 018 — monetização: planos Pro, pagamentos, webhooks, selos, termos e fila de jobs
--
-- "Tem Pro" = existe pelo menos um entitlement com status 'active' e ends_at
-- nulo (vitalício = enquanto o serviço existir) ou no futuro. Quem deixa de ter
-- Pro mantém os dados Pro visíveis; só a escrita é recusada (PRO_REQUIRED).
--
-- Valores sempre em centavos. Na web só BRL; o modelo já aceita as lojas
-- (source/provider 'apple' e 'google') para quando os apps chegarem.

-- ---------------------------------------------------------------------------
-- Ofertas: preço e vagas. As vagas do fundador e da Vanguarda são contadas
-- aqui (slots_used), sempre com SELECT … FOR UPDATE na linha da oferta.
-- A janela de lançamento é starts_at/ends_at; as de fundador nascem fechadas
-- (active = false, sem datas) e são abertas quando a janela for decidida.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.offers (
  code         text PRIMARY KEY CHECK (code IN ('monthly', 'annual', 'founder_annual', 'founder_lifetime', 'vanguarda')),
  price_cents  integer NOT NULL CHECK (price_cents >= 0),
  currency     text NOT NULL DEFAULT 'BRL' CHECK (currency = 'BRL'),
  -- Quanto tempo cada compra vale: 'month', 'year' ou 'lifetime' (ends_at nulo)
  duration     text NOT NULL CHECK (duration IN ('month', 'year', 'lifetime')),
  -- true só no mensal (assinatura/preapproval no cartão)
  auto_renew   boolean NOT NULL DEFAULT false,
  slots_total  integer CHECK (slots_total IS NULL OR slots_total >= 0),
  slots_used   integer NOT NULL DEFAULT 0 CHECK (slots_used >= 0),
  starts_at    timestamptz,
  ends_at      timestamptz,
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT offers_slots_limit CHECK (slots_total IS NULL OR slots_used <= slots_total),
  CONSTRAINT offers_window CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

INSERT INTO librishelf.offers (code, price_cents, duration, auto_renew, slots_total, active) VALUES
  ('monthly',            690, 'month',    true,  NULL, true),
  ('annual',            4990, 'year',     false, NULL, true),
  ('founder_annual',    3990, 'year',     false, 100,  false),
  ('founder_lifetime', 14990, 'lifetime', false, 100,  false),
  ('vanguarda',            0, 'lifetime', false, 100,  true)
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Entitlements: cada período de Pro, venha de onde vier.
--   kind     o que deu o Pro
--   source   quem garante: mercadopago, grant (admin/Vanguarda), trial, lojas
--   status   active | canceled (revogado antes do fim) | expired | refunded
--   auto_renew + canceled_at: no mensal, cancelar a renovação NÃO tira o Pro;
--            o entitlement continua 'active' até ends_at, com auto_renew false.
--   external_id  preapproval do Mercado Pago, transação das lojas etc.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.entitlements (
  id           bigserial PRIMARY KEY,
  user_id      integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('monthly', 'annual', 'founder_annual', 'founder_lifetime', 'vanguarda', 'trial')),
  source       text NOT NULL CHECK (source IN ('mercadopago', 'grant', 'trial', 'apple', 'google')),
  starts_at    timestamptz NOT NULL DEFAULT now(),
  ends_at      timestamptz,
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'expired', 'refunded')),
  auto_renew   boolean NOT NULL DEFAULT false,
  canceled_at  timestamptz,
  external_id  text CHECK (external_id IS NULL OR char_length(external_id) <= 200),
  -- Quem concedeu/revogou pela administração (nulo para compras)
  granted_by   integer REFERENCES librishelf.users(id) ON DELETE SET NULL,
  note         text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entitlements_period CHECK (ends_at IS NULL OR ends_at > starts_at),
  -- Teste tem sempre fim; vitalícios nunca têm
  CONSTRAINT entitlements_trial_ends CHECK (kind <> 'trial' OR ends_at IS NOT NULL),
  CONSTRAINT entitlements_lifetime_open CHECK (kind NOT IN ('founder_lifetime', 'vanguarda') OR ends_at IS NULL)
);

-- "Tem Pro?" e o painel de Conta: só as linhas ativas de cada pessoa
CREATE INDEX IF NOT EXISTS idx_entitlements_user_active
  ON librishelf.entitlements (user_id, ends_at) WHERE status = 'active';
-- Job de expiração: o que já passou do fim e ainda está ativo
CREATE INDEX IF NOT EXISTS idx_entitlements_expiring
  ON librishelf.entitlements (ends_at) WHERE status = 'active' AND ends_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_entitlements_granted_by
  ON librishelf.entitlements (granted_by) WHERE granted_by IS NOT NULL;
-- Um teste e uma Vanguarda por conta, em qualquer status
CREATE UNIQUE INDEX IF NOT EXISTS uq_entitlements_trial_per_user
  ON librishelf.entitlements (user_id) WHERE kind = 'trial';
CREATE UNIQUE INDEX IF NOT EXISTS uq_entitlements_vanguarda_per_user
  ON librishelf.entitlements (user_id) WHERE kind = 'vanguarda';
-- Mesmo recurso externo não vira dois entitlements
CREATE UNIQUE INDEX IF NOT EXISTS uq_entitlements_external
  ON librishelf.entitlements (source, external_id) WHERE external_id IS NOT NULL;

-- Um teste por conta, mesmo que o entitlement do teste seja apagado à mão
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS pro_trial_used_at timestamptz;

-- ---------------------------------------------------------------------------
-- Reservas de vaga: a vaga de fundador é presa (slots_used + 1, com FOR UPDATE)
-- ao abrir o checkout, para nunca vender a 101. Se o pagamento não sai até
-- expires_at, o job devolve a vaga (released). Aprovado → confirmed.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.offer_reservations (
  id          bigserial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  offer_code  text NOT NULL REFERENCES librishelf.offers(code),
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'released')),
  -- external_reference enviado ao Mercado Pago (liga o pagamento à reserva)
  reference   text NOT NULL UNIQUE CHECK (char_length(reference) <= 64),
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Uma reserva em aberto por pessoa e oferta
CREATE UNIQUE INDEX IF NOT EXISTS uq_offer_reservations_open
  ON librishelf.offer_reservations (user_id, offer_code) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_offer_reservations_expiring
  ON librishelf.offer_reservations (expires_at) WHERE status = 'pending';

-- ---------------------------------------------------------------------------
-- Pagamentos. Ficam guardados mesmo depois da exclusão da conta (prazo
-- fiscal): user_id vira NULL. Nunca há dado de cartão aqui; raw guarda a
-- resposta da API do provedor já sem os campos de cartão.
-- status segue os valores da API de pagamentos do Mercado Pago:
-- https://www.mercadopago.com.br/developers/en/docs/checkout-api-payments/response-handling/query-results
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.payments (
  id              bigserial PRIMARY KEY,
  user_id         integer REFERENCES librishelf.users(id) ON DELETE SET NULL,
  offer_code      text NOT NULL REFERENCES librishelf.offers(code),
  provider        text NOT NULL CHECK (provider IN ('mercadopago', 'apple', 'google')),
  external_id     text NOT NULL CHECK (char_length(external_id) <= 200),
  method          text CHECK (method IS NULL OR method IN ('card', 'pix')),
  amount_cents    integer NOT NULL CHECK (amount_cents >= 0),
  currency        text NOT NULL DEFAULT 'BRL' CHECK (char_length(currency) = 3),
  status          text NOT NULL CHECK (status IN ('pending', 'approved', 'authorized', 'in_process', 'in_mediation', 'rejected', 'cancelled', 'refunded', 'charged_back')),
  entitlement_id  bigint REFERENCES librishelf.entitlements(id) ON DELETE SET NULL,
  reservation_id  bigint REFERENCES librishelf.offer_reservations(id) ON DELETE SET NULL,
  paid_at         timestamptz,
  refunded_at     timestamptz,
  refunded_by     integer REFERENCES librishelf.users(id) ON DELETE SET NULL,
  raw             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payments_external_unique UNIQUE (provider, external_id)
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON librishelf.payments (user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_created ON librishelf.payments (created_at DESC, id DESC);
-- Reconciliação diária: o que ainda não chegou a um estado final
CREATE INDEX IF NOT EXISTS idx_payments_open ON librishelf.payments (created_at)
  WHERE status IN ('pending', 'authorized', 'in_process', 'in_mediation');
CREATE INDEX IF NOT EXISTS idx_payments_entitlement ON librishelf.payments (entitlement_id) WHERE entitlement_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_reservation ON librishelf.payments (reservation_id) WHERE reservation_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_refunded_by ON librishelf.payments (refunded_by) WHERE refunded_by IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Webhooks recebidos: gravados antes de qualquer processamento (idempotência
-- por provider + event_id) e reprocessáveis pela administração.
-- resource_id é o data.id da notificação (o recurso consultado na API).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.webhook_events (
  id            bigserial PRIMARY KEY,
  provider      text NOT NULL CHECK (provider IN ('mercadopago', 'apple', 'google')),
  event_id      text NOT NULL CHECK (char_length(event_id) <= 200),
  topic         text NOT NULL CHECK (char_length(topic) <= 100),
  resource_id   text CHECK (resource_id IS NULL OR char_length(resource_id) <= 200),
  received_at   timestamptz NOT NULL DEFAULT now(),
  processed_at  timestamptz,
  attempts      integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  payload       jsonb NOT NULL,
  error         text,
  CONSTRAINT webhook_events_unique UNIQUE (provider, event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_pending
  ON librishelf.webhook_events (received_at) WHERE processed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_webhook_events_received
  ON librishelf.webhook_events (received_at DESC, id DESC);

-- ---------------------------------------------------------------------------
-- Selos ('vanguarda' agora; outros depois)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.user_badges (
  user_id    integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  badge      text NOT NULL CHECK (badge IN ('vanguarda')),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge)
);

-- ---------------------------------------------------------------------------
-- Aceite dos termos (uma linha por versão aceita)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.terms_acceptance (
  user_id       integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  terms_version text NOT NULL CHECK (char_length(terms_version) <= 40),
  accepted_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, terms_version)
);

-- ---------------------------------------------------------------------------
-- Fila de jobs no Postgres, consumida com FOR UPDATE SKIP LOCKED (sem Redis).
-- dedupe_key: o mesmo job agendado duas vezes vira um só (ex.: lembrete de
-- renovação do entitlement 42). Fica nulo quando duplicar não importa.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS librishelf.jobs (
  id            bigserial PRIMARY KEY,
  type          text NOT NULL CHECK (char_length(type) <= 60),
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key    text UNIQUE CHECK (dedupe_key IS NULL OR char_length(dedupe_key) <= 200),
  run_at        timestamptz NOT NULL DEFAULT now(),
  attempts      integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts  integer NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  locked_at     timestamptz,
  locked_by     text CHECK (locked_by IS NULL OR char_length(locked_by) <= 100),
  done_at       timestamptz,
  failed_at     timestamptz,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- O worker busca: não terminado, não falhado de vez, na hora
CREATE INDEX IF NOT EXISTS idx_jobs_ready
  ON librishelf.jobs (run_at, id) WHERE done_at IS NULL AND failed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_type_done ON librishelf.jobs (type, done_at DESC);

-- ---------------------------------------------------------------------------
-- Novas ações da administração (conceder/revogar Pro, reembolso, webhook).
-- avatar.keep e avatar.remove já eram gravadas pela moderação de fotos (017),
-- mas faltavam aqui: a moderação de foto falhava com violação da CHECK.
-- ---------------------------------------------------------------------------
ALTER TABLE librishelf.admin_actions DROP CONSTRAINT IF EXISTS admin_actions_action_check;
ALTER TABLE librishelf.admin_actions ADD CONSTRAINT admin_actions_action_check
  CHECK (action IN ('admin.unlock', 'review.hide', 'review.show', 'user.suspend', 'user.reactivate', 'user.resend_verification', 'email.test',
                    'avatar.keep', 'avatar.remove',
                    'pro.grant', 'pro.revoke', 'payment.refund', 'webhook.reprocess', 'offer.update'));

INSERT INTO librishelf.schema_migrations (version)
VALUES ('018_monetization')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 019 — checkout avulso do Mercado Pago
--
-- offer_reservations passa a guardar o que o checkout precisa:
--   holds_slot    true quando a reserva prendeu uma vaga da oferta (fundador
--                 novo). Renovação do fundador anual e ofertas sem limite não
--                 prendem vaga, então vencer o checkout não devolve nada.
--   amount_cents  preço no momento do checkout (o pagamento é conferido
--                 contra este valor, não contra o preço atual da oferta)
--   checkout_url  link do Mercado Pago (init_point), para reabrir o mesmo
--                 checkout enquanto a reserva vale
--   preference_id id da preferência no Mercado Pago
ALTER TABLE librishelf.offer_reservations ADD COLUMN IF NOT EXISTS holds_slot boolean NOT NULL DEFAULT false;
ALTER TABLE librishelf.offer_reservations ADD COLUMN IF NOT EXISTS amount_cents integer CHECK (amount_cents IS NULL OR amount_cents >= 0);
ALTER TABLE librishelf.offer_reservations ADD COLUMN IF NOT EXISTS checkout_url text CHECK (checkout_url IS NULL OR char_length(checkout_url) <= 1000);
ALTER TABLE librishelf.offer_reservations ADD COLUMN IF NOT EXISTS preference_id text CHECK (preference_id IS NULL OR char_length(preference_id) <= 200);

-- Pagamento aprovado que não virou Pro (vaga de fundador esgotada depois que
-- o checkout venceu, valor diferente do esperado…): a administração vê e
-- reembolsa. Texto curto com o motivo.
ALTER TABLE librishelf.payments ADD COLUMN IF NOT EXISTS problem text CHECK (problem IS NULL OR char_length(problem) <= 300);
CREATE INDEX IF NOT EXISTS idx_payments_problem ON librishelf.payments (created_at DESC) WHERE problem IS NOT NULL;

INSERT INTO librishelf.schema_migrations (version)
VALUES ('019_checkout')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 020 — registro de envios de e-mail (limite da caixa SMTP)
--
-- A Hostinger limita os envios por caixa numa janela móvel de 24 horas. Cada
-- e-mail enviado de verdade entra aqui; a fila de e-mails (job email.send) e
-- os avisos de seguidores contam esta tabela antes de enviar. Linhas com mais
-- de 2 dias saem na limpeza diária (jobs.cleanup).
--   https://www.hostinger.com/support/4625828-parameters-and-limits-of-hostinger-email/
CREATE TABLE IF NOT EXISTS librishelf.email_sends (
  id       bigserial PRIMARY KEY,
  kind     text NOT NULL CHECK (char_length(kind) <= 60),
  user_id  integer REFERENCES librishelf.users(id) ON DELETE SET NULL,
  sent_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_sends_sent ON librishelf.email_sends (sent_at);
CREATE INDEX IF NOT EXISTS idx_email_sends_user ON librishelf.email_sends (user_id) WHERE user_id IS NOT NULL;

INSERT INTO librishelf.schema_migrations (version)
VALUES ('020_email_sends')
ON CONFLICT (version) DO NOTHING;

-- ===========================================================================
-- 021 — importações em etapas (prévia, fila, relatório) e capas buscadas depois
--
-- imports: uma linha por arquivo enviado. content guarda o CSV até a
-- importação terminar (aí vira NULL). Rascunho ('draft') que ninguém começou
-- sai depois de 24 h (job imports.cleanup). Uma importação andando por conta.
CREATE TABLE IF NOT EXISTS librishelf.imports (
  id               bigserial PRIMARY KEY,
  user_id          integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  status           text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'queued', 'running', 'done', 'failed')),
  format           text NOT NULL CHECK (format IN ('goodreads', 'librishelf', 'generic')),
  filename         text CHECK (filename IS NULL OR char_length(filename) <= 255),
  content          text,
  headers          jsonb NOT NULL DEFAULT '[]'::jsonb,
  mapping          jsonb,
  include_want     boolean NOT NULL DEFAULT false,
  total            integer NOT NULL DEFAULT 0 CHECK (total >= 0),
  processed        integer NOT NULL DEFAULT 0 CHECK (processed >= 0),
  imported         integer NOT NULL DEFAULT 0 CHECK (imported >= 0),
  duplicates       integer NOT NULL DEFAULT 0 CHECK (duplicates >= 0),
  skipped_want     integer NOT NULL DEFAULT 0 CHECK (skipped_want >= 0),
  failed           integer NOT NULL DEFAULT 0 CHECK (failed >= 0),
  -- Goodreads: releituras além da última (o arquivo só traz a data da última)
  rereads_undated  integer NOT NULL DEFAULT 0 CHECK (rereads_undated >= 0),
  errors           jsonb NOT NULL DEFAULT '[]'::jsonb,
  covers_total     integer NOT NULL DEFAULT 0,
  covers_done      integer NOT NULL DEFAULT 0,
  covers_found     integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  started_at       timestamptz,
  finished_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_imports_user ON librishelf.imports (user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_imports_active ON librishelf.imports (user_id) WHERE status IN ('queued', 'running');

-- Livros importados com ISBN, à espera da capa
CREATE TABLE IF NOT EXISTS librishelf.import_covers (
  import_id  bigint NOT NULL REFERENCES librishelf.imports(id) ON DELETE CASCADE,
  book_id    integer NOT NULL REFERENCES librishelf.books(id) ON DELETE CASCADE,
  isbn13     text NOT NULL CHECK (char_length(isbn13) = 13),
  done       boolean NOT NULL DEFAULT false,
  found      boolean NOT NULL DEFAULT false,
  PRIMARY KEY (import_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_import_covers_book ON librishelf.import_covers (book_id);

INSERT INTO librishelf.schema_migrations (version)
VALUES ('021_imports')
ON CONFLICT (version) DO NOTHING;

-- 022_collector
-- Pacote 28: empréstimos (grátis) e dados do exemplar (Pro: collector).

-- Um empréstimo por linha; no máximo um em aberto por livro. O lembrete por
-- e-mail (remind) é do Pro e vai para a própria pessoa, nunca para quem pegou.
CREATE TABLE IF NOT EXISTS librishelf.loans (
  id           serial PRIMARY KEY,
  user_id      integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  book_id      integer NOT NULL REFERENCES librishelf.books(id) ON DELETE CASCADE,
  borrower     text NOT NULL CHECK (char_length(btrim(borrower)) BETWEEN 1 AND 120),
  lent_on      date NOT NULL DEFAULT CURRENT_DATE,
  due_on       date,
  returned_on  date,
  notes        text CHECK (notes IS NULL OR char_length(notes) <= 500),
  remind       boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT loans_due_after_lent CHECK (due_on IS NULL OR due_on >= lent_on),
  CONSTRAINT loans_returned_after_lent CHECK (returned_on IS NULL OR returned_on >= lent_on)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_loans_one_open ON librishelf.loans (book_id) WHERE returned_on IS NULL;
CREATE INDEX IF NOT EXISTS idx_loans_user ON librishelf.loans (user_id, returned_on);

-- Exemplar físico (Pro): onde está, quanto custou, quanto vale hoje.
CREATE TABLE IF NOT EXISTS librishelf.book_copies (
  book_id      integer PRIMARY KEY REFERENCES librishelf.books(id) ON DELETE CASCADE,
  user_id      integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  location     text CHECK (location IS NULL OR char_length(location) <= 200),
  price_cents  integer CHECK (price_cents IS NULL OR price_cents BETWEEN 0 AND 100000000),
  value_cents  integer CHECK (value_cents IS NULL OR value_cents BETWEEN 0 AND 100000000),
  currency     char(3) NOT NULL DEFAULT 'BRL' CHECK (currency ~ '^[A-Z]{3}$'),
  acquired_on  date,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_book_copies_user ON librishelf.book_copies (user_id);

-- Fotos do exemplar (Pro), com cota por conta. Os arquivos ficam em
-- UPLOAD_DIR/copies/{usuário}/{livro}-{foto}-{sm|lg}.jpg
CREATE TABLE IF NOT EXISTS librishelf.copy_photos (
  id          serial PRIMARY KEY,
  book_id     integer NOT NULL REFERENCES librishelf.books(id) ON DELETE CASCADE,
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  bytes       integer NOT NULL CHECK (bytes > 0),
  width       integer NOT NULL,
  height      integer NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_copy_photos_book ON librishelf.copy_photos (book_id, id);
CREATE INDEX IF NOT EXISTS idx_copy_photos_user ON librishelf.copy_photos (user_id);
INSERT INTO librishelf.schema_migrations (version) VALUES ('022_collector') ON CONFLICT (version) DO NOTHING;

-- 023_personalization
-- Pacote 29: personalização (Pro). Fica na conta para valer em todo aparelho
-- e para o perfil público mostrar a capa de fundo. Sem Pro, o que foi
-- escolhido continua valendo; só a troca é recusada.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS ui_palette text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS ui_accent text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS app_icon text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS profile_cover_book_id integer
  REFERENCES librishelf.books(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_ui_palette_check' AND conrelid = 'librishelf.users'::regclass) THEN
    ALTER TABLE librishelf.users ADD CONSTRAINT users_ui_palette_check
      CHECK (ui_palette IS NULL OR ui_palette IN ('paper', 'amoled', 'slate', 'forest'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_ui_accent_check' AND conrelid = 'librishelf.users'::regclass) THEN
    ALTER TABLE librishelf.users ADD CONSTRAINT users_ui_accent_check
      CHECK (ui_accent IS NULL OR ui_accent IN ('teal', 'pink', 'indigo'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_app_icon_check' AND conrelid = 'librishelf.users'::regclass) THEN
    ALTER TABLE librishelf.users ADD CONSTRAINT users_app_icon_check
      CHECK (app_icon IS NULL OR app_icon IN ('night', 'paper', 'mono'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_profile_cover ON librishelf.users (profile_cover_book_id) WHERE profile_cover_book_id IS NOT NULL;

-- Migration 025: capa de fundo por imagem enviada (ou livro, ou imagem)
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS profile_cover_image_version integer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_profile_cover_one_source' AND conrelid = 'librishelf.users'::regclass) THEN
    ALTER TABLE librishelf.users ADD CONSTRAINT users_profile_cover_one_source
      CHECK (profile_cover_book_id IS NULL OR profile_cover_image_version IS NULL);
  END IF;
END $$;
INSERT INTO librishelf.schema_migrations (version) VALUES ('023_personalization') ON CONFLICT (version) DO NOTHING;
INSERT INTO librishelf.schema_migrations (version) VALUES ('025_profile_cover_image') ON CONFLICT (version) DO NOTHING;

-- 024_backups
-- Pacote 30: backup automático (Pro: auto_backup). O conteúdo é o mesmo da
-- exportação JSON; o arquivo (gzip) fica em BACKUP_DIR/{usuário}/{id}.json.gz
CREATE TABLE IF NOT EXISTS librishelf.backup_settings (
  user_id      integer PRIMARY KEY REFERENCES librishelf.users(id) ON DELETE CASCADE,
  enabled      boolean NOT NULL DEFAULT false,
  frequency    text NOT NULL DEFAULT 'weekly' CHECK (frequency IN ('weekly', 'monthly')),
  notify       boolean NOT NULL DEFAULT true,
  next_run_at  timestamptz,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_backup_settings_due ON librishelf.backup_settings (next_run_at) WHERE enabled;

CREATE TABLE IF NOT EXISTS librishelf.backups (
  id          serial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  trigger     text NOT NULL CHECK (trigger IN ('scheduled', 'manual')),
  books       integer NOT NULL,
  bytes       integer NOT NULL CHECK (bytes > 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_backups_user ON librishelf.backups (user_id, created_at DESC);
INSERT INTO librishelf.schema_migrations (version) VALUES ('024_backups') ON CONFLICT (version) DO NOTHING;

-- 026_profile_page
-- Página pública (pacote 33): apresentação curta (bio, denunciável) e até
-- cinco livros favoritos fixados no topo da estante.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS bio_version integer;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS bio_hidden_at timestamptz;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS bio_hidden_reason text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS bio_reviewed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_bio_length' AND conrelid = 'librishelf.users'::regclass) THEN
    ALTER TABLE librishelf.users ADD CONSTRAINT users_bio_length CHECK (bio IS NULL OR char_length(bio) BETWEEN 1 AND 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_bio_hidden_reason' AND conrelid = 'librishelf.users'::regclass) THEN
    ALTER TABLE librishelf.users ADD CONSTRAINT users_bio_hidden_reason CHECK (bio_hidden_reason IS NULL OR bio_hidden_reason IN ('reports', 'admin'));
  END IF;
END $$;

-- Denúncias valem para a versão denunciada (editar a bio começa do zero)
CREATE TABLE IF NOT EXISTS librishelf.bio_reports (
  id          serial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  bio_version integer NOT NULL,
  reporter_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  reason      text NOT NULL CHECK (reason IN ('offensive', 'impersonation', 'spam', 'other')),
  note        text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, bio_version, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_bio_reports_user ON librishelf.bio_reports (user_id, bio_version);
CREATE INDEX IF NOT EXISTS idx_bio_reports_reporter ON librishelf.bio_reports (reporter_id);

-- Favoritos: livros da própria estante, posição 0..4
CREATE TABLE IF NOT EXISTS librishelf.profile_favorites (
  user_id  integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  book_id  integer NOT NULL REFERENCES librishelf.books(id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 0 AND 4),
  PRIMARY KEY (user_id, book_id),
  UNIQUE (user_id, position)
);
-- Moderação da apresentação grava bio.keep / bio.remove no registro do admin
ALTER TABLE librishelf.admin_actions DROP CONSTRAINT IF EXISTS admin_actions_action_check;
ALTER TABLE librishelf.admin_actions ADD CONSTRAINT admin_actions_action_check
  CHECK (action IN ('admin.unlock', 'review.hide', 'review.show', 'user.suspend', 'user.reactivate', 'user.resend_verification', 'email.test',
                    'avatar.keep', 'avatar.remove', 'bio.keep', 'bio.remove',
                    'pro.grant', 'pro.revoke', 'payment.refund', 'webhook.reprocess', 'offer.update'));
INSERT INTO librishelf.schema_migrations (version) VALUES ('026_profile_page') ON CONFLICT (version) DO NOTHING;

-- 027_error_reports
-- Erros (pacote 37): navegador, erros 500 da API, jobs que desistiram,
-- webhooks do Mercado Pago que falharam e violações de CSP, num lugar só.
--
-- Uma linha por assinatura (origem + mensagem normalizada + onde): repetir o
-- erro só soma em occurrences e atualiza last_seen_at. Nada de dados
-- pessoais: sem usuário, sem IP, URLs sem query (errorReportService.js).
CREATE TABLE IF NOT EXISTS librishelf.error_reports (
  id            bigserial PRIMARY KEY,
  source        text NOT NULL CHECK (source IN ('client', 'server', 'worker', 'webhook', 'csp')),
  signature     text NOT NULL UNIQUE,
  message       text NOT NULL,
  location      text,
  detail        jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurrences   integer NOT NULL DEFAULT 1,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  -- Último resumo por e-mail que já incluiu este erro
  notified_at   timestamptz,
  -- Marcado como resolvido no Admin; voltar a acontecer reabre
  resolved_at   timestamptz
);
CREATE INDEX IF NOT EXISTS error_reports_last_seen ON librishelf.error_reports (last_seen_at DESC);
CREATE INDEX IF NOT EXISTS error_reports_open ON librishelf.error_reports (last_seen_at DESC) WHERE resolved_at IS NULL;

-- Marcar como resolvido entra no registro do admin
ALTER TABLE librishelf.admin_actions DROP CONSTRAINT IF EXISTS admin_actions_action_check;
ALTER TABLE librishelf.admin_actions ADD CONSTRAINT admin_actions_action_check
  CHECK (action IN ('admin.unlock', 'review.hide', 'review.show', 'user.suspend', 'user.reactivate', 'user.resend_verification', 'email.test',
                    'avatar.keep', 'avatar.remove', 'bio.keep', 'bio.remove',
                    'pro.grant', 'pro.revoke', 'payment.refund', 'webhook.reprocess', 'offer.update',
                    'error.resolve'));
INSERT INTO librishelf.schema_migrations (version) VALUES ('027_error_reports') ON CONFLICT (version) DO NOTHING;

-- 028_public_page_metrics
-- Métricas da página pública (pacote 41): quantas visitas cada /u/:usuario
-- recebe, quantos compartilham, quantos clicam em "Criar conta" ou "Entrar"
-- no convite e quantos se cadastram vindos dela. Só contagem por dono e por
-- dia: sem visitante, sem IP, sem cookie. A visita conta uma vez por sessão
-- do navegador (o frontend guarda o "já contei" em sessionStorage).
CREATE TABLE IF NOT EXISTS librishelf.public_page_daily (
  owner_id integer NOT NULL REFERENCES librishelf.users(id) ON DELETE CASCADE,
  day      date NOT NULL,
  event    text NOT NULL CHECK (event IN ('visit', 'share', 'invite_register', 'invite_login', 'signup')),
  count    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_id, day, event)
);
CREATE INDEX IF NOT EXISTS public_page_daily_day ON librishelf.public_page_daily (day);
INSERT INTO librishelf.schema_migrations (version) VALUES ('028_public_page_metrics') ON CONFLICT (version) DO NOTHING;

-- 029_onboarding
-- Onboarding (pacote 42): primeiros passos depois de confirmar o e-mail.
-- Quem já tinha conta entra como 'done' (não vê o onboarding); conta nova
-- começa 'pending'. 'skipped' = pulou, pode retomar pelo Início.
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS onboarding_status text NOT NULL DEFAULT 'done'
  CHECK (onboarding_status IN ('pending', 'skipped', 'done'));
ALTER TABLE librishelf.users ALTER COLUMN onboarding_status SET DEFAULT 'pending';
-- Passo em que parou: start (como começar), books (3 primeiros), public (biblioteca pública), finish
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS onboarding_step text NOT NULL DEFAULT 'start'
  CHECK (onboarding_step IN ('start', 'books', 'public', 'finish'));
-- Como preferiu começar: importar (Goodreads/CSV), código de barras ou busca por título
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS onboarding_start text
  CHECK (onboarding_start IN ('import', 'scan', 'search'));
INSERT INTO librishelf.schema_migrations (version) VALUES ('029_onboarding') ON CONFLICT (version) DO NOTHING;

-- 030_signup_utm
-- Origem do cadastro (pacote 63): parâmetros UTM do link de divulgação que
-- trouxe a pessoa (first-touch, guardados no navegador por até 30 dias e
-- mandados no cadastro). Só a API valida (minúsculas, [a-z0-9_-], até 100);
-- sem campanha = tudo nulo. Usado só no Admin (aba Campanhas).
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_source text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_medium text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_campaign text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_content text;
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS signup_utm_term text;
INSERT INTO librishelf.schema_migrations (version) VALUES ('030_signup_utm') ON CONFLICT (version) DO NOTHING;

-- 031_push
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
INSERT INTO librishelf.schema_migrations (version) VALUES ('031_push') ON CONFLICT (version) DO NOTHING;

-- 032_apple
-- Compra pela App Store. O app manda este código junto da compra
-- (appAccountToken do StoreKit) e a Apple o devolve em cada consulta e aviso:
-- é o que liga a assinatura à conta, sem expor o id nem o e-mail.
--   https://developer.apple.com/documentation/storekit/product/purchaseoption/appaccounttoken(_:)
ALTER TABLE librishelf.users ADD COLUMN IF NOT EXISTS apple_account_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_apple_account_token ON librishelf.users (apple_account_token);
INSERT INTO librishelf.schema_migrations (version) VALUES ('032_apple') ON CONFLICT (version) DO NOTHING;

-- 033_follow_approval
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

INSERT INTO librishelf.schema_migrations (version) VALUES ('033_follow_approval')
ON CONFLICT (version) DO NOTHING;

-- 034_posts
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

INSERT INTO librishelf.schema_migrations (version) VALUES ('034_posts')
ON CONFLICT (version) DO NOTHING;

-- 035_activity
-- Idempotente: pode rodar mais de uma vez.
--
-- Os avisos não têm tabela: saem das próprias curtidas, comentários e
-- seguidores (queries/activity.js), então apagar, ocultar ou bloquear já tira
-- o aviso. Aqui ficam só até onde a pessoa viu e até onde o celular avisou.
ALTER TABLE librishelf.users
  ADD COLUMN IF NOT EXISTS activity_seen_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS activity_pushed_at timestamptz,
  ADD COLUMN IF NOT EXISTS push_activity boolean NOT NULL DEFAULT true;

INSERT INTO librishelf.schema_migrations (version) VALUES ('035_activity')
ON CONFLICT (version) DO NOTHING;

-- 036_comment_spoiler
-- Idempotente: pode rodar mais de uma vez.
--
-- Quem comenta avisa que o texto tem spoiler: aparece coberto até a pessoa
-- pedir para ver, e o trecho não sai nos avisos (queries/activity.js).
ALTER TABLE librishelf.comments ADD COLUMN IF NOT EXISTS has_spoiler boolean NOT NULL DEFAULT false;

INSERT INTO librishelf.schema_migrations (version) VALUES ('036_comment_spoiler')
ON CONFLICT (version) DO NOTHING;
