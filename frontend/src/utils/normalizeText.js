/** Texto para comparar em buscas na tela: minúsculo e sem acento. */
export function normalizeText(text, locale) {
  return String(text).toLocaleLowerCase(locale).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}
