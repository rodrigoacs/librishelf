import { onActivated, onBeforeUnmount, onDeactivated, onMounted } from 'vue'

/**
 * As abas principais ficam na memória (KeepAlive no App.vue): sair delas não
 * desmonta, só guarda. Estes dois ajudantes valem também fora do KeepAlive.
 * https://vuejs.org/guide/built-ins/keep-alive.html
 */

/** Ouvintes globais e afins: `on` com a tela à vista, `off` ao sair dela. */
export function whileOnScreen(on, off) {
  let active = false
  function start() {
    if (active) return
    active = true
    on()
  }
  function stop() {
    if (!active) return
    active = false
    off()
  }
  onMounted(start)
  onActivated(start)
  onDeactivated(stop)
  onBeforeUnmount(stop)
}

/** Voltou para uma tela que estava guardada (a primeira abertura não conta). */
export function onReturn(callback) {
  let away = false
  onDeactivated(() => { away = true })
  onActivated(() => {
    if (!away) return
    away = false
    callback()
  })
}
