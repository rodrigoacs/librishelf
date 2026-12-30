/**
 * Compartilhar um link ou só um texto (sem `url`): no celular abre a folha de
 * compartilhar do sistema (WhatsApp, Telegram…); no computador copia para a
 * área de transferência (`copy`; sem ele, o link ou o texto).
 * → 'shared' | 'copied' | 'cancelled' | 'failed'
 *   https://developer.mozilla.org/docs/Web/API/Navigator/share
 */
export async function shareLink({ title, text, url, copy = url || text }) {
  const data = Object.fromEntries(Object.entries({ title, text, url }).filter(([, value]) => value))
  if (import.meta.env.MODE === 'app') return (await import('../services/native/files.js')).shareUrl(data).catch(() => 'failed')
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  if (touch && navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data)
      return 'shared'
    } catch (error) {
      // Fechou a folha sem escolher: não é erro
      if (error?.name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(copy)
    return 'copied'
  } catch {
    return 'failed'
  }
}
