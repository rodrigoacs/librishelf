<template>
  <div class="page dashboard-container">
    <PageHeader
      :title="t('dashboard.title')"
      :subtitle="t('dashboard.subtitle')"
      subtitle-wide
    >
      <template #actions>
        <!-- "2026 ⌄": vidro no título grande do celular, cinza na faixa do largo -->
        <MenuButton
          menu-id="dashboard-year-menu"
          :variant="phone ? 'glass' : 'fill'"
          :label="String(year)"
          :aria-label="`${t('dashboard.yearLabel')}: ${year}`"
          :items="yearItems"
        />
      </template>
    </PageHeader>

    <div
      v-if="loading"
      class="loading-layout"
    >
      <AppSkeleton
        height="150px"
        class="chart-skeleton"
      />
      <KpiGrid loading />
      <div class="charts-grid">
        <AppSkeleton
          height="350px"
          class="chart-skeleton"
        />
        <AppSkeleton
          height="350px"
          class="chart-skeleton"
        />
      </div>
    </div>

    <EmptyState
      v-else-if="loadError"
      variant="error"
      :title="$t('dashboard.loadError')"
      @action="loadStats"
    />

    <div
      v-else
      class="dashboard-content"
    >
      <YearOverview
        :year="year"
        :months="stats.readingByMonth.map(item => item.count)"
        :read-in-year="readInYear"
        :top-tags="stats.topTags"
        :totals="yearTotals"
        @open-month="month => openLibrary({ status: 'read', year: String(year), month: String(month) })"
        @open-tag="name => openLibrary({ tags: name })"
      >
        <template #after-months>
          <GroupedList>
            <GroupedRow
              v-if="stats.invalidIsbn > 0"
              :label="t('dashboard.invalidIsbnRow', { n: stats.invalidIsbn }, stats.invalidIsbn)"
              icon="pi pi-exclamation-triangle"
              tone="orange"
              :to="{ name: 'library', query: { isbn: 'invalid' } }"
            >
              <template #trailing>
                <span class="row-fix">{{ t('dashboard.fix') }}</span>
              </template>
            </GroupedRow>
            <GroupedRow
              :label="t('dashboard.myYear')"
              icon="pi pi-sparkles"
              tone="blue"
              :to="{ name: 'year', params: { year } }"
            />
            <GroupedRow
              :label="t('dashboard.showData')"
              icon="pi pi-align-left"
              tone="gray"
              interactive
              :trail-icon="numbersOpen ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
              :aria-expanded="numbersOpen ? 'true' : 'false'"
              aria-controls="dashboard-month-numbers"
              @click="numbersOpen = !numbersOpen"
            />
          </GroupedList>
          <!-- Leituras de cada mês em tabela (leitor de tela e quem prefere
               ler os valores), aberta pela linha "Ver os números" -->
          <ChartDataTable
            v-show="numbersOpen"
            id="dashboard-month-numbers"
            class="numbers-table"
            :summary="false"
            :caption="t('dashboard.readingByMonth', { year })"
            :label-header="t('dashboard.month')"
            :value-header="t('dashboard.readings')"
            :rows="monthRows"
          />
        </template>
      </YearOverview>

      <GoalCard
        v-model:goal="stats.goal"
        :year="year"
        :read="readInYear"
      />

      <KpiGrid :stats="stats" />

      <div class="charts-grid">
        <YearChart
          class="main-chart"
          :years="stats.readingByYear"
        />
      </div>

      <div class="charts-grid lower">
        <RankingList
          :title="t('dashboard.topAuthors')"
          :empty="t('dashboard.noAuthorsData')"
          :items="stats.topAuthors"
          filter="author"
        />
        <RankingList
          :title="t('dashboard.topPublishers')"
          :empty="t('dashboard.noPublishersData')"
          :items="stats.topPublishers"
          filter="publisher"
        />
      </div>

      <ProStats :year="year" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/ui/PageHeader.vue'
