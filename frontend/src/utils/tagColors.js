/**
 * Cores do app derivadas de um nome, sempre a mesma para o mesmo nome.
 *
 * Usado em categorias, autores, editoras, leitores, capas geradas e anos:
 * "Fantasia" é sempre da mesma cor na lista, no livro, no filtro e na página
 * pública, em qualquer ordem e com qualquer filtro.
 *
 * Em listas, use `colorsFor`: com só 6 cores, cinco nomes sorteados repetem
 * cor 91% das vezes. Lá cada nome tenta a própria cor e, se ela já saiu na
 * lista, pega a próxima livre.
 */
export const TAG_COLOR_NAMES = ['red', 'green', 'blue', 'purple', 'yellow', 'orange']

const COUNT = TAG_COLOR_NAMES.length

// FNV-1a de 32 bits. O antigo (hash * 31 + c) deixava resto 1 por 6, então a
// cor de um nome curto era só a soma das letras: nomes parecidos colidiam.
function hashIndex(name) {
  let hash = 0x811c9dc5
  for (const char of String(name)) {
    hash ^= char.codePointAt(0)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) % COUNT
}

export function tagColorName(name = '') {
  return TAG_COLOR_NAMES[hashIndex(name)]
}

const cssVar = colorName => `var(--${colorName})`

/** Valor CSS pronto para usar em style: var(--red), var(--blue)... */
export function tagColor(name) {
  return cssVar(tagColorName(name))
}

/** Mesmo que tagColor, para qualquer nome (autor, leitor, título, ano). */
export const colorFor = tagColor

/**
 * Cores de uma lista, na ordem em que ela aparece: Map nome → var(--cor).
 *
 * Cada nome fica com a própria cor (a de `tagColor`) se ela ainda não saiu;
 * senão, com a próxima livre. Até 6 nomes, nenhuma cor repete. Depois disso
 * as cores começam outra rodada, mas dois vizinhos nunca saem iguais. Nome
 * repetido na lista ganha a mesma cor.
 */
export function colorsFor(names = []) {
  const colors = new Map()
  let used = new Set()
  let last = -1
  for (const raw of names) {
    const name = String(raw ?? '')
    if (colors.has(name)) continue
    if (used.size === COUNT) used = new Set([last])
    let index = hashIndex(name)
    while (used.has(index)) index = (index + 1) % COUNT
    used.add(index)
    last = index
    colors.set(name, cssVar(TAG_COLOR_NAMES[index]))
  }
  return colors
}
