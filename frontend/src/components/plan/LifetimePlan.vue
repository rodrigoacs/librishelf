<template>
  <section
    class="lifetime"
    aria-labelledby="lifetime-title"
  >
    <span class="kind">
      <i
        class="pi pi-flag"
        aria-hidden="true"
      ></i>
      {{ name }}
    </span>
    <h2
      id="lifetime-title"
      class="lifetime-title"
    >{{ t('plan.lifetime.title') }}</h2>
    <p>{{ t('plan.lifetime.text') }}</p>
  </section>

  <section aria-labelledby="lifetime-yours">
    <h2
      id="lifetime-yours"
      class="section-title"
    >{{ t('plan.lifetime.yours') }}</h2>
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
 * Quem tem o Pro para sempre não precisa de vitrine: vê que está tudo pago e
 * um atalho para cada recurso.
 */
defineProps({ name: { type: String, required: true } })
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
.lifetime {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-5);
  border-radius: var(--card-radius);
  background: var(--main-solid);
  color: var(--on-main);
}

.kind {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: 600;
}

.lifetime-title {
  margin: 0;
  color: inherit;
  font-family: var(--font-display);
  font-size: var(--fs-2xl);
  line-height: 1.2;
}

.lifetime p {
  margin: 0;
}

.section-title {
  margin: 0 0 var(--space-3);
}

.go {
  flex: none;
  color: var(--main-color);
}
</style>