import ChartDataTable from '../components/ui/ChartDataTable.vue'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import MenuButton from '../components/ui/MenuButton.vue'
import GroupedList from '../components/ui/GroupedList.vue'
import GroupedRow from '../components/ui/GroupedRow.vue'
import YearOverview from '../components/dashboard/YearOverview.vue'
import GoalCard from '../components/dashboard/GoalCard.vue'
import KpiGrid from '../components/dashboard/KpiGrid.vue'
import YearChart from '../components/dashboard/YearChart.vue'
import RankingList from '../components/dashboard/RankingList.vue'
import ProStats from '../components/dashboard/ProStats.vue'
import api from '../services/api.js'
import { useIsPhone } from '../composables/useIsPhone.js'
import { dateTag, monthNames } from '../utils/dates.js'

const { t, locale } = useI18n()
const router = useRouter()
const phone = useIsPhone()

const CURRENT_YEAR = new Date().getFullYear()

const loading = ref(true)
const loadError = ref(false)
const year = ref(CURRENT_YEAR)
const stats = ref({
  totalBooks: 0,
  readBooks: 0,
  readingBooks: 0,
  wantBooks: 0,
  goal: null,
  readingByYear: [],
  readingByMonth: [],
  topAuthors: [],
  topTags: [],
  topPublishers: []
})

// Anos com leitura + o ano atual, do mais novo para o mais antigo.
const yearOptions = computed(() => {
  const years = new Set([CURRENT_YEAR, year.value, ...stats.value.readingByYear.map(item => item.year)])
  return [...years].sort((a, b) => b - a)
})

// "2026 ⌄": anos com leitura e o atual
const yearItems = computed(() => yearOptions.value.map(value => ({
  label: String(value),
  checked: value === year.value,
  command: () => changeYear(value)
})))

// "Ver os números": abre a tabela das leituras de cada mês
const numbersOpen = ref(false)

const readInYear = computed(() =>
  stats.value.readingByMonth.reduce((sum, item) => sum + item.count, 0)
)

// Linhas do mês (nome por extenso): tabela do "Ver os números"
const monthRows = computed(() => {
  const names = monthNames(dateTag(locale.value))
  return stats.value.readingByMonth.map((item, i) => ({ label: names[i], value: item.count }))
})

function openLibrary(query) {
  router.push({ name: 'library', query })
}

// Livros, páginas e nota média do ano (os mesmos da Retrospectiva)
const yearTotals = ref(null)

async function loadYearTotals() {
  const asked = year.value
  try {
    const story = await api.getYearInBooks(asked)
    if (asked === year.value) yearTotals.value = story.totals || null
  } catch {
    if (asked === year.value) yearTotals.value = null
  }
}

async function loadStats() {
  loading.value = true
  loadError.value = false
  yearTotals.value = null
  try {
    const [result] = await Promise.all([api.getDashboardStats(year.value), loadYearTotals()])
    stats.value = result
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

// Troca de ano: mostra o carregando (que recria os cartões, fechando o
// formulário da meta) e sai de um erro anterior
async function changeYear(value) {
  year.value = value
  await loadStats()
}

onMounted(loadStats)
</script>

<style scoped>
/* "Corrigir" na linha do aviso de ISBN (a linha toda é o link) */
.row-fix {
  flex: none;
  color: var(--main-color);
  font-weight: 500;
}

.numbers-table {
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-group);
  background: var(--bg-panel);
}

/* Blocos do Painel: o espaço entre eles vem só daqui, não da margem de cada um */
.loading-layout,
.dashboard-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

/* Grade dos cartões; --chart-height é a altura do gráfico em DashboardCard */
.charts-grid {
  --chart-height: 280px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-6);
}

.main-chart {
  grid-column: 1 / -1;
}

.charts-grid.lower {
  --chart-height: 300px;
}

.chart-skeleton {
  background-color: var(--bg-panel);
  border-radius: var(--card-radius);
}

/* .charts-grid.lower segue com 300px (seletor mais específico) */
@media (max-width: 1023.98px) {
  .charts-grid {
    --chart-height: 240px;
  }

  .charts-grid,
  .charts-grid.lower {
    grid-template-columns: 1fr;
  }

  .main-chart {
    grid-column: auto;
  }
}

@media (max-width: 639.98px) {
  .loading-layout,
  .dashboard-content,
  .charts-grid {
    gap: var(--space-4);
  }

}
</style>
