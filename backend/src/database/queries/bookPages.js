// Página pública de um livro (/book/<obra ou ISBN>).
// Parte de database/queries.js, que reexporta todos os grupos.

import { AUTHORS_OF, NOT_BLOCKED } from './fragments.js'

// Exemplares que contam: biblioteca pública de quem participa da comunidade,
// inclusive os do próprio leitor $3 (NULL sem login)
const LISTED = `u.is_public AND u.show_in_community AND u.is_active IS NOT FALSE
      AND ($3::int IS NULL OR ${NOT_BLOCKED('u.id', '$3::int')})`

export const BOOK_PAGE_QUERIES = {
  // $1 obra do Open Library ou NULL, $2 ISBN-13 ou NULL. A partir dos
  // exemplares com essa chave, junta os da mesma obra ou do mesmo ISBN.
  // Título, obra e ISBN: os mais comuns entre os leitores.
  PAGE: `
    WITH seeds AS MATERIALIZED (
      SELECT DISTINCT b.ol_work_key, b.isbn13
      FROM librishelf.books b JOIN librishelf.users u ON u.id = b.user_id
      WHERE (b.ol_work_key = $1 OR b.isbn13 = $2) AND ${LISTED}
    ),
    keys AS MATERIALIZED (
      SELECT array_remove(array_agg(ol_work_key), NULL) AS works, array_remove(array_agg(isbn13), NULL) AS isbns FROM seeds
    ),
    copies AS MATERIALIZED (
      SELECT b.id, b.user_id, b.title, b.rating, b.read_date, b.cover_version, b.ol_work_key, b.isbn13
      FROM librishelf.books b JOIN librishelf.users u ON u.id = b.user_id
      WHERE (b.ol_work_key = ANY((SELECT works FROM keys)::text[]) OR b.isbn13 = ANY((SELECT isbns FROM keys)::text[])) AND ${LISTED}
    ),
    top AS (
      SELECT mode() WITHIN GROUP (ORDER BY title) AS title,
             mode() WITHIN GROUP (ORDER BY ol_work_key) AS work,
             mode() WITHIN GROUP (ORDER BY isbn13) AS isbn13,
             count(DISTINCT user_id)::int AS readers,
             count(DISTINCT user_id) FILTER (WHERE read_date IS NOT NULL)::int AS finished,
             count(rating)::int AS ratings,
             round(avg(rating)::numeric, 1)::float AS average,
             array_agg(id) AS ids
      FROM copies
    ),
    sample AS (
      SELECT c.id, c.cover_version FROM copies c, top
      ORDER BY (c.cover_version IS NOT NULL) DESC, (c.title = top.title) DESC, c.id LIMIT 1
    )
    SELECT top.*, sample.id AS sample_id, sample.cover_version,
           (SELECT ${AUTHORS_OF('c.id')} FROM copies c WHERE c.title = top.title ORDER BY c.id LIMIT 1) AS authors,
           (SELECT c.id FROM copies c WHERE c.user_id <> $3::int
            ORDER BY (c.title = top.title) DESC, c.id LIMIT 1) AS source_id,
           (SELECT m.id FROM librishelf.books m, keys
            WHERE m.user_id = $3::int AND (m.ol_work_key = ANY(keys.works) OR m.isbn13 = ANY(keys.isbns))
            ORDER BY m.id LIMIT 1) AS my_book_id
    FROM top, sample
  `,
  // Chave da página de um livro da estante, e se ele conta para ela
  KEY_OF: `
    SELECT b.ol_work_key, b.isbn13, (u.is_public AND u.show_in_community) AS listed
    FROM librishelf.books b JOIN librishelf.users u ON u.id = b.user_id
    WHERE b.id = $1
  `
}
