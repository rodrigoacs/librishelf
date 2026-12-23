/**
 * O campo único do "Adicionar livro" aceita título, autor ou ISBN. Só separa
 * um do outro; quem confere o dígito do ISBN é o servidor.
 */

/** "978-85-359-1484-9" → "9788535914849"; null se não tem cara de ISBN. */
export function asIsbn(text) {
  const clean = String(text ?? '').replace(/[\s-]/g, '').toUpperCase()
  return /^(\d{13}|\d{9}[\dX])$/.test(clean) ? clean : null
}

/**
 * ISBN pela metade: 9 dígitos ou mais e ainda não fecha (não vale buscar como
 * título). Com menos que isso pode ser um título, como "1984".
 */
export function isPartialIsbn(text) {
  const clean = String(text ?? '').replace(/[\s-]/g, '')
  return /^\d{9,}$/.test(clean) && !asIsbn(clean)
}
