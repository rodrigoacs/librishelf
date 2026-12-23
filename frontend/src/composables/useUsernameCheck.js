import { onBeforeUnmount, ref, watch } from 'vue'
import api from '../services/api.js'
import { translateApiError } from '../services/fetchClient.js'
import { USERNAME_PATTERN } from '../utils/accountRules.js'

const PAUSE_MS = 400

/**
 * Nome de usuário livre ou não, enquanto a pessoa digita (depois de uma pausa).
 * `free` guarda o nome confirmado; `onRefused(mensagem)` avisa quando não dá.
 * Sem resposta (rede, limite de consultas) não diz nada: o cadastro confere.
 */
export function useUsernameCheck(name, onRefused) {
  const free = ref('')
  let timer = null

  watch(name, value => {
    clearTimeout(timer)
    free.value = ''
    const wanted = value.trim()
    if (USERNAME_PATTERN.test(wanted)) timer = setTimeout(() => check(wanted), PAUSE_MS)
  })

  async function check(wanted) {
    const result = await api.checkUsername(wanted).catch(() => null)
    // A resposta de um nome que já mudou não vale mais
    if (!result || name.value.trim() !== wanted) return
    if (result.available) free.value = wanted
    else onRefused(translateApiError(result.code, result.params, result.error))
  }

  onBeforeUnmount(() => clearTimeout(timer))
  return { free }
}
