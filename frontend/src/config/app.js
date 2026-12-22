/**
 * App das lojas (Capacitor) × site, decidido no build (`vite build --mode app`).
 *
 * Antes de um import() de services/native/, use import.meta.env.MODE === 'app'
 * ali mesmo, e não IS_APP: só assim o bundler descarta o arquivo no site (o
 * service worker guardaria o código do app no aparelho de todo visitante).
 * O CI confere.
 */
export const IS_APP = import.meta.env.MODE === 'app'

export const APP_VERSION = __APP_VERSION__

/** Endereço público, para links compartilhados: dentro do app a página é localhost. */
export const SITE_URL = (IS_APP ? import.meta.env.VITE_SITE_URL : globalThis.location?.origin) || 'https://librishelf.com'

export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '')

/** 'ios' | 'android' no app; null no site. O Capacitor se apresenta antes de a página carregar. */
export const PLATFORM = IS_APP ? globalThis.Capacitor?.getPlatform() ?? null : null

/**
 * Onde o Pro é vendido aqui:
 *   'web'   → checkout do Mercado Pago (site)
 *   'apple' → compra da App Store (iPhone)
 *   'none'  → Android: só reconhece o Pro que a conta já tem, sem preço nem
 *             caminho para pagar fora, como pede o Google Play para esse tipo de app
 *             https://support.google.com/googleplay/android-developer/answer/10281818
 */
const APP_SALES = PLATFORM === 'ios' ? 'apple' : 'none'
export const PRO_SALES = IS_APP ? APP_SALES : 'web'

/** Avisos no celular: no Android dependem do google-services.json (docs/apps.md); sem ele o registro fecha o app. */
export const PUSH_AVAILABLE = PLATFORM === 'ios' || (PLATFORM === 'android' && import.meta.env.VITE_ANDROID_PUSH === 'true')

const STORE_URLS = { ios: import.meta.env.VITE_APP_STORE_URL, android: import.meta.env.VITE_PLAY_STORE_URL }
export const STORE_URL = STORE_URLS[PLATFORM] || ''
