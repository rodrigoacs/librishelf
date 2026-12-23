/**
 * Datas trafegam como 'YYYY-MM-DD'. As colunas são `timestamp without time zone`,
 * então o pg serializa meia-noite no fuso do servidor; ler pelos componentes UTC
 * e montar uma data local evita o "dia anterior" no fuso de Brasília.
 */
export function fromApiDate(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

// Mesmas faixas do servidor (backend/src/utils/bookFields.js)
export const PUB_MIN_DATE = new Date(1000, 0, 1)
export const PUB_MAX_DATE = new Date(2100, 11, 31)
export const READ_MIN_DATE = new Date(1900, 0, 1)

/** Date local (do Calendar) → 'YYYY-MM-DD', sem passar por UTC. */
export function toApiDate(date) {
  if (!date) return null
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return null
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 'YYYY-MM-DD' → Date local à meia-noite (sem passar por UTC); vazio → null. */
export function localDate(text) {
  if (!text) return null
  const [year, month, day] = String(text).split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Hoje à meia-noite, no fuso da pessoa. */
export function startOfToday(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** Dias desde 'YYYY-MM-DD' até hoje (0 = hoje, negativo = no futuro). */
export function daysSince(text, now = new Date()) {
  return Math.round((startOfToday(now) - localDate(text)) / 86400000)
}

/** Idioma do app ('pt' | 'en') → tag de data do Intl. */
export function dateTag(locale) {
  return locale === 'en' ? 'en-US' : 'pt-BR'
}

/** Data (Date, instante ISO ou 'YYYY-MM-DD') → "9 de novembro de 2026"; vazia ou inválida → ''. */
export function formatLongDate(value, tag) {
  if (!value) return ''
  const date = value instanceof Date ? value : (/^\d{4}-\d{2}-\d{2}$/.test(value) ? localDate(value) : new Date(value))
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(tag, { day: 'numeric', month: 'long', year: 'numeric' })
}

/** 'YYYY-MM-DD' → "8 de novembro"; o ano só aparece quando não é o atual. */
export function formatDay(text, tag, now = new Date()) {
  const date = localDate(text)
  if (!date) return ''
  return date.toLocaleDateString(tag, { day: 'numeric', month: 'long', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) })
}

/** Os 12 meses no idioma: style 'long' | 'short' | 'narrow' (sem o ponto de "jan."). */
export function monthNames(tag, style = 'long') {
  return Array.from({ length: 12 }, (_, i) =>
    new Date(2000, i, 1).toLocaleDateString(tag, { month: style }).replace('.', ''))
}
