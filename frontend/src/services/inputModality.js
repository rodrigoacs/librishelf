import { modalityFrom } from '../utils/inputModality.js'

/**
 * Marca no <html> o último jeito de mexer na tela (data-input="touch" ou
 * "keyboard"; mouse tira a marca). O main.css esconde o anel de foco no
 * modo toque; Tab ou seta num teclado de verdade traz o anel de volta.
 */
export function installInputModality() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const update = event => {
    const modality = modalityFrom(event)
    if (modality === 'mouse') delete root.dataset.input
    else if (modality) root.dataset.input = modality
  }
  document.addEventListener('pointerdown', update, { capture: true, passive: true })
  document.addEventListener('keydown', update, { capture: true, passive: true })
}
