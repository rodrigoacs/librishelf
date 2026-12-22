/**
 * Link com target="_blank": no site o navegador abre a aba; no app não há
 * abas, então a página abre por cima. Uso: @click.capture="openTab($event, url)"
 */
export async function openTab(event, url) {
  if (import.meta.env.MODE !== 'app') return
  event.preventDefault()
  const { openOver } = await import('./native/browser.js')
  await openOver(url)
}
