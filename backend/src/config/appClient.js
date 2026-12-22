/**
 * Apps das lojas (Capacitor). O app se apresenta no cabeçalho
 *   X-Librishelf-App: ios/1.2.0   ou   android/1.2.0
 * e guarda a sessão por conta própria (Authorization: Bearer), sem cookie: a
 * página dele roda em outra origem e o cookie SameSite=Lax não iria junto.
 */
export const APP_HEADER = 'X-Librishelf-App'

// Origem da página dentro do app (padrões do Capacitor: server.iosScheme,
// server.androidScheme e server.hostname).
//   https://capacitorjs.com/docs/config
export const APP_ORIGINS = Object.freeze(['capacitor://localhost', 'https://localhost'])

const APP_VALUE = /^(ios|android)\/(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/

/** 'ios/1.2.0' → { platform: 'ios', version: [1, 2, 0] }; formato inválido → null. */
export function parseAppHeader(value) {
  const match = APP_VALUE.exec(value ?? '')
  if (!match) return null
  return { platform: match[1], version: match.slice(2).map(Number) }
}

/** Versão mais antiga aceita (APP_MIN_VERSION=1.4.0). Vazia ou inválida: aceita todas. */
export function isOutdated(version, minimum = process.env.APP_MIN_VERSION) {
  const min = /^(\d+)\.(\d+)\.(\d+)$/.exec(minimum?.trim() ?? '')?.slice(1).map(Number)
  if (!min) return false
  const index = min.findIndex((part, i) => part !== version[i])
  return index !== -1 && version[index] < min[index]
}
