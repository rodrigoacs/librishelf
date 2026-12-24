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

/** "Página 100 de 200", "50% lido" ou "Página 100"; vazio se não há nada anotado. */
export function progressText({ page = null, percent = null, pageCount = null }, t) {
  if (page != null && pageCount) return t('progress.pageTotal', { page, total: pageCount })
  if (percent != null) return t('progress.percentOnly', { percent })
  return page != null ? t('progress.pageOnly', { page }) : ''
}
