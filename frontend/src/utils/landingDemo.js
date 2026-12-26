/** Regras dos exemplos da landing: empréstimo na estante e prévia da página pública. */

import { isValidUsername } from './accountRules.js'

const DAY = 24 * 60 * 60 * 1000

// Dias em relação a hoje. O primeiro, já atrasado, é o que aparece ao abrir a página
const LOANS = [
  { who: 'Ana', since: -21, until: -3 },
  { who: 'João', since: 0, until: 23 },
  { who: 'Bia', since: 0, until: 38 }
]

/** Empréstimo de exemplo nº `turn` (dá a volta na lista), com datas a partir de `today`. */
export function exampleLoan(turn, today = new Date()) {
  const { who, since, until } = LOANS[turn % LOANS.length]
  const date = days => new Date(today.getTime() + days * DAY)
  return { who, since: date(since), until: date(until), lateDays: Math.max(0, -until) }
}

export const USERNAME_MAX = 50

/** Só o que o cadastro aceita no nome (mesma regra do authService.js do backend). */
export function cleanUsername(text) {
  return [...text.normalize('NFC')].filter(isValidUsername).join('').slice(0, USERNAME_MAX)
}
