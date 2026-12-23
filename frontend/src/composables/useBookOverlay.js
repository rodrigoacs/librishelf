import { ref, watch } from 'vue'

/**
 * Livro aberto a partir de um item de lista que some quando o livro muda (ex.:
 * "Continuar lendo" depois de Terminei). A lista só recarrega quando o livro
 * fecha; antes disso o item sairia da tela e levaria o livro junto.
 *
 * refresh: avisa a lista. Devolve { dialogOpen, onUpdated }.
 */
export function useBookOverlay(refresh) {
  const dialogOpen = ref(false)
  let changed = false

  function onUpdated() {
    changed = true
  }

  watch(dialogOpen, open => {
    if (open || !changed) return
    changed = false
    refresh()
  })

  return { dialogOpen, onUpdated }
}
