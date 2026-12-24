import { computed, ref } from 'vue'
import api from './api.js'

/**
 * Pedidos para seguir esperando resposta e avisos novos (selo do menu).
 * Atualiza no máximo uma vez por minuto ao navegar; a tela Comunidade
 * força a atualização depois de aceitar/recusar.
 */
const REFRESH_MS = 60_000

export const pendingRequests = ref(0)
/** Curtidas, comentários e seguidores ainda não vistos (sino da Comunidade). */
export const unreadActivity = ref(0)
/** Selo da aba Comunidade: tudo que espera a pessoa lá. */
export const communityBadge = computed(() => pendingRequests.value + unreadActivity.value)
let checkedAt = 0

export async function refreshPendingRequests({ force = false } = {}) {
  if (!force && Date.now() - checkedAt < REFRESH_MS) return pendingRequests.value
  checkedAt = Date.now()
  try {
    const { count, activity = 0 } = await api.getPendingRequestsCount()
    pendingRequests.value = count
    unreadActivity.value = activity
  } catch {
    // Sem badge não quebra nada.
  }
  return pendingRequests.value
}

export function resetPendingRequests() {
  pendingRequests.value = 0
  unreadActivity.value = 0
  checkedAt = 0
}
