import { onBeforeUnmount } from 'vue'
import { GESTURE, velocityFrom } from '../utils/motion.js'

/**
 * Arrastar num eixo, para folha, gaveta e puxar para atualizar. Não decide
 * nada sozinho: avisa start/move/end com a distância no eixo e a velocidade
 * ao soltar (px/ms); quem usa decide com shouldComplete() (utils/motion.js).
 *
 *   const drag = useDrag({ axis: 'y', canStart, onStart, onMove, onEnd })
 *   drag.bind(el)  // ou @pointerdown="drag.onPointerDown"; bindTouch(el) abaixo
 *
 * canStart(event) → false ignora o toque (ex.: só da borda, só no topo da lista).
 * Só começa depois de GESTURE.slop px no eixo certo: um toque continua clique
 * e um movimento no outro eixo (rolar) desiste do gesto. forwardOnly: só
 * começa para baixo/direita; para o outro lado desiste (a rolagem segue).
 *
 * Duas entradas:
 *   - onPointerDown: em alça/cabeçalho com touch-action: none.
 *   - bindTouch(el): em área que também rola (touch-action: pan-y), como a
 *     folha da Conta. Ali o navegador assume o arrasto vertical e manda
 *     pointercancel, então o gesto vai por Touch Events, com o touchmove
 *     não passivo: preventDefault() nele é o que impede a rolagem
 *     (https://developer.mozilla.org/docs/Web/API/Touch_events/Using_Touch_Events
 *     e https://w3c.github.io/pointerevents/#the-touch-action-css-property).
 */
export function useDrag({ axis = 'y', forwardOnly = false, canStart = () => true, onStart, onMove, onEnd } = {}) {
  let state = null

  const point = p => (axis === 'y' ? p.clientY : p.clientX)
  const cross = p => (axis === 'y' ? p.clientX : p.clientY)

  function begin(event, p, id, release) {
    state = { id, start: point(p), startCross: cross(p), downAt: event.timeStamp, active: false, samples: [], target: event.currentTarget, release }
  }

  function cleanup() {
    state?.release()
    state = null
  }

  // p: o ponto (PointerEvent ou Touch); devolve se o gesto está ativo
  function move(event, p) {
    const delta = point(p) - state.start
    if (!state.active) {
      const off = Math.abs(cross(p) - state.startCross)
      if (off > GESTURE.slop && off > Math.abs(delta)) return cleanup()
      if (forwardOnly && delta < 0 && Math.abs(delta) >= GESTURE.slop) return cleanup()
      // Para a frente, já dentro da folga: o primeiro touchmove não cancelado
      // deixa o navegador começar o elástico e os seguintes não cancelam mais
      if (forwardOnly && delta > 0 && delta >= off && event.cancelable) event.preventDefault()
      if (Math.abs(delta) < GESTURE.slop) return
      state.active = true
      // A distância conta a partir da folga, não do primeiro movimento: um
      // puxão rápido pode chegar inteiro num quadro só (o navegador junta os
      // movimentos) e, recomeçando do zero aqui, viraria "não andou nada".
      // A amostra do toque inicial dá a velocidade desde o começo do gesto.
      state.start += Math.sign(delta) * GESTURE.slop
      state.samples.push({ t: state.downAt, v: -Math.sign(delta) * GESTURE.slop })
      if (event.pointerId !== undefined) {
        try { state.target?.setPointerCapture?.(event.pointerId) } catch { /* já solto */ }
      }
      onStart?.(event)
    }
    const distance = point(p) - state.start
    state.samples.push({ t: event.timeStamp, v: distance })
    if (state.samples.length > 12) state.samples.shift()
    if (event.cancelable) event.preventDefault()
    onMove?.(distance, event)
  }

  function finish(cancelled) {
    const { active, samples } = state
    const distance = samples.length ? samples[samples.length - 1].v : 0
    const velocity = velocityFrom(samples)
    cleanup()
    if (active) onEnd?.({ distance, velocity, cancelled })
  }

  // Pointer Events
  function onPointerMove(event) {
    if (state?.id === event.pointerId) move(event, event)
  }
  function onPointerUp(event) {
    if (state?.id === event.pointerId) finish(false)
  }
  function onPointerCancel(event) {
    if (state?.id === event.pointerId) finish(true)
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (state || !canStart(event)) return
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
    begin(event, event, event.pointerId, () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
    })
  }

  // Touch Events (o toque segue no elemento onde começou, mesmo saindo dele)
  const touchOf = event => [...event.changedTouches].find(touch => touch.identifier === state?.id)

  function onTouchMove(event) {
    const touch = state && touchOf(event)
    if (touch) move(event, touch)
  }
  function onTouchEnd(event) {
    if (state && touchOf(event)) finish(event.type === 'touchcancel')
  }

  function onTouchStart(event) {
    if (state || event.touches.length !== 1 || !canStart(event)) return
    begin(event, event.touches[0], event.touches[0].identifier, () => {})
  }

  // Ouvintes fixos no elemento: o touchmove precisa estar lá, não passivo,
  // desde o começo do toque para o preventDefault() valer
  function bindTouch(el) {
    if (!el) return () => {}
    const blocking = { passive: false }
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, blocking)
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    return () => {
      el.removeEventListener('touchstart', onTouchStart, { passive: true })
      el.removeEventListener('touchmove', onTouchMove, blocking)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }

  function bind(el) {
    el?.addEventListener('pointerdown', onPointerDown)
    return () => el?.removeEventListener('pointerdown', onPointerDown)
  }

  onBeforeUnmount(cleanup)

  return { onPointerDown, bind, bindTouch, isDragging: () => Boolean(state?.active) }
}
