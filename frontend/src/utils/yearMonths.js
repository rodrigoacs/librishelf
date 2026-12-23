/**
 * Leituras do ano por mês (12 números) para o cartão do Painel: o maior
 * valor, o melhor mês (null sem leitura ou com empate) e a média, que no ano
 * atual conta só os meses que já começaram.
 */
export function monthSummary(months, year, now = new Date()) {
  const total = months.reduce((sum, count) => sum + count, 0)
  const max = Math.max(0, ...months)
  const best = max > 0 && months.filter(count => count === max).length === 1 ? months.indexOf(max) : null
  const elapsed = year === now.getFullYear() ? now.getMonth() + 1 : 12
  return { total, max, best, average: total / elapsed }
}
