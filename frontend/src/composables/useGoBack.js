import { useRoute, useRouter } from 'vue-router'
import { cameFromElsewhere } from '../utils/history.js'

/**
 * Fechar ou voltar: a tela de onde a pessoa veio; aberta por link direto, o
 * Início.
 */
export function useGoBack() {
  const route = useRoute()
  const router = useRouter()
  return () => {
    if (cameFromElsewhere(router.options.history.state.back, route.path)) router.back()
    else router.push({ name: 'home' })
  }
}
