/**
 * Com o que a pessoa está mexendo agora: 'touch', 'keyboard' ou null (não
 * muda). Serve para esconder o anel de foco depois de um toque: o navegador
 * mostra o :focus-visible em foco posto pelo script (menu que abre, folha que
 * fecha e devolve o foco), e no celular isso vira uma borda azul em botão e
 * texto que ninguém pediu.
 *
 * Só Tab e setas contam como teclado: o teclado virtual também manda keydown
 * (letras, Enter), e digitar num campo não deve acender o anel na tela.
 */
const NAV_KEYS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

export function modalityFrom(event) {
  if (event.type === 'pointerdown') {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') return 'touch'
    if (event.pointerType === 'mouse') return 'mouse'
    return null
  }
  if (event.type === 'keydown') return NAV_KEYS.has(event.key) ? 'keyboard' : null
  return null
}
