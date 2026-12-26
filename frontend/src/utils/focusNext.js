import { nextTick } from 'vue'

/**
 * Foco num elemento que a tela ainda vai desenhar ou liberar (o botão que
 * volta, a lista depois de excluir). Recebe a ref do elemento ou do componente.
 * Com a confirmação ainda aberta por cima, o resto está inerte: espera fechar.
 */
export async function focusNext(target) {
  await nextTick()
  const focus = () => (target.value?.$el ?? target.value)?.focus?.({ preventScroll: true })
  focus()
  document.querySelector('dialog.confirm-dialog[open]')?.addEventListener('close', focus, { once: true })
}
