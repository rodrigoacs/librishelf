/**
 * Leitura offline no app das lojas, onde não há service worker: a última
 * resposta de cada GET fica no IndexedDB. Falha daqui nunca atrapalha a tela.
 *   https://developer.mozilla.org/docs/Web/API/IndexedDB_API
 */
const STORE = 'responses'
const MAX_ITEMS = 250

let opening = null

const done = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

function open() {
  if (!opening) {
    const request = indexedDB.open('librishelf-offline', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'url' }).createIndex('at', 'at')
    opening = done(request)
    opening.catch(() => { opening = null })
  }
  return opening
}

const store = async mode => (await open()).transaction(STORE, mode).objectStore(STORE)

export async function saveResponse(url, body) {
  try {
    const items = await store('readwrite')
    items.put({ url, body, at: Date.now() })
    const excess = await done(items.count()) - MAX_ITEMS
    if (excess <= 0) return
    const oldest = await done(items.index('at').getAllKeys(null, excess))
    oldest.forEach(key => items.delete(key))
  } catch {
    // Sem espaço ou sem IndexedDB: a tela só não abre offline
  }
}

/** → corpo guardado, ou undefined */
export async function readResponse(url) {
  try {
    return (await done((await store('readonly')).get(url)))?.body
  } catch {
    return undefined
  }
}

export async function clearResponses() {
  try {
    await done((await store('readwrite')).clear())
  } catch {
    // Nada guardado
  }
}
