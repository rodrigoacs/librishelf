/**
 * Prints reais do app para a landing, gerados por e2e/landing/shots.mjs
 * (npm run landing:shots no e2e/). Cada um em AVIF e WebP, 824 × 1784
 * (412 × 892 em 2x). Vite põe o hash no nome: cache longo em /assets/.
 */
const avif = import.meta.glob('../../assets/landing/*.avif', { eager: true, query: '?url', import: 'default' })
const webp = import.meta.glob('../../assets/landing/*.webp', { eager: true, query: '?url', import: 'default' })

const nameOf = path => path.split('/').pop().replace(/\.\w+$/, '')
const byName = files => Object.fromEntries(Object.entries(files).map(([path, url]) => [nameOf(path), url]))

const AVIF = byName(avif)
const WEBP = byName(webp)

export const SHOT_SIZE = Object.freeze({ width: 412, height: 892 })

/** { avif, webp } do print, ou null se ainda não foi gerado. */
export function shotSources(name) {
  return WEBP[name] ? { avif: AVIF[name] ?? null, webp: WEBP[name] } : null
}
