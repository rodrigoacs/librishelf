/**
 * Textos e números da imagem da retrospectiva, já traduzidos: do que a API
 * devolve (GET /dashboard/year/:ano) para o que o drawYearStory desenha.
 *   shown: { titles, ratings, numbers, goal, months, author, tags, today, profile }
 *   format: { number, decimal, monthName, monthShort }
 */
const DAY = 24 * 60 * 60 * 1000
const MAX_TAGS = 3
const MAX_STATS = 3

/** Dias que já contam no ano: até hoje no corrente, o ano todo nos outros. */
export function daysOfYear(year, isCurrentYear, now = new Date()) {
  const end = isCurrentYear ? Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 1) : Date.UTC(year + 1, 0, 1)
  return Math.max(1, Math.round((end - Date.UTC(year, 0, 1)) / DAY))
}

function booksNote({ data, shown, t }) {
  const { goal, totals, previousYear, year } = data
  if (shown.goal) {
    const met = goal.done >= goal.target
    return { note: t(met ? 'year.storyGoalMet' : 'year.storyGoalOpen', { n: goal.target }), check: met }
  }
  const more = totals.readings - previousYear
  // Só quando cresceu, e sobre um ano que existiu
  return previousYear > 0 && more > 0 ? { note: t('year.storyMore', { n: more, year: year - 1 }) } : {}
}

function statsOf({ data, shown, model, t, format, now }) {
  const { totals, year, isCurrentYear } = data
  const average = shown.ratings && totals.averageRating ? format.decimal(totals.averageRating) : ''
  const perDay = totals.pages / daysOfYear(year, isCurrentYear, now)

  const books = { value: format.number(totals.readings), label: t('year.booksRead', totals.readings), ...booksNote({ data, shown, t }) }
  const pages = totals.pages > 0 && {
    value: format.number(totals.pages),
    label: t('year.pages', totals.pages),
    note: perDay >= 1 ? t('year.storyPerDay', { n: format.decimal(perDay) }) : ''
  }
  const rating = average && { value: average, label: t('year.averageRatingShort') }
  const reviews = totals.reviews > 0 && { value: format.number(totals.reviews), label: t('year.storyReviews', totals.reviews) }
  const rereads = totals.rereads > 0 && { value: format.number(totals.rereads), label: t('year.storyRereads', totals.rereads) }

  // No modelo Números o total de livros é o número grande
  if (model === 'numbers') return { hero: books, stats: [pages, rating, reviews, rereads].filter(Boolean).slice(0, MAX_STATS) }
  if (!shown.numbers) return { hero: null, stats: [] }
  const third = reviews ? { ...reviews, note: average ? t('year.storyAverage', { n: average }) : '' } : rating
  return { hero: null, stats: [books, pages, third].filter(Boolean) }
}

export function yearStoryContent({ data, model, shown, books, address, todayLabel, t, format, now = new Date() }) {
  const author = shown.author ? data.authors[0] : null
  const names = shown.tags ? data.tags.slice(0, MAX_TAGS).map(tag => tag.name) : []
  // Sem nenhuma nota na lista, o mês da leitura ocupa o lugar dela
  const rated = books.some(book => book.rating)

  return {
    model,
    title: t('year.storyHeading'),
    year: String(data.year),
    today: shown.today ? todayLabel : '',
    books: books.map(book => ({
      ...book,
      rating: shown.ratings && rated ? book.rating : null,
      when: !rated && book.finishedOn ? format.monthName(Number(book.finishedOn.slice(5, 7))) : ''
    })),
    titles: Boolean(shown.titles),
    ...statsOf({ data, shown, model, t, format, now }),
    goal: shown.goal
      ? {
          label: t('year.storyGoal', { n: format.number(data.goal.target) }),
          value: data.goal.done >= data.goal.target ? t('year.storyGoalDone') : t('year.goalProgress', data.goal),
          ratio: Math.min(1, data.goal.done / data.goal.target),
          check: data.goal.done >= data.goal.target
        }
      : null,
    months: shown.months
      ? { label: t('year.storyMonths'), counts: data.months, letters: data.months.map((_, i) => format.monthShort(i + 1)) }
      : null,
    author: author
      ? { label: t('year.storyTopAuthor'), name: author.name, count: t('year.booksCount', author.count), books: data.authorBooks ?? [] }
      : null,
    tags: names.length ? { label: t('year.tagsTitle'), names } : null,
    address
  }
}
