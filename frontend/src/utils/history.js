/**
 * A entrada anterior do histórico (history.state.back do vue-router) é outra
 * tela? A mesma com outra query (?section=, ?status=) não conta.
 */
export function cameFromElsewhere(back, path) {
  return Boolean(back) && back.split(/[?#]/)[0] !== path
}
