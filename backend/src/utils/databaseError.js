import STATUS from './statusCodes.js'
import { httpError } from './httpError.js'

// O Postgres não guarda o byte nulo: 22021 em texto, 22P05 em JSON.
//   https://www.postgresql.org/docs/current/errcodes-appendix.html
const INVALID_TEXT = new Set(['22021', '22P05'])

/**
 * Texto que o banco não aceita, venha de que campo vier, é erro de quem
 * enviou: 400 em vez de 500. Os outros erros voltam como estão.
 */
export function asClientError(error) {
  return !error?.status && INVALID_TEXT.has(error?.code)
    ? httpError('O texto tem um caractere que não é aceito.', STATUS.BAD_REQUEST, 'TEXT_INVALID')
    : error
}
