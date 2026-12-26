/** Limite do comentário, o mesmo do servidor (MAX_TEXT em postService.js). */
export const MAX_COMMENT = 1000

// A contagem só aparece quando falta pouco
const NEAR = 100

/** Tamanho que o servidor vai contar (sem os espaços das pontas) e a folga. */
export function commentLimit(text) {
  const length = (text ?? '').trim().length
  return { length, near: length > MAX_COMMENT - NEAR, over: length > MAX_COMMENT }
}
