import { shallowRef } from 'vue'

/**
 * Janelas de compartilhar, uma só de cada para o app inteiro (App.vue).
 *
 * openStory: imagem para stories (StorySheet)
 *   { kind: 'finished', book }                    terminei um livro
 *   { kind: 'review', book, review }              resenha { id, body, hasSpoiler, visibility }
 *   { kind: 'list', list, items }                 lista { id, title, isPublic }
 *   book: { id, title, authors, coverVersion, rating }
 *
 * openFinished: logo depois de "Terminei" (FinishedSheet): nota, resenha e imagem.
 */
export const openedStory = shallowRef(null)
export const finishedBook = shallowRef(null)

export function openStory(story) {
  openedStory.value = story
}

export function openFinished(book) {
  finishedBook.value = book
}
