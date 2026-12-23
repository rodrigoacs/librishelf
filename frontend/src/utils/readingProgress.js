/**
 * Porcentagem lida: a informada ou a calculada pelas páginas; null sem nada
 * registrado. { percent, page, total } como vêm da API (null quando faltam).
 */
export function readingPercent({ percent, page, total }) {
  if (percent != null) return percent
  if (page != null && total) return Math.min(100, Math.round((page / total) * 100))
  return null
}

/** Páginas que faltam; null sem a página atual ou o total. */
export function pagesLeft({ page, total }) {
  return page != null && total ? Math.max(0, total - page) : null
}
