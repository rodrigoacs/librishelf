/**
 * Origem do cadastro (pacote 63): os parâmetros UTM que o frontend guardou
 * do link de divulgação e manda no POST /auth/register.
 * Valor fora do padrão é descartado em silêncio: a UTM nunca impede o cadastro.
 */
export const UTM_FIELDS = Object.freeze(['source', 'medium', 'campaign', 'content', 'term'])
export const UTM_MAX_LENGTH = 100
const UTM_PATTERN = /^[a-z0-9_-]+$/

/** 'Instagram ' → 'instagram'; vazio, longo demais, outro tipo ou outro caractere → null. */
export function sanitizeUtmValue(value) {
  if (typeof value !== 'string') return null
  const clean = value.trim().toLowerCase()
  if (!clean || clean.length > UTM_MAX_LENGTH || !UTM_PATTERN.test(clean)) return null
  return clean
}

/** { source, medium, campaign, content, term } sempre com as 5 chaves (null onde não vale). */
export function sanitizeUtm(raw) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return Object.fromEntries(UTM_FIELDS.map(field => [field, sanitizeUtmValue(input[field])]))
}
