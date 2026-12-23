/**
 * O livro que já está na tela (card da Biblioteca ou do Início) serve para
 * desenhar o livro aberto antes de a API responder? Serve o item das listas
 * do dono, que só não traz a anotação (`notes`); recomendação e página pública
 * mandam menos campos.
 */
export function isFullPreview(item) {
  return Boolean(item) && Array.isArray(item.author_names) && 'isbn' in item && 'read_count' in item
}
