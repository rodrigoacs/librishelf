/**
 * Plugin do PostCSS: toda regra com `:hover` passa a valer só em aparelho
 * que tem hover de verdade (mouse, trackpad).
 *
 * Na tela de toque o navegador simula o hover no toque e o deixa "grudado"
 * até tocar em outro lugar: o card sobe, a linha fica com o fundo de hover e
 * o botão pisca ao rolar. Em vez de lembrar do @media em cada componente, o
 * build embrulha a regra:
 *
 *   .a:hover, .a:focus-visible { … }
 *   →  .a:focus-visible { … }
 *      @media (hover: hover) { .a:hover { … } }
 *
 * A regra nova entra logo depois da original (a ordem da cascata não muda);
 * o que já está dentro de um @media com `hover` fica como está.
 * https://developer.mozilla.org/en-US/docs/Web/CSS/@media/hover
 * https://github.com/postcss/postcss/blob/main/docs/writing-a-plugin.md
 */
const HOVER = /:hover\b/
const QUERY = '(hover: hover)'

function insideHoverQuery(node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && parent.name === 'media' && /\bhover\b/.test(parent.params)) return true
  }
  return false
}

export default function hoverMedia() {
  return {
    postcssPlugin: 'librishelf-hover-media',
    Rule(rule, { AtRule }) {
      if (!HOVER.test(rule.selector) || insideHoverQuery(rule)) return
      if (rule.parent?.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return

      const hover = rule.selectors.filter(selector => HOVER.test(selector))
      const rest = rule.selectors.filter(selector => !HOVER.test(selector))

      const media = new AtRule({ name: 'media', params: QUERY })
      media.append(rule.clone({ selectors: hover }))
      rule.after(media)

      if (rest.length) rule.selectors = rest
      else rule.remove()
    }
  }
}
hoverMedia.postcss = true
