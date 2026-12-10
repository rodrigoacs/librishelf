import { GESTURE, MOTION, isPhone, prefersReducedMotion } from '../utils/motion.js'

/**
 * "Afundar ao tocar" no celular: marca [data-pressed] no elemento tocável
 * (o CSS está no fim do main.css). Sai ao soltar, cancelar (o navegador
 * começou a rolar), o dedo andar ou sair do elemento.
 *
 * Espera GESTURE.pressDelay antes de afundar, como o iOS: sem a espera, todo
 * começo de rolagem afundava o card embaixo do dedo e ele voltava logo em
 * seguida (a lista "piscava" ao rolar). Toque rápido, que solta antes da
 * espera, afunda na hora de soltar e volta depois de MOTION.short.
 */
const PRESSABLE = '.btn, .book-card, .app-chip, .nav-item, .pill, .icon-button, [data-press]'

let pressed = null
let candidate = null
let timer = 0
let start = null

function release() {
  clearTimeout(timer)
  timer = 0
  candidate = null
  if (!pressed) return
  pressed.removeAttribute('data-pressed')
  pressed = null
}

function press(target) {
  pressed = target
  target.setAttribute('data-pressed', '')
}

function onDown(event) {
  if (event.pointerType === 'mouse' || !isPhone() || prefersReducedMotion()) return
  const target = event.target.closest?.(PRESSABLE)
  if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return
  release()
  candidate = target
  start = { x: event.clientX, y: event.clientY }
  timer = setTimeout(() => {
    timer = 0
    if (candidate === target) press(target)
  }, GESTURE.pressDelay)
}

function onMove(event) {
  if (!candidate || !start) return
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > GESTURE.slop) release()
}

function onUp() {
  if (timer && candidate) {
    // Toque rápido: afunda agora e volta logo
    const target = candidate
    clearTimeout(timer)
    timer = 0
    candidate = null
    press(target)
    setTimeout(() => { if (pressed === target) release() }, MOTION.short)
    return
  }
  release()
}

export function installPress() {
  if (typeof document === 'undefined') return
  document.addEventListener('pointerdown', onDown, { passive: true })
  document.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerup', onUp, { passive: true })
  for (const type of ['pointercancel', 'dragstart']) document.addEventListener(type, release, { passive: true })
  document.addEventListener('pointerout', event => {
    const current = pressed || candidate
    if (current && event.target === current && !current.contains(event.relatedTarget)) release()
  }, { passive: true })
  window.addEventListener('scroll', release, { passive: true, capture: true })
}
