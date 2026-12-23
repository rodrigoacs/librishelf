import { useI18n } from 'vue-i18n'
import api from '../services/api.js'
import { useToast } from '../services/toast.js'
import { createBookData } from '../utils/bookForm.js'
import { toApiDate } from '../utils/dates.js'

/**
 * Cadastrar um livro, pela busca (BookQuickAdd) ou à mão (BookEditForm):
 * livro, status de leitura e o aviso do que deu certo. Erro do cadastro sobe
 * para quem chamou mostrar no lugar certo.
 *
 * createBook({ form, status, statusDate, openLibrary, cover }) → { bookId, … }
 */
export function useCreateBook() {
  const { t } = useI18n()
  const toast = useToast()

  return async function createBook({ form, status, statusDate, openLibrary = null, cover = null }) {
    const date = toApiDate(statusDate) || undefined
    const data = createBookData(form, {
      readDate: status === 'read' ? date || toApiDate(new Date()) : null,
      openLibrary,
      cover
    })
    const result = await api.createBook(data)

    // "Quero ler" e "Lendo" vão por PATCH /library/:id/status (o POST só conhece a data de leitura)
    let statusSaved = true
    if (status === 'want' || status === 'reading') {
      try {
        await api.setReadingStatus(result.bookId, status, status === 'reading' ? date : undefined)
      } catch {
        statusSaved = false
      }
    }

    const expectedCover = cover || data.has('olCoverId')
    if (!statusSaved) {
      toast.add({ severity: 'warn', detail: t('bookForm.statusNotSaved'), life: 6000 })
    } else if (expectedCover && result?.coverSaved === false) {
      toast.add({ severity: 'warn', detail: t('book.cover_not_saved'), life: 6000 })
    } else {
      toast.add({ severity: 'success', detail: t('book.toast_added'), life: 3000 })
    }
    return result
  }
}
