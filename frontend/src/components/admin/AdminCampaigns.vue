<template>
  <div class="campaigns">
    <p class="intro">{{ t('admin.campaigns.intro', { n: minBooks }) }}</p>

    <div class="toolbar">
      <AdminFilters
        :model-value="days"
        :options="PERIODS.map(value => ({ value, label: t('admin.campaigns.period', { n: Number(value) }) }))"
        :label="t('admin.campaigns.periodLabel')"
        @update:model-value="setDays"
      />
    </div>

    <AppSkeleton
      v-if="loading"
      height="240px"
    />
    <EmptyState
      v-else-if="failed"
      variant="error"
      compact
      :level="3"
      :title="t('common.loadErrorTitle')"
      @action="load"
    />
    <p
      v-else-if="data.rows.length === 0"
      class="empty-note"
    >{{ t('admin.campaigns.empty') }}</p>

    <section
      v-else
      class="card"
      aria-labelledby="admin-campaigns-title"
    >
      <h2
        id="admin-campaigns-title"
        class="section-title"
      >{{ t('admin.campaigns.title') }}</h2>
      <p class="hint">{{ t('admin.campaigns.hint', { n: data.days }) }}</p>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">{{ t('admin.campaigns.origin') }}</th>
              <th
                v-for="column in COLUMNS"
                :key="column"
                scope="col"
                class="num"
              >{{ t(`admin.campaigns.columns.${column}`, { n: data.minBooks }) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in data.rows"
              :key="`${row.source}|${row.medium}|${row.campaign}`"
            >
              <th
                scope="row"
                :class="{ muted: !row.source }"
              >{{ originLabel(row) }}</th>
              <td
                v-for="column in COLUMNS"
                :key="column"
                class="num"
              >{{ formatNumber(row[column], locale) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{{ t('admin.campaigns.total') }}</th>
              <td
                v-for="column in COLUMNS"
                :key="column"
                class="num"
              >{{ formatNumber(data.totals[column], locale) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>

    <section
      v-if="!loading && !failed && data.daily?.length"
      class="card"
      aria-labelledby="admin-campaigns-daily-title"
    >
      <h2
        id="admin-campaigns-daily-title"
        class="section-title"
      >{{ t('admin.campaigns.daily') }}</h2>
      <p class="hint">{{ t('admin.campaigns.dailyHint') }}</p>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">{{ t('admin.campaigns.day') }}</th>
              <th scope="col">{{ t('admin.campaigns.origin') }}</th>
              <th
                v-for="column in DAILY_COLUMNS"
                :key="column"
                scope="col"
                class="num"
              >{{ t(`admin.campaigns.columns.${column}`, { n: data.minBooks }) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in data.daily"
              :key="`${row.day}|${row.source}|${row.medium}`"
            >
              <td class="num day">{{ formatShortDate(row.day) }}</td>
              <th
                scope="row"
                :class="{ muted: !row.source }"
              >{{ originLabel(row) }}</th>
              <td
                v-for="column in DAILY_COLUMNS"
                :key="column"
                class="num"
              >{{ formatNumber(row[column], locale) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppSkeleton from '../ui/AppSkeleton.vue'
import EmptyState from '../ui/EmptyState.vue'
import AdminFilters from './AdminFilters.vue'
import api from '../../services/api.js'
import { LockedError, useAdminCall, formatNumber } from './adminCall.js'
import { useDateTag } from '../../composables/useDateTag.js'
import { localDate } from '../../utils/dates.js'

/**
 * Campanhas (pacote 63): cadastros por origem (utm source + medium +
 * campaign do link de divulgação), com o funil até o Pro. A origem é gravada
 * no cadastro (utils/utm.js); sem UTM = "Sem campanha".
 */
const { t, locale } = useI18n()
const call = useAdminCall()
const dateTag = useDateTag()

const PERIODS = ['7', '30', '90', '365']
const COLUMNS = ['signups', 'verified', 'reached_books', 'paid']
// Por dia: cadastro, e-mail confirmado e 10 livros (o Pro fica só no total)
const DAILY_COLUMNS = ['signups', 'verified', 'reached_books']

const days = ref('30')
const data = ref(null)
const loading = ref(true)
const failed = ref(false)
const minBooks = computed(() => data.value?.minBooks ?? 10)

/** 'instagram · paid · boost-dez26'; parte vazia vira "–". Na tabela por dia não há campaign. */
function originLabel(row) {
  if (!row.source) return t('admin.campaigns.none')
  const parts = 'campaign' in row ? [row.source, row.medium, row.campaign] : [row.source, row.medium]
  return parts.map(part => part || '–').join(' · ')
}

/** '2026-12-19' → '19/12' (pt) ou '12/19' (en), sem passar por UTC. */
const formatShortDate = day => localDate(day).toLocaleDateString(dateTag.value, { day: '2-digit', month: '2-digit' })

async function load() {
  loading.value = true
  failed.value = false
  try {
    data.value = await call(() => api.adminCampaigns(Number(days.value)))
  } catch (error) {
    if (!(error instanceof LockedError)) failed.value = true
  } finally {
    loading.value = false
  }
}

function setDays(value) {
  days.value = value
  load()
}

onMounted(load)
</script>

<style scoped>
.campaigns {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.intro,
.hint {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.intro {
  margin: 0;
}

.hint {
  margin: var(--space-1) 0 var(--space-4);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.empty-note {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--fs-sm);
}

.card {
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
  padding: var(--card-pad);
}

h2 {
  margin: 0;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-sm);
}

th,
td {
  text-align: left;
  padding: var(--space-2);
  border-bottom: 1px solid var(--border-color);
  color: var(--text-primary);
  font-weight: 400;
}

tbody th {
  font-family: var(--font-mono);
  overflow-wrap: anywhere;
}

tbody th.muted {
  font-family: inherit;
  color: var(--text-secondary);
}

tfoot th,
tfoot td {
  font-weight: 600;
  border-bottom: none;
}

.num.day {
  text-align: left;
}

.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
