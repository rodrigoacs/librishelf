// Espelham as regras do backend (utils/username.js e services/authService.js);
// o backend continua sendo quem decide. Usadas no cadastro e na Conta.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ALLOWED = /^[\p{L}\p{N}._-]+$/u
// Letras latinas que não se separam em letra + acento
const LATIN = /^[A-Za-z0-9._\-ßÆæŒœØøŁłĐđÐðÞþ]+$/

/** Nome de usuário novo: letras latinas (com ou sem acento), números e . _ - */
export function isValidUsername(name) {
  return ALLOWED.test(name) && LATIN.test(name.normalize('NFD').replace(/\p{Mn}/gu, ''))
}
