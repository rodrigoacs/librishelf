import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import api from '../services/api.js'
import { asIsbn, isPartialIsbn } from '../utils/isbn.js'

const DEBOUNCE_MS = 600
const MIN_CHARS = 3

/**
 * Achar um livro no Open Library (pelo servidor) por um campo só: título,
 * autor ou ISBN. Espera a pessoa parar de digitar; searchNow() busca na hora.
 *
 * picked: o resultado escolhido, no formato da API ({ title, authors,
 * publisher, pubDate, isbn13, coverId, ownedBookId… }). O ISBN só tem um
 * resultado, que já vem escolhido. Mudar a busca desfaz a escolha.
 */
export function useBookLookup() {
  const { t, locale } = useI18n()

  const query = ref('')
  const results = ref([])
  const picked = ref(null)
  const loading = ref(false)
  const state = ref('idle') // idle | done | empty | missing | invalid | error
  const errorText = ref('')
  const lastQuery = ref('')

  let debounceTimer = null
  let controller = null
  let nextVia

  const isbn = computed(() => asIsbn(query.value))

  const message = computed(() => {
    if (state.value === 'empty') return t('bookSearch.empty', { q: lastQuery.value })
    if (state.value === 'missing') return t('isbn.not_found')
    if (state.value === 'invalid') return t('isbn.invalid')
    if (state.value === 'error') return errorText.value
    return ''
  })

  const normalized = text => text.replace(/\s+/g, ' ').trim()

  function clearResults() {
    controller?.abort()
    loading.value = false
    results.value = []
    picked.value = null
    state.value = 'idle'
    lastQuery.value = ''
  }

  async function fetchResults(text, signal, via) {
    if (!asIsbn(text)) return (await api.searchBooks(text, locale.value, { signal })).results || []
    return [await api.lookupIsbn(asIsbn(text), via, { signal })]
  }

  async function search(via) {
    const text = normalized(query.value)
    if (text.length < MIN_CHARS || isPartialIsbn(text)) return
    if (text === lastQuery.value && state.value !== 'error') return

    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    loading.value = true
    lastQuery.value = text
    picked.value = null
    try {
      const found = await fetchResults(text, signal, via)
      if (signal.aborted) return
      results.value = found
      state.value = found.length ? 'done' : 'empty'
      if (asIsbn(text) && !found[0].ownedBookId) picked.value = found[0]
    } catch (error) {
      if (signal.aborted) return
      results.value = []
      state.value = asIsbn(text) && error.status === 404 ? 'missing' : asIsbn(text) && error.status === 400 ? 'invalid' : 'error'
      errorText.value = error.status === 429 ? error.message : t('bookSearch.error')
    } finally {
      if (!signal.aborted) loading.value = false
    }
  }

  function searchNow() {
    clearTimeout(debounceTimer)
    const via = nextVia
    nextVia = undefined
    search(via)
  }

  watch(query, value => {
    clearTimeout(debounceTimer)
    if (normalized(value).length < MIN_CHARS || isPartialIsbn(value)) {
      clearResults()
      return
    }
    if (normalized(value) !== lastQuery.value) picked.value = null
    // ISBN completo não precisa esperar a próxima tecla
    if (asIsbn(value)) searchNow()
    else debounceTimer = setTimeout(search, DEBOUNCE_MS)
  })

  // 'scan': o servidor só conta, para saber se o leitor é usado
  function onScanned(code) {
    if (asIsbn(query.value) === code) return
    nextVia = 'scan'
    query.value = code
  }

  onBeforeUnmount(() => {
    clearTimeout(debounceTimer)
    controller?.abort()
  })

  return { query, isbn, results, picked, loading, state, message, searchNow, onScanned }
}
