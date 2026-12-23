/** Arquivos das capas da estante (id da Open Library → { avif, webp }). */
const avif = import.meta.glob('../../assets/landing/covers/*.avif', { eager: true, query: '?url', import: 'default' })
const webp = import.meta.glob('../../assets/landing/covers/*.webp', { eager: true, query: '?url', import: 'default' })

export function coverSources(cover) {
  const path = `../../assets/landing/covers/${cover}`
  return { avif: avif[`${path}.avif`], webp: webp[`${path}.webp`] }
}
