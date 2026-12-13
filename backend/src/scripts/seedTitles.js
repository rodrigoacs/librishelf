/**
 * Peças puras do seed (scripts/seed.js): aleatório reprodutível e títulos
 * fictícios com o adjetivo concordando com o substantivo.
 */

/** Aleatório reprodutível: mesma semente, mesma sequência. */
export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// [masculino, feminino, masculino plural, feminino plural]
const regular = base => [base, `${base.slice(0, -1)}a`, `${base}s`, `${base.slice(0, -1)}as`]
const invariable = (singular, plural) => [singular, singular, plural, plural]

export const ADJ_FORMS = [
  ...['Perdido', 'Silencioso', 'Eterno', 'Esquecido', 'Partido', 'Profundo', 'Antigo', 'Secreto', 'Imperfeito',
    'Dourado', 'Vermelho', 'Inquieto'].map(regular),
  invariable('Invisível', 'Invisíveis'),
  invariable('Selvagem', 'Selvagens'),
  invariable('Distante', 'Distantes')
]

const FORM_INDEX = { '': 0, f: 1, mp: 2, fp: 3 }

/**
 * Preenche um modelo de título. {adj} é masculino singular; {adj:f}, {adj:mp}
 * e {adj:fp} pedem a forma do substantivo ao lado ("A Coroa {adj:f}").
 */
export function fillTitle(template, { pick, places, names, nouns }) {
  return template
    .replace('{place}', () => pick(places))
    .replace('{name}', () => pick(names))
    .replace(/\{adj(?::(f|mp|fp))?\}/, (_, form = '') => pick(ADJ_FORMS)[FORM_INDEX[form]])
    .replace('{noun}', () => pick(nouns))
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const toRoman = n => ROMAN[n - 1] ?? String(n)

/**
 * Título que ainda não saiu, numerado a partir do título-base: "X", "X II",
 * "X III"… Se o base já termina em romano ("Parte II"), "Parte II, vol. 2".
 */
export function uniqueTitle(base, taken) {
  if (!taken.has(base)) return base
  const endsRoman = /\s[IVXLC]+$/.test(base)
  for (let n = 2; ; n++) {
    const title = endsRoman ? `${base}, vol. ${n}` : `${base} ${toRoman(n)}`
    if (!taken.has(title)) return title
  }
}
