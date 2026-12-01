import { computed, reactive, ref } from 'vue'

/**
 * Estado da navegação: a gaveta do tablet (NavigationMenu, aberta pelo ☰) e a
 * barra de abas do celular (TabBar).
 */

/** Gaveta do menu aberta (tablet) */
export const drawerOpen = ref(false)

// Quem pediu para esconder a barra de abas (seleção em lote, teclado...).
// Some enquanto houver ao menos um pedido.
const hideReasons = reactive(new Set())

export function setTabBarHidden(reason, hidden) {
  if (hidden) hideReasons.add(reason)
  else hideReasons.delete(reason)
}

export const tabBarHidden = computed(() => hideReasons.size > 0)

// Livro criado pelo "+" da barra de abas: as telas abertas recarregam
export const bookCreatedTick = ref(0)

export function notifyBookCreated() {
  bookCreatedTick.value++
}

// Telas cheias abertas sem ser modais por cima da barra de abas (livro aberto
// no celular, AppDialog floating): tocar na aba atual fecha elas primeiro
const floatingCloses = new Set()

/** Registra o "pedir para fechar" de uma tela cheia; devolve o que desregistra. */
export function registerFloating(requestClose) {
  floatingCloses.add(requestClose)
  return () => floatingCloses.delete(requestClose)
}

/** Pede para fechar todas (passa pelo "Descartar alterações?"); true se havia alguma. */
export function closeFloating() {
  if (!floatingCloses.size) return false
  for (const requestClose of [...floatingCloses]) requestClose()
  return true
}
