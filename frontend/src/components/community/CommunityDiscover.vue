<template>
  <SearchField
    id="discover-search"
    v-model="query"
    :label="t('discover.search_label')"
    :placeholder="t('discover.search_ph')"
    maxlength="50"
    @input="search"
  />
  <p class="hint">
    {{ query.trim() ? t('discover.results_hint') : t('discover.suggest_hint') }}
    <template v-if="!user?.showInCommunity">
      <router-link :to="{ name: 'settings', query: { section: 'public' } }">{{ t('discover.join') }}</router-link>
    </template>
  </p>

  <ReaderRows
    :people="readers"
    :skeleton="loading && readers.length === 0"
    :error="error"
    :empty-icon="query.trim() ? 'pi pi-search' : 'pi pi-users'"
    :empty-title="query.trim() ? t('discover.none_found') : t('discover.none_yet')"
    @retry="load"
    @followed="emit('followed')"
  />
</template>

<script setup>
// Aba "Encontrar leitores": sugestões e busca por nome. Carrega na primeira
// vez que a aba abre; avisa o pai ao seguir alguém (as abas de conexões mudam).
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentUser as user } from '../../services/session.js'
import api from '../../services/api.js'
import SearchField from '../ui/SearchField.vue'
import ReaderRows from './ReaderRows.vue'

const props = defineProps({
  active: { type: Boolean, default: false }
})

const emit = defineEmits(['followed'])

const { t } = useI18n()

const query = ref('')
const readers = ref([])
const loading = ref(false)
const error = ref(false)
let loaded = false
let searchTimer = null
let searchRequest = 0

async function load() {
  const current = ++searchRequest
  loading.value = true
  error.value = false
  try {
    const result = await api.findReaders(query.value.trim())
    if (current === searchRequest) readers.value = result
  } catch {
    // Falha não é "ninguém encontrado": mostra o erro com "Tentar de novo"
    if (current === searchRequest) {
      readers.value = []
      error.value = true
    }
  } finally {
    if (current === searchRequest) loading.value = false
    loaded = true
  }
}

function search() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(load, 300)
}

watch(() => props.active, active => {
  if (active && !loaded) load()
}, { immediate: true })
</script>

<style scoped>
.hint {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  margin: var(--space-2) 0 var(--space-4);
}
</style>
