/**
 * Escolhas da imagem da retrospectiva (modelo, fundo, cor, livros e o que
 * aparece). Ficam no aparelho: quem volta à tela encontra a imagem como deixou.
 *   { model, background, accent, content: { chave: bool }, books: { ano: [ids] } }
 * `accent` null = a cor do app; `content` só guarda o que difere do padrão;
 * sem livros escolhidos valem os mais bem avaliados.
 */
export const STORY_MODELS = ['summary', 'covers', 'numbers']
export const STORY_BACKGROUNDS = ['dark', 'light', 'color']
export const STORY_BOOKS = { summary: 5, covers: 9, numbers: 0 }
export const STORY_OPTIONS_KEY = 'librishelf.year-story'

// O que cada modelo sabe mostrar, na ordem da lista de interruptores
const CONTENT = {
  summary: ['titles', 'ratings', 'numbers', 'goal', 'months', 'author', 'tags', 'today', 'profile'],
  covers: ['ratings', 'numbers', 'goal', 'author', 'tags', 'today', 'profile'],
  numbers: ['ratings', 'goal', 'months', 'author', 'tags', 'today', 'profile']
}
const CONTENT_KEYS = CONTENT.summary

const defaultStorage = () => window.localStorage
const resolve = storage => (typeof storage === 'function' ? storage() : storage)
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** O que veio do aparelho (ou nada, ou lixo) → opções completas e válidas. */
export function normalizeStoryOptions(saved, accents = []) {
  const value = isObject(saved) ? saved : {}
  const content = isObject(value.content) ? value.content : {}
  const books = isObject(value.books) ? value.books : {}
  return {
    model: STORY_MODELS.includes(value.model) ? value.model : STORY_MODELS[0],
    background: STORY_BACKGROUNDS.includes(value.background) ? value.background : STORY_BACKGROUNDS[0],
    accent: accents.includes(value.accent) ? value.accent : null,
    content: Object.fromEntries(CONTENT_KEYS.filter(key => typeof content[key] === 'boolean').map(key => [key, content[key]])),
    books: Object.fromEntries(Object.entries(books)
      .filter(([year, ids]) => /^\d{4}$/.test(year) && Array.isArray(ids))
      .map(([year, ids]) => [year, ids.filter(Number.isInteger).slice(0, STORY_BOOKS.covers)]))
  }
}

export function readStoryOptions(accents, storage = defaultStorage) {
  try {
    return normalizeStoryOptions(JSON.parse(resolve(storage).getItem(STORY_OPTIONS_KEY)), accents)
  } catch {
    return normalizeStoryOptions(null, accents)
  }
}

export function saveStoryOptions(options, storage = defaultStorage) {
  try {
    resolve(storage).setItem(STORY_OPTIONS_KEY, JSON.stringify(options))
  } catch {
    // sem storage: vale enquanto a tela estiver aberta
  }
}

/**
 * Interruptores que fazem sentido agora: só o que o modelo mostra e o ano tem.
 * → [{ key, on, byDefault }]
 */
export function storyContentChoices({ model, content = {}, data, hasProfile = false, inSeason = false }) {
  const hasAuthor = data.authors[0]?.count > 1
  const hasTags = data.tags.length > 0
  const numbers = model === 'numbers' || (content.numbers ?? true)

  const available = {
    titles: true,
    ratings: data.totals.rated > 0 && (numbers || (model === 'summary' && (content.titles ?? true))),
    numbers: true,
    goal: Boolean(data.goal) && numbers,
    months: data.totals.readings > 1,
    author: hasAuthor,
    tags: hasTags,
    today: data.isCurrentYear,
    profile: hasProfile
  }
  const defaults = {
    // Meta em aberto só entra se a pessoa quiser mostrar
    goal: Boolean(data.goal) && data.goal.done >= data.goal.target,
    months: model === 'numbers' || !(hasAuthor || hasTags),
    // Na época da retrospectiva o ano já é o assunto; antes dela, a data explica o número
    today: !inSeason
  }
  return CONTENT[model].filter(key => available[key]).map(key => {
    const byDefault = defaults[key] ?? true
    return { key, byDefault, on: content[key] ?? byDefault }
  })
}

/** Liga ou desliga um item; igual ao padrão, deixa de ser uma escolha guardada. */
export function setStoryContent(content, { key, byDefault }, on) {
  const { [key]: _old, ...rest } = content
  return on === byDefault ? rest : { ...rest, [key]: on }
}

/** Livros da imagem: os escolhidos que ainda existem no ano, ou os automáticos. */
export function storyBooks({ ids, books, automatic, max }) {
  const byId = new Map(books.map(book => [book.bookId, book]))
  const picked = (ids ?? []).map(id => byId.get(id)).filter(Boolean)
  return (picked.length ? picked : automatic).slice(0, max)
}

/** Marca ou desmarca um livro; com o limite cheio, um novo não entra. */
export function toggleStoryBook(ids, id, max) {
  if (ids.includes(id)) return ids.filter(item => item !== id)
  return ids.length < max ? [...ids, id] : ids
}

/** Algo além do modelo foi mudado (o que o "Voltar ao padrão" desfaz)? */
export function isStoryCustomized(options, year) {
  return options.background !== STORY_BACKGROUNDS[0] || options.accent !== null ||
    Object.keys(options.content).length > 0 || Boolean(options.books[year]?.length)
}

export function resetStoryOptions(options, year) {
  const { [year]: _ids, ...books } = options.books
  return { ...normalizeStoryOptions(null), model: options.model, books }
}
