/** https://librishelf.com/u/ana?x=1 → '/u/ana?x=1'; endereço de outro site → null. */
export function inAppPath(url, host) {
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' || parsed.host !== host) return null
  return `${parsed.pathname}${parsed.search}${parsed.hash}`
}
