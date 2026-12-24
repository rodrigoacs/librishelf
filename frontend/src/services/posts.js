import { reactive, ref } from 'vue'
import api from './api.js'

/**
 * Posts da comunidade (resenha, lista, leitura, atualização da leitura) na
 * tela. O mesmo post pode aparecer no feed, no livro e na janela de
 * comentários: as contagens ficam aqui, e curtir num lugar muda em todos.
 *
 * post: { type, id, mine, likeCount, likedByMe, commentCount } (como na API)
 */
const live = reactive(new Map())
const keyOf = post => `${post.type}:${post.id}`

/** O que acabou de chegar da API vale mais do que o que estava na tela. */
export function syncPost(post) {
  live.set(keyOf(post), {
    likeCount: Number(post.likeCount || 0),
    likedByMe: Boolean(post.likedByMe),
    commentCount: Number(post.commentCount || 0)
  })
}

export function countsOf(post) {
  return live.get(keyOf(post)) ?? { likeCount: 0, likedByMe: false, commentCount: 0 }
}

/** Curte ou descurte: muda na hora e volta se der erro (que segue para quem chamou). */
export async function toggleLike(post) {
  const before = { ...countsOf(post) }
  const liked = !before.likedByMe
  live.set(keyOf(post), { ...before, likedByMe: liked, likeCount: before.likeCount + (liked ? 1 : -1) })
  try {
    const { likeCount } = await api.likePost(post, liked)
    live.set(keyOf(post), { ...countsOf(post), likeCount })
  } catch (error) {
    live.set(keyOf(post), before)
    throw error
  }
}

export function setCommentCount(post, commentCount) {
  live.set(keyOf(post), { ...countsOf(post), commentCount })
}

// Janela de comentários (PostSheet, no App.vue): uma só para o app inteiro
export const openedPost = ref(null)

export function openPost({ type, id }) {
  openedPost.value = { type, id }
}

/** "review-12" (link do aviso) → { type, id } ou null. */
export function parsePostRef(value) {
  const match = /^(review|list|read|update)-(\d{1,9})$/.exec(String(value ?? ''))
  return match ? { type: match[1], id: Number(match[2]) } : null
}
