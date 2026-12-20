/**
 * Barra "Criar conta grátis" presa embaixo no celular (landing). Aparece
 * quando o botão do herói já passou para cima da tela e some ao chegar no
 * fim da página (o último botão e o rodapé), onde o botão próprio já está
 * à vista. Cada lado é { isIntersecting, top } do IntersectionObserver.
 */
export function stickyCtaVisible({ hero, end }) {
  if (!hero || !end) return false
  const heroPassed = !hero.isIntersecting && hero.top < 0
  const endReached = end.isIntersecting || end.top < 0
  return heroPassed && !endReached
}
