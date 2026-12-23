<template>
  <div class="page lists-page">
    <PageHeader
      :title="t('lists.title')"
      :back="{ name: 'library' }"
      :back-label="t('menu.library')"
      divider
    >
      <template
        v-if="!loading && lists.length"
        #after-title
      >
        <span class="count-badge">{{ t('lists.total', { n: lists.length }, lists.length) }}</span>
      </template>
      <template
        v-if="lists.length"
        #actions
      >
        <PageAction
          :label="t('lists.new')"
          icon="pi pi-plus"
          :disabled="isOffline"
          @click="formOpen = true"
        />
      </template>
    </PageHeader>
    <div class="lists-content">

      <div
        v-if="loading"
        class="loading-grid"
        aria-busy="true"
        :aria-label="t('common.loading')"
      >
        <AppSkeleton
          v-for="n in 3"
          :key="n"
          height="7.5rem"
          border-radius="var(--card-radius)"
        />
      </div>

      <EmptyState
        v-else-if="loadError"
        variant="error"
        :title="t('lists.loadFailed')"
        @action="load"
      />

      <EmptyState
        v-else-if="!lists.length"
        icon="pi pi-list"
        :title="t('lists.emptyTitle')"
        :text="t('lists.emptyText')"
        :action-label="t('lists.createFirst')"
        action-icon="pi pi-plus"
        :action-disabled="isOffline"
        @action="formOpen = true"
      />

      <ListGrid
        v-else
        :lists="lists"
        :link-of="list => ({ name: 'list', params: { id: list.id } })"
        show-visibility
      />
      <ListStarters
        v-if="!loading && !loadError"
        :lists="lists"
        @created="onStarted"
      />
    </div>

    <ListFormDialog
      v-model:visible="formOpen"
      @saved="onCreated"
    />
  </div>
</template>

<script setup>
import PageHeader from '../components/ui/PageHeader.vue'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageAction from '../components/ui/PageAction.vue'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import ListGrid from '../components/list/ListGrid.vue'
import ListStarters from '../components/list/ListStarters.vue'
import ListFormDialog from '../components/list/ListFormDialog.vue'
import api from '../services/api.js'
import { isOffline } from '../services/network.js'

/** Minhas listas ("Melhores de 2026", "Para as férias"…). */
const { t } = useI18n()
const router = useRouter()

const lists = ref([])
const loading = ref(true)
const loadError = ref(false)
const formOpen = ref(false)

async function load() {
  loading.value = true
  loadError.value = false
  try {
    lists.value = (await api.getLists()).lists
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function onCreated(list) {
  router.push({ name: 'list', params: { id: list.id }, query: { added: 'new' } })
}

// Já vem com os livros: abre a lista, sem a janela de adicionar
function onStarted(list) {
  router.push({ name: 'list', params: { id: list.id } })
}

onMounted(load)
</script>

<style scoped>
.lists-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.loading-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
  gap: var(--space-4);
}
</style>
