/**
 * Origem do cadastro (pacote 63): os parâmetros UTM do link de divulgação
 * (ex.: ?utm_source=instagram&utm_medium=paid&utm_campaign=boost-dez26).
 * O router guarda no localStorage por 30 dias (a pessoa clica hoje e se
 * cadastra depois), first-touch: a primeira campanha vale até vencer. O
 * cadastro manda junto e apaga. Quem valida o formato é a API
 * (backend/src/utils/utm.js); aqui só se guarda e repassa.
 *
 * Atalho ?ref= (links curtos do Instagram, ex.: ?ref=ig-bio): só nas rotas
 * com meta.acceptsRef (landing, cadastro, login, páginas públicas), porque o retorno do
 * pagamento usa ?ref= para outra coisa (PlanReturn.vue). Vai guardado junto,
 * como utm.ref; a API traduz para source + medium pela lista permitida
 * (backend/src/utils/utm.js → REF_SOURCES).
 *
 * `storage` pode ser uma função: ler window.localStorage já pode lançar erro
 * (navegador que bloqueia). Erro de armazenamento nunca sobe: sem UTM e pronto.
 */
export const UTM_KEYS = Object.freeze(['source', 'medium', 'campaign', 'content', 'term'])
export const UTM_STORAGE_KEY = 'librishelf.utm'
export const UTM_TTL_MS = 30 * 24 * 60 * 60 * 1000
const MAX_LENGTH = 200 // só para não guardar lixo enorme; a API corta em 100

const REF_KEY = 'ref'
const param = key => (key === REF_KEY ? REF_KEY : `utm_${key}`)
const keysOf = withRef => (withRef ? [...UTM_KEYS, REF_KEY] : UTM_KEYS)
const defaultStorage = () => window.localStorage
const resolve = storage => (typeof storage === 'function' ? storage() : storage)

/** Query do Vue Router → { source, …, ref? } só com os valores presentes; null sem nenhum. */
export function pickUtm(query = {}, { withRef = false } = {}) {
  const utm = {}
  for (const key of keysOf(withRef)) {
    let value = query[param(key)]
    if (Array.isArray(value)) value = value[0]
    if (typeof value === 'string' && value.trim()) utm[key] = value.trim().slice(0, MAX_LENGTH)
  }
  return Object.keys(utm).length ? utm : null
}

/** true se a query tem algum utm_* (ou ref, com withRef), mesmo vazio: a URL precisa ser limpa. */
export function hasUtmParams(query = {}, { withRef = false } = {}) {
  return keysOf(withRef).some(key => param(key) in query)
}

/** A query sem os utm_* (e sem o ref, com withRef); o resto fica como estava. */
export function stripUtm(query = {}, { withRef = false } = {}) {
  const names = keysOf(withRef).map(param)
  return Object.fromEntries(Object.entries(query).filter(([name]) => !names.includes(name)))
}

/** A UTM guardada e ainda válida, ou null (vencida, malformada ou sem storage). */
export function readUtm(storage = defaultStorage, now = Date.now()) {
  try {
    const saved = JSON.parse(resolve(storage).getItem(UTM_STORAGE_KEY))
    if (!saved || typeof saved.expiresAt !== 'number' || saved.expiresAt <= now) return null
    return saved.utm && typeof saved.utm === 'object' ? saved.utm : null
  } catch {
    return null
  }
}

/** Guarda a UTM só se não houver outra válida (first-touch). true se gravou. */
export function saveFirstTouch(utm, storage = defaultStorage, now = Date.now()) {
  if (!utm) return false
  try {
    if (readUtm(storage, now)) return false
    resolve(storage).setItem(UTM_STORAGE_KEY, JSON.stringify({ utm, expiresAt: now + UTM_TTL_MS }))
    return true
  } catch {
    return false
  }
}

/** Depois do cadastro: a campanha já foi para a conta. */
export function clearUtm(storage = defaultStorage) {
  try {
    resolve(storage).removeItem(UTM_STORAGE_KEY)
  } catch {
    // sem storage, nada a apagar
  }
}

/**
 * Para o router: guarda (first-touch) e devolve o destino sem os utm_*, ou
 * null quando a URL não tem nenhum (segue a navegação como está).
 */
export function captureUtm(to, storage = defaultStorage, now = Date.now()) {
  const options = { withRef: Boolean(to.meta?.acceptsRef) }
  if (!hasUtmParams(to.query, options)) return null
  saveFirstTouch(pickUtm(to.query, options), storage, now)
  return { path: to.path, query: stripUtm(to.query, options), hash: to.hash, replace: true }
}
