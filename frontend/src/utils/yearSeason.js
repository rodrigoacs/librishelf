/**
 * Época da retrospectiva: de 1º de dezembro a 15 de janeiro o Início destaca
 * "Seu ano em livros". Em janeiro, o ano que vale é o que acabou.
 */
const LAST_DAY_OF_JANUARY = 15

/** O ano em destaque hoje, ou null fora da época. */
export function seasonYear(now = new Date()) {
  const month = now.getMonth()
  if (month === 11) return now.getFullYear()
  if (month === 0 && now.getDate() <= LAST_DAY_OF_JANUARY) return now.getFullYear() - 1
  return null
}
