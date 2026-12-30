import { useI18n } from 'vue-i18n'
import { useToast } from '../services/toast.js'
import { inviteLink } from '../utils/publicLinks.js'
import { shareLink } from '../utils/share.js'

/**
 * Convida os amigos para o Librishelf com uma mensagem pronta. A foto do app é
 * a prévia do link (og-image.png), montada pelo WhatsApp e pelos outros: anexar
 * a imagem faria o iPhone mandar só ela ou só o texto.
 *   https://bugs.webkit.org/show_bug.cgi?id=251500
 *   https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/
 */
export function useInvite() {
  const { t } = useI18n()
  const toast = useToast()

  return async function invite() {
    const text = t('invite.text')
    const url = inviteLink()
    const result = await shareLink({ title: 'Librishelf', text, url, copy: `${text}\n${url}` })
    if (result === 'copied') toast.add({ severity: 'success', detail: t('invite.copied'), life: 5000 })
    if (result === 'failed') toast.add({ severity: 'info', summary: t('lists.copyThis'), detail: url, life: 8000 })
  }
}
