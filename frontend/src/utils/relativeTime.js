/**
 * "há 2 horas", "há 5 minutos", "ontem" pelo Intl.RelativeTimeFormat, no
 * idioma do app. Até 1 minuto vale "agora"; a partir de 7 dias, a data.
 * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat
 */
const STEPS = [
  ['minute', 60, 60],
  ['hour', 3600, 24],
  ['day', 86400, 7]
]

export function timeAgo(date, { locale, now = new Date() } = {}) {
  const value = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(value.getTime())) return ''
  const seconds = Math.max(0, (now - value) / 1000)
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (seconds < 60) return format.format(0, 'second')
  for (const [unit, size, limit] of STEPS) {
    const amount = Math.floor(seconds / size)
    if (amount < limit) return format.format(-amount, unit)
  }
  return value.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}
