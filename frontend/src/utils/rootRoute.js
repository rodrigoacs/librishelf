import { IS_APP } from '../config/app.js'
import { needsOnboarding } from './onboarding.js'

/**
 * A rota / tem dois donos: sem sessão é a landing (visitante, anúncio do
 * Instagram); com sessão é o Início. Conta nova com o e-mail confirmado vai
 * aos primeiros passos (pacote 42). → 'landing' | 'onboarding' | 'home'
 */
export function rootView(user) {
  if (!user) return 'landing'
  return needsOnboarding(user) ? 'onboarding' : 'home'
}

/** Para o router.beforeEach: o que fazer com a navegação para /. */
export function rootRedirect(user, { app = IS_APP } = {}) {
  // No app quem não entrou vai direto ao login: a landing é divulgação do site
  if (app && !user) return { name: 'login' }
  return rootView(user) === 'onboarding' ? { name: 'onboarding' } : true
}
