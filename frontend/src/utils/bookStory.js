/** Livro + resenha (se houver) → o que openStory() espera. */
export function storyOf(book, review = null) {
  return review ? { kind: 'review', book, review } : { kind: 'finished', book }
}
