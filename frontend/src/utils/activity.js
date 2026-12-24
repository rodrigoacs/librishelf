/**
 * Aviso → "@bia curtiu", "@bia e @edu comentaram em", "@bia e mais 3 leitores
 * começaram a seguir você". O título do livro ou da lista vem depois, em
 * destaque, por conta de quem mostra.
 */
const ACTIONS = {
  like: 'activity.like',
  comment: 'activity.comment',
  reply: 'activity.reply',
  follower: 'activity.follower'
}

export function activityText({ kind, people, actors = [] }, t) {
  const [first, second] = actors.map(actor => `@${actor.username}`)
  let who = first ?? ''
  if (people === 2 && second) who = t('activity.two', { first, second })
  else if (people > 2) who = t('activity.many', { first, n: people - 1 })
  return t(ACTIONS[kind], { who }, people)
}
