// Espelha a regra do backend (utils/passwordPolicy.js): 8+ caracteres, até
// 72 bytes (limite do bcrypt), com pelo menos uma letra e um número.
export const PASSWORD_MIN = 8
export const PASSWORD_MAX_BYTES = 72

/** O que a pessoa vê enquanto digita: [{ key, met }] */
export const passwordRules = value => [
  { key: 'length', met: value.length >= PASSWORD_MIN },
  { key: 'mix', met: /[a-zA-Z]/.test(value) && /[0-9]/.test(value) }
]

export function isWeakPassword(value) {
  return new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES || passwordRules(value).some(rule => !rule.met)
}
