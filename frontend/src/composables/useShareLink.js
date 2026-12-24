import { useI18n } from 'vue-i18n'
import { useToast } from '../services/toast.js'
import { shareLink } from '../utils/share.js'

/** Compartilha (ou copia) um link e avisa o que aconteceu. */
export function useShareLink() {
  const { t } = useI18n()
  const toast = useToast()

  return async function share({ title, text, url }) {
    const result = await shareLink({ title, text, url })
    if (result === 'copied') toast.add({ severity: 'success', summary: t('lists.linkCopied'), detail: url, life: 3500 })
    else if (result === 'failed') toast.add({ severity: 'info', summary: t('lists.copyThis'), detail: url, life: 8000 })
    return result
  }
}
