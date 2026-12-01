import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { logout } from '../services/session.js'
import { useToast } from '../services/toast.js'
import { resetPendingRequests } from '../services/social.js'

/**
 * "Sair" (menu lateral e Conta). Mesmo se a chamada falhar, este aparelho
 * sai; o pedido fica guardado e o servidor encerra a sessão quando o app
 * voltar a ter conexão.
 */
export function useLogout() {
  const router = useRouter()
  const { t } = useI18n()
  const toast = useToast()

  return async function signOut() {
    const { serverDone } = await logout()
    resetPendingRequests()
    if (!serverDone) toast.add({ severity: 'warn', detail: t('menu.logoutPending'), life: 10000 })
    router.push('/login')
  }
}
