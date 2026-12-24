/**
 * Chave de um livro na URL da página pública: a obra do Open Library
 * ("OL45804W") ou, sem ela, o ISBN-13.
 */
const WORK = /^OL\d{1,12}W$/
const ISBN13 = /^97[89]\d{10}$/

/** 'OL45804W' → { work: '/works/OL45804W', isbn13: null }; ISBN → { work: null, isbn13 }; outro → null. */
export function parseBookKey(key) {
  if (WORK.test(key)) return { work: `/works/${key}`, isbn13: null }
  if (ISBN13.test(key)) return { work: null, isbn13: key }
  return null
}

/** O contrário: das colunas do livro para a chave; null se ele não tem nenhuma. */
export function bookKeyOf({ work, isbn13 }) {
  const id = String(work ?? '').replace('/works/', '')
  if (WORK.test(id)) return id
  return ISBN13.test(isbn13 ?? '') ? isbn13 : null
}
