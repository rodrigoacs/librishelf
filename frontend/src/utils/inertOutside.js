/**
 * Deixa inerte tudo dentro de `root` menos os elementos de `keep` (e o
 * caminho até eles): o que um <dialog> modal faz sozinho, para quando a tela
 * cheia do celular abre sem ser modal e a barra de abas continua tocável.
 * Marca só irmãos fora do caminho; o que já estava inerte fica como está.
 * Devolve a função que desfaz.
 * https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/inert
 */
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'META'])

export function inertOutside(root, keep) {
  const kept = keep.filter(Boolean)
  const marked = []
  const onPath = el => kept.some(target => el === target || el.contains(target))

  function walk(parent) {
    for (const child of [...parent.children]) {
      if (kept.includes(child) || SKIP.has(child.tagName)) continue
      if (onPath(child)) walk(child)
      else if (!child.inert) {
        child.inert = true
        marked.push(child)
      }
    }
  }

  walk(root)
  return () => {
    for (const el of marked) el.inert = false
  }
}
