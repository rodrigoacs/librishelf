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
      <div class="charts-grid">
        <AppSkeleton
          height="280px"
          class="chart-skeleton"
        />
        <AppSkeleton
          height="280px"
          class="chart-skeleton"
        />
      </div>
    </div>

    <EmptyState
      v-else-if="loadError"
      variant="error"
      :title="$t('dashboard.loadError')"
      @action="loadStats()"
    />

    <div
      v-else
      class="dashboard-content"
    >
      <AppTabs
        :model-value="tab"
        :tabs="tabs"
        segmented
        :label="t('dashboard.title')"
        class="dashboard-tabs"
        @update:model-value="selectTab"
      />

      <section
        v-if="tab === 'year'"
        id="panel-year"
        role="tabpanel"
        aria-labelledby="tab-year"
        class="panel"
      >
        <GoalCard
          v-model:goal="stats.goal"
          :year="year"
          :read="readInYear"
          :next="nextToFinish"
          @open-book="id => openLibrary({ book: id })"
        />
        <div class="year-grid">
          <YearMonths
            :year="year"
            :months="stats.readingByMonth.map(item => item.count)"
            @open-month="month => openLibrary({ status: 'read', year: String(year), month: String(month) })"
          />
          <GroupedList>
            <GroupedRow
              class="number-row"
              :label="t('dashboard.pagesRead')"
              :value="story ? number(story.totals.pages) : '–'"
            />
            <GroupedRow
              class="number-row"
              :label="t('dashboard.tileRating')"
              :value="story?.totals.averageRating ? average(story.totals.averageRating) : '–'"
            />
            <GroupedRow
              v-if="story?.tags.length"
              :label="t('dashboard.yearCategory')"
              :value="story.tags[0].name"
            />
            <GroupedRow
              :label="t('dashboard.showData')"
              interactive
              :trail-icon="numbersOpen ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
              :aria-expanded="numbersOpen ? 'true' : 'false'"
              aria-controls="dashboard-month-numbers"
              @click="numbersOpen = !numbersOpen"
            />
            <GroupedRow
              :label="t('dashboard.myYear')"
              icon="pi pi-sparkles"
              tone="blue"
              :to="{ name: 'year', params: { year } }"
            />
          </GroupedList>
        </div>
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
      </section>

      <section
        v-else-if="tab === 'collection'"
        id="panel-collection"
        role="tabpanel"
        aria-labelledby="tab-collection"
        class="panel"
      >
        <GroupedList v-if="stats.invalidIsbn > 0">
          <GroupedRow
            :label="t('dashboard.invalidIsbnRow', { n: stats.invalidIsbn }, stats.invalidIsbn)"
            icon="pi pi-exclamation-triangle"
            tone="orange"
            :to="{ name: 'library', query: { isbn: 'invalid' } }"
          >
            <template #trailing>
              <span class="row-fix">{{ t('dashboard.fix') }}</span>
            </template>
          </GroupedRow>
        </GroupedList>
        <KpiGrid :stats="stats" />
        <TopCategories
          :top-tags="stats.topTags"
          @open-tag="name => openLibrary({ tags: name })"
        />
        <div class="charts-grid">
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
      </section>

      <section
        v-else
        id="panel-habits"
        role="tabpanel"
        aria-labelledby="tab-habits"
        class="panel"
      >
        <YearChart
          class="year-chart"
          :years="stats.readingByYear"
        />
        <ProStats :year="year" />
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/ui/PageHeader.vue'
import ChartDataTable from '../components/ui/ChartDataTable.vue'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import MenuButton from '../components/ui/MenuButton.vue'
import GroupedList from '../components/ui/GroupedList.vue'
import GroupedRow from '../components/ui/GroupedRow.vue'
import AppTabs from '../components/ui/AppTabs.vue'
import YearMonths from '../components/dashboard/YearMonths.vue'
import TopCategories from '../components/dashboard/TopCategories.vue'
import GoalCard from '../components/dashboard/GoalCard.vue'
import KpiGrid from '../components/dashboard/KpiGrid.vue'
import YearChart from '../components/dashboard/YearChart.vue'
import RankingList from '../components/dashboard/RankingList.vue'
import ProStats from '../components/dashboard/ProStats.vue'
import api from '../services/api.js'
import { useIsPhone } from '../composables/useIsPhone.js'
import { onReturn } from '../composables/useKeptScreen.js'
import { dateTag, monthNames } from '../utils/dates.js'
import { pagesLeft } from '../utils/readingProgress.js'

