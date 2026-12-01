/**
 * Escolha de tema do aparelho: Automático (segue o sistema), Claro ou Escuro.
 * Quem já tinha 'light' ou 'dark' salvo continua com a escolha; sem nada
 * salvo (ou valor estranho) vale Automático.
 */
export const THEME_CHOICES = ['auto', 'light', 'dark']

export function normalizeThemeChoice(saved) {
  return THEME_CHOICES.includes(saved) ? saved : 'auto'
}

/** Tema de base que vale: no Automático, o do sistema (prefers-color-scheme). */
export function resolveTheme(choice, systemDark) {
  if (choice === 'light' || choice === 'dark') return choice
  return systemDark ? 'dark' : 'light'
}
