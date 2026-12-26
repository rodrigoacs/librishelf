/**
 * Token dos links de e-mail (#token=…): o que vem depois do "#" o navegador não
 * manda ao servidor nem no Referer, então não fica em registro de acesso. Os
 * e-mails enviados antes dessa mudança trazem na query.
 */
export function linkToken(route, name = 'token') {
  const value = new URLSearchParams(route.hash.slice(1)).get(name) ?? route.query[name]
  return typeof value === 'string' ? value : ''
}
