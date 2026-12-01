<template>
  <div class="page lists-page">
    <PageHeader
      :title="t('lists.title')"
      :back="{ name: 'library' }"
      :back-label="t('menu.library')"
      :subtitle="t('lists.subtitle')"
      divider
    >
      <template
        v-if="!loading && lists.length"
        #after-title
      >
        <span class="count-badge">{{ t('lists.total', { n: lists.length }, lists.length) }}</span>
      </template>
      <template
        v-if="lists.length && phone"
        #bar
      >
        <GlassButton
          :label="t('lists.new')"
          :disabled="isOffline"
          @click="formOpen = true"
        />
      </template>
      <template
        v-else-if="lists.length"
        #actions
      >
        <AppButton
          :label="t('lists.new')"
          icon="pi pi-plus"
          class="btn-primary"
          :disabled="isOffline"
          @click="formOpen = true"
        />
      </template>
    </PageHeader>
    <div class="lists-content">

      <div
        v-if="loading"
        class="grid"
        aria-busy="true"
        :aria-label="t('common.loading')"
      >
        <AppSkeleton
          v-for="n in 3"
          :key="n"
          height="13rem"
          border-radius="var(--radius-md)"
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

      <ul
        v-else
        class="grid"
      >
        <li
          v-for="list in lists"
          :key="list.id"
        >
          <ListCard
            :list="list"
            :to="{ name: 'list', params: { id: list.id } }"
            show-visibility
          />
        </li>
      </ul>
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
import AppButton from '../components/ui/AppButton.vue'
import GlassButton from '../components/ui/GlassButton.vue'
import { useIsPhone } from '../composables/useIsPhone.js'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import ListCard from '../components/list/ListCard.vue'
import ListFormDialog from '../components/list/ListFormDialog.vue'
import api from '../services/api.js'
import { isOffline } from '../services/network.js'

/** Minhas listas ("Melhores de 2026", "Para as férias"…). */
const { t } = useI18n()
const phone = useIsPhone()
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

onMounted(load)
</script>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.grid > li {
  display: flex;
  min-width: 0;
}

.grid > li > * {
  flex: 1;
}
</style>
