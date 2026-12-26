import { useI18n } from 'vue-i18n'
import { PRO_ACCENTS } from './useTheme.js'

/** Nome da cor de destaque com a primeira maiúscula: "azul" → "Azul" (no texto corrido ele fica minúsculo). */
export function useColorName() {
  const { t } = useI18n()
  return color => {
    const name = t(PRO_ACCENTS.includes(color) ? `personalization.accent.options.${color}` : `theme.colors.${color}`)
    return name.charAt(0).toLocaleUpperCase() + name.slice(1)
  }
}
