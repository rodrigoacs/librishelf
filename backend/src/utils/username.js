// Mesma regra no frontend (utils/accountRules.js).
const ALLOWED = /^[\p{L}\p{N}._-]+$/u
// Letras latinas que não se separam em letra + acento
const LATIN = /^[A-Za-z0-9._\-ßÆæŒœØøŁłĐđÐðÞþ]+$/

/**
 * Nome de usuário novo: letras latinas (com ou sem acento), números, ponto,
 * hífen e sublinhado. Outros alfabetos têm letras iguais às nossas ("а"
 * cirílico), que serviriam para se passar por outra pessoa. Nomes criados
 * antes da regra continuam valendo.
 */
export function isValidUsername(name) {
  return ALLOWED.test(name) && LATIN.test(name.normalize('NFD').replace(/\p{Mn}/gu, ''))
}