const { t, locale } = useI18n()
const route = useRoute()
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

// Três perguntas, uma por aba; a aba fica na URL (?tab=)
const TABS = ['year', 'collection', 'habits']
const tabs = computed(() => TABS.map(key => ({
  key,
  label: key === 'year' && year.value !== CURRENT_YEAR ? String(year.value) : t(`dashboard.tab.${key}`)
})))
const tabFromUrl = () => (TABS.includes(route.query.tab) ? route.query.tab : 'year')
const tab = ref(tabFromUrl())
// Só com o Painel aberto: guardado na memória, a URL é a de outra tela
watch(() => route.fullPath, () => { if (route.name === 'dashboard') tab.value = tabFromUrl() })

function selectTab(key) {
  router.replace({ query: { ...route.query, tab: key === 'year' ? undefined : key } })
}

const number = value => Number(value || 0).toLocaleString(dateTag(locale.value))
const average = value => Number(value).toLocaleString(dateTag(locale.value), { minimumFractionDigits: 1, maximumFractionDigits: 1 })

// Livro em leitura com menos páginas pela frente: o próximo a contar na meta
const nextToFinish = ref(null)
async function loadNext() {
  if (year.value !== CURRENT_YEAR) {
    nextToFinish.value = null
    return
  }
  try {
    const { result } = await api.getBooks({ readState: 'reading', page: 1, limit: 20 })
    nextToFinish.value = result
      .map(book => ({ bookId: book.book_id, title: book.title, coverVersion: book.cover_version, left: pagesLeft({ page: book.current_page, total: book.page_count }) }))
      .filter(book => book.left > 0)
      .sort((a, b) => a.left - b.left)[0] ?? null
  } catch {
    nextToFinish.value = null
  }
}

// Páginas, nota média e categorias do ano (os mesmos da Retrospectiva)
const story = ref(null)

async function loadStory() {
  const asked = year.value
  try {
    const result = await api.getYearInBooks(asked)
    if (asked === year.value) story.value = result
  } catch {
    if (asked === year.value) story.value = null
  }
}

// silent: atualiza por trás, com os números de antes na tela
async function loadStats({ silent = false } = {}) {
  const asked = year.value
  if (!silent) {
    loading.value = true
    loadError.value = false
    story.value = null
  }
  try {
    const [result] = await Promise.all([api.getDashboardStats(asked), loadStory(), loadNext()])
    if (asked === year.value) stats.value = result
  } catch {
    if (!silent) loadError.value = true
  } finally {
    if (!silent) loading.value = false
  }
}

// Troca de ano: mostra o carregando (que recria os cartões, fechando o
// formulário da meta) e sai de um erro anterior
async function changeYear(value) {
  year.value = value
  await loadStats()
}

onMounted(() => loadStats())
// Voltou para o Painel, que ficou na memória
onReturn(() => { if (!loading.value) loadStats({ silent: !loadError.value }) })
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

.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.dashboard-tabs {
  --tabs-margin: 0;
}

.year-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  align-items: start;
  gap: var(--space-4);
}

/* Números do ano em serifa, como na Retrospectiva */
.number-row :deep(.row-value) {
  color: var(--text-primary);
  font-family: var(--font-display);
  font-size: var(--fs-title2);
  font-weight: 700;
}

.year-chart {
  --chart-height: 280px;
}

/* Grade dos cartões; --chart-height é a altura do gráfico em DashboardCard */
.charts-grid {
  --chart-height: 300px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-6);
}

.chart-skeleton {
  background-color: var(--bg-panel);
  border-radius: var(--card-radius);
}

@media (max-width: 1023.98px) {
  .charts-grid,
  .year-grid {
    grid-template-columns: 1fr;
  }

  .year-chart {
    --chart-height: 240px;
  }
}

@media (max-width: 639.98px) {
  .loading-layout,
  .dashboard-content,
  .panel,
  .charts-grid {
    gap: var(--space-4);
  }

}
</style>
