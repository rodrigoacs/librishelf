-- Ajustes do banco dos prints da landing (librishelf_landing, depois do seed e
-- do seedRealBooks.js, que apaga os empréstimos junto com os livros).
-- Só para este banco de demonstração: nunca rode em outro.
--   docker compose -f docker-compose.local.yml exec -T db psql -U librishelf -d librishelf_landing < e2e/landing/demo.sql
BEGIN;

-- A conta dos prints: "maria", sem admin (o seed cria "demo" como admin)
UPDATE librishelf.users SET name = 'maria', role = 'user' WHERE name = 'demo';

-- Sem o aviso de ISBN inválido no Painel
UPDATE librishelf.books SET isbn = NULL
WHERE user_id = (SELECT id FROM librishelf.users WHERE name = 'maria') AND isbn IS NOT NULL;

-- Empréstimos (o seed não cria): três em aberto, um atrasado, um devolvido
DELETE FROM librishelf.loans WHERE user_id = (SELECT id FROM librishelf.users WHERE name = 'maria');
INSERT INTO librishelf.loans (user_id, book_id, borrower, lent_on, due_on, returned_on)
SELECT u.id, b.id, l.borrower, CURRENT_DATE - l.ago, CURRENT_DATE - l.ago + l.days, l.returned
FROM librishelf.users u
JOIN LATERAL (
  SELECT id, row_number() OVER (ORDER BY id) AS n FROM librishelf.books
  WHERE user_id = u.id AND read_date IS NOT NULL ORDER BY id LIMIT 4
) b ON true
JOIN (VALUES
  (1, 'Júlia', 12, 30, NULL::date),
  (2, 'Pedro', 45, 30, NULL::date),
  (3, 'Tia Rosa', 5, NULL::int, NULL::date),
  (4, 'Caio', 60, 21, CURRENT_DATE - 20)
) AS l(n, borrower, ago, days, returned) ON l.n = b.n
WHERE u.name = 'maria';

COMMIT;
