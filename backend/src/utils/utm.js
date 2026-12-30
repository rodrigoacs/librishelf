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

/**
 * Atalho ?ref= da landing (links curtos do Instagram): cada valor da lista
 * vira source + medium. Fora da lista, a origem fica 'outro' (o valor digitado
 * não é gravado). Novo link de divulgação = nova linha aqui.
 */
export const REF_SOURCES = Object.freeze({
  'ig-bio': { source: 'instagram', medium: 'bio' },
  'ig-anuncio': { source: 'instagram', medium: 'anuncio' },
  'ig-stories': { source: 'instagram', medium: 'stories' },
  'ig-reels': { source: 'instagram', medium: 'reels' },
  'ig-post': { source: 'instagram', medium: 'post' },
  whatsapp: { source: 'whatsapp', medium: 'compartilhamento' },
  // Links que os próprios leitores compartilham (frontend/src/utils/publicLinks.js)
  'leitor-perfil': { source: 'leitor', medium: 'perfil' },
  'leitor-livro': { source: 'leitor', medium: 'livro' },
  'leitor-resenha': { source: 'leitor', medium: 'resenha' },
  'leitor-convite': { source: 'leitor', medium: 'convite' },
  'leitor-pagina': { source: 'leitor', medium: 'pagina-do-livro' },
  // "Quero ler" sem conta na página de um livro
  'pagina-livro': { source: 'pagina-do-livro', medium: 'convite' },
  'leitor-lista': { source: 'leitor', medium: 'lista' }
})
export const REF_OTHER = Object.freeze({ source: 'outro', medium: null })

/** 'ig-bio' → { source, medium }; outro valor → REF_OTHER; sem ref → null. */
export function refToUtm(ref) {
  if (typeof ref !== 'string' || !ref.trim()) return null
  return REF_SOURCES[ref.trim().toLowerCase()] ?? REF_OTHER
}

/**
 * { source, medium, campaign, content, term } sempre com as 5 chaves (null
 * onde não vale). Com utm_source, os utm_* valem; sem ele, o ref (se houver)
 * define source e medium.
 */
export function sanitizeUtm(raw) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const utm = Object.fromEntries(UTM_FIELDS.map(field => [field, sanitizeUtmValue(input[field])]))
  const fromRef = utm.source ? null : refToUtm(input.ref)
  return fromRef ? { ...utm, ...fromRef } : utm
}
