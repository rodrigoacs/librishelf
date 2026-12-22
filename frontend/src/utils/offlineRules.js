/**
 * Leitura offline: o que nunca fica guardado no aparelho (sessão e conta,
 * buscas externas, arquivos de backup, prévia, descadastro, moderação e o mosaico aleatório do
 * login). Vale para o service worker do site (vite/serviceWorker.js) e para o
 * app das lojas (services/offlineStore.js).
 */
export const OFFLINE_BYPASS = Object.freeze([
  '/auth/', '/isbn/', '/meta/', '/email/', '/moderation/', '/admin/', '/backups/', '/push', '/ping', '/library/covers/random'
])

export const keepsOffline = endpoint => !OFFLINE_BYPASS.some(prefix => endpoint.startsWith(prefix))
