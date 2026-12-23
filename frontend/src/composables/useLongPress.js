import { onBeforeUnmount } from 'vue'
import { GESTURE } from '../utils/motion.js'

/**
 * Toque longo, para o menu de atalhos de um cartão. O Safari do iPhone não
 * manda `contextmenu` no toque longo, então a espera é contada aqui; no
 * Android o `contextmenu` do próprio navegador é cancelado para não abrir
 * junto. Mouse e teclado ficam de fora: neles o atalho está à vista.
 *
 *   const press = useLongPress(() => abrir())
 *   <button v-on="press.on" @click="press.consumed() || abrirLivro()">
 *
 * consumed(): o clique que o navegador manda ao soltar o dedo é o fim do
 * toque longo, não um toque comum.
 */
export function useLongPress(onLongPress) {
  let timer = 0
  let start = null
  let fired = false

  function cancel() {
    clearTimeout(timer)
    timer = 0
    start = null
  }

  const on = {
    pointerdown(event) {
      cancel()
      fired = false
      if (event.pointerType === 'mouse') return
      start = { x: event.clientX, y: event.clientY }
      timer = setTimeout(() => {
        cancel()
        fired = true
        onLongPress()
      }, GESTURE.longPress)
    },
    pointermove(event) {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > GESTURE.slop) cancel()
    },
    pointerup: cancel,
    pointercancel: cancel,
    contextmenu(event) {
      if (timer || fired) event.preventDefault()
    }
  }

  function consumed() {
    const was = fired
    fired = false
    return was
  }

  onBeforeUnmount(cancel)
  return { on, consumed }
}
