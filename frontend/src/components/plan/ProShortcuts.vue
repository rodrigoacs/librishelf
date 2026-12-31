<template>
  <section aria-labelledby="pro-shortcuts-title">
    <h2
      id="pro-shortcuts-title"
      class="section-title"
    >{{ title }}</h2>
    <GroupedList>
      <GroupedRow
        v-for="item in items"
        :key="item.feature"
        :label="t(`pro.features.${item.feature}.name`)"
        :help="item.help"
        :icon="item.icon"
        :to="item.to"
      >
        <template #trailing>
          <span class="go">{{ t(`plan.lifetime.actions.${item.feature}`) }}</span>
        </template>
      </GroupedRow>
    </GroupedList>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import GroupedList from '../ui/GroupedList.vue'
import GroupedRow from '../ui/GroupedRow.vue'
import api from '../../services/api.js'
import { PRO_FEATURES } from '../../config/plan.js'

/**
 * Um atalho para cada recurso do Pro: na tela de quem tem o vitalício e logo
 * depois de pagar. Só para quem tem o Pro (as visitas da página pedem).
 */
defineProps({ title: { type: String, required: true } })
const { t } = useI18n()

const settings = section => ({ name: 'settings', query: { section } })
const PLACES = {
  stats_advanced: { icon: 'pi pi-chart-line', to: { name: 'dashboard', query: { tab: 'habits' } } },
  collector: { icon: 'pi pi-box', to: { name: 'library' } },
  personalization: { icon: 'pi pi-palette', to: settings('appearance') },
  auto_backup: { icon: 'pi pi-cloud', to: settings('data') },
  page_visits: { icon: 'pi pi-eye', to: settings('public') }
}

const visits = ref(null)
const items = computed(() => PRO_FEATURES.map(feature => ({
  feature,
  ...PLACES[feature],
  help: feature === 'page_visits' && visits.value !== null
    ? t('plan.lifetime.visits', { n: visits.value }, visits.value)
    : t(`plan.lifetime.help.${feature}`)
})))

onMounted(async () => {
  try {
    visits.value = (await api.getPageVisits(30)).total
  } catch {
    // Sem o número, fica a descrição do recurso
  }
})
</script>

<style scoped>
.section-title {
  margin: 0 0 var(--space-3);
}

.go {
  flex: none;
  color: var(--main-color);
}
</style>
