import { computed, ref } from 'vue'
import api from '../services/api.js'
import { currentUser, updateUser } from '../services/session.js'

/** O que "Participar da comunidade" liga de uma vez (cada uma muda sozinha na Conta). */
const PARTS = ['isPublic', 'showInCommunity', 'showActivity']

/** Participar da comunidade: biblioteca pública, aparecer para leitores e ter seguidores. */
export function useJoinCommunity() {
  const joining = ref(false)
  const joined = computed(() => PARTS.every(part => Boolean(currentUser.value?.[part])))

  /** Liga ou desliga as três opções. Erro da API sobe para a tela avisar. */
  async function setJoined(value) {
    joining.value = true
    try {
      const result = await api.setPrivacy(Object.fromEntries(PARTS.map(part => [part, value])))
      updateUser(Object.fromEntries(PARTS.map(part => [part, result[part]])))
    } finally {
      joining.value = false
    }
  }

  return { joined, joining, setJoined }
}
