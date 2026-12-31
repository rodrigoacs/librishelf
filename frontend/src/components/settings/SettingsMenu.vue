<template>
  <!-- Lista da Conta: busca e as sete seções, cada uma com um resumo do que
       vale agora. No largo fica ao lado do painel aberto (aria-current) -->
  <nav
    class="settings-menu"
    :aria-label="t('settings.title')"
  >
    <SearchField
      id="settings-search"
      v-model="query"
      :placeholder="t('settings.search')"
    />
    <template v-if="query.trim()">
      <GroupedList
        v-if="results.length"
        :title="t('settings.results')"
        hidden-title
      >
        <GroupedRow
          v-for="item in results"
          :key="`${item.section.id}-${item.label}`"
          :label="item.label"
          :help="t(`settings.sections.${item.section.id}`)"
          :icon="item.section.icon"
          :tone="item.section.tone"
          interactive
          @click="open(item.section.id)"
        />
      </GroupedList>
      <p
        v-else
        class="no-results"
        role="status"
      >{{ t('settings.noResults', { text: query.trim() }) }}</p>
    </template>
    <template v-else>
      <GroupedList
        v-for="(sections, index) in groups"
        :key="index"
      >
        <GroupedRow
          v-for="section in sections"
          :key="section.id"
          :label="t(`settings.sections.${section.id}`)"
          :help="summaries[section.id]"
          :icon="section.icon"
          :tone="section.tone"
          :class="{ current: current === section.id }"
          :aria-current="current === section.id ? 'true' : undefined"
          interactive
          @click="open(section.id)"
        />
      </GroupedList>
    </template>
  </nav>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import GroupedList from '../ui/GroupedList.vue'
import GroupedRow from '../ui/GroupedRow.vue'
import SearchField from '../ui/SearchField.vue'
import api from '../../services/api.js'
import { PUSH_AVAILABLE } from '../../config/app.js'
import { currentUser as user } from '../../services/session.js'
import { usePlan } from '../../services/plan.js'
import { useTheme } from '../../composables/useTheme.js'
import { SETTINGS_SECTIONS, searchSettings } from '../../utils/settingsSections.js'

const props = defineProps({
  // Seção aberta ao lado (largo); vazia no celular
  current: { type: String, default: '' },
  // Largo: as sete num cartão só; celular: em três blocos
  single: { type: Boolean, default: false }
})
const emit = defineEmits(['open'])

const { t } = useI18n()
const { plan, canUse } = usePlan()
const { themeChoice, accentColor } = useTheme()

const query = ref('')
const results = computed(() => searchSettings(query.value, t, plan.value))
const groups = computed(() => (props.single
  ? [SETTINGS_SECTIONS]
  : [0, 1, 2].map(group => SETTINGS_SECTIONS.filter(section => section.group === group))))

function open(id) {
  query.value = ''
  emit('open', id)
}

// Visitas da página (Pro), só para o resumo: sem elas, fica o "Aberta"
const visits = ref(null)
watch(() => Boolean(user.value?.isPublic) && canUse('page_visits'), async allowed => {
  visits.value = allowed ? await api.getPageVisits(30).catch(() => null) : null
}, { immediate: true })

const publicSummary = computed(() => {
  if (!user.value?.isPublic) return t('settings.summary.private')
  const open = t('settings.summary.open')
  if (!visits.value) return open
  return `${open} · ${t('settings.summary.visits', { n: visits.value.total, days: visits.value.days }, visits.value.total)}`
})

const planSummary = computed(() => {
  const current = plan.value?.pro ? plan.value.current : null
  if (!current) return t('settings.plan.free')
  return t(`plan.kinds.${current.kind}`)
})

const summaries = computed(() => ({
  profile: t('settings.summary.profile'),
  public: publicSummary.value,
  appearance: t('settings.summary.appearance', {
    theme: t(`theme.${themeChoice.value}`).toLocaleLowerCase(),
    color: t(`theme.colors.${accentColor.value}`)
  }),
  notifications: t(PUSH_AVAILABLE ? 'settings.summary.notificationsApp' : 'settings.summary.notifications'),
  plan: planSummary.value,
  security: t('settings.summary.security'),
  data: t('settings.summary.data')
}))
</script>

<style scoped>
.settings-menu {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.current,
.settings-menu .current:hover {
  background: rgba(var(--main-color-rgb), 0.18);
}

.no-results {
  margin: 0;
  padding: var(--space-3) 0;
  color: var(--text-secondary);
}
</style>
