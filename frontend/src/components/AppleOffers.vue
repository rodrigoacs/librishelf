<template>
  <!-- Pro pela App Store (só iPhone): preço e cobrança são da Apple -->
  <div class="apple-offers">
    <AppSkeleton
      v-if="loading"
      height="160px"
    />
    <EmptyState
      v-else-if="failed"
      variant="error"
      compact
      :level="3"
      :title="t('common.loadErrorTitle')"
      @action="load"
    />
    <GroupedList
      v-else
      :title="t('plan.offersTitle')"
      hidden-title
    >
      <GroupedRow
        v-for="offer in offers"
        :key="offer.code"
        :label="t(`plan.offers.${offer.code}.name`)"
        :help="t(`plan.apple.${offer.code}`, { price: offer.price })"
      >
        <template #trailing>
          <AppButton
            :label="isCurrent(offer) ? t('plan.yourPlan') : t('plan.subscribe')"
            :aria-label="`${isCurrent(offer) ? t('plan.yourPlan') : t('plan.subscribe')}: ${t(`plan.offers.${offer.code}.name`)}`"
            class="btn-sm"
            :disabled="Boolean(busy) || isCurrent(offer)"
            :loading="busy === offer.code"
            @click="run(offer.code, () => purchase(offer))"
          />
        </template>
      </GroupedRow>
    </GroupedList>

    <AppButton
      :label="t('plan.apple.restore')"
      class="btn-text btn-sm"
      :disabled="Boolean(busy)"
      :loading="busy === 'restore'"
      @click="run('restore', restore)"
    />
    <LegalText
      tag="p"
      class="fine-print"
      :text="t('plan.apple.finePrint', legalParams())"
    />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from './ui/AppButton.vue'
import AppSkeleton from './ui/AppSkeleton.vue'
import EmptyState from './ui/EmptyState.vue'
import GroupedList from './ui/GroupedList.vue'
import GroupedRow from './ui/GroupedRow.vue'
import LegalText from './legal/LegalText.vue'
import { legalParams } from '../utils/legalText.js'
import { plan } from '../services/plan.js'
import { useToast } from '../services/toast.js'
import { purchase, restore, storeOffers } from '../services/native/purchases.js'

const { t } = useI18n()
const toast = useToast()

const offers = ref([])
const loading = ref(true)
const failed = ref(false)
const busy = ref('')

const isCurrent = offer => plan.value?.current?.source === 'apple' && plan.value.current.kind === offer.code

async function load() {
  loading.value = true
  try {
    offers.value = await storeOffers()
    failed.value = offers.value.length === 0
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

async function run(name, action) {
  busy.value = name
  try {
    const result = await action()
    if (result !== 'canceled') {
      toast.add({ severity: ['done', 'restored'].includes(result) ? 'success' : 'info', detail: t(`plan.apple.${result}`) })
    }
  } catch (error) {
    // Erro da API já vem traduzido; o do StoreKit vem em inglês técnico
    toast.add({ severity: 'error', detail: error.name === 'ApiError' ? error.message : t('plan.apple.failed') })
  } finally {
    busy.value = ''
  }
}

onMounted(load)
</script>

<style scoped>
.apple-offers {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
}

.apple-offers > :not(.btn) {
  width: 100%;
}

.fine-print {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-xs);
  line-height: 1.5;
}

.fine-print :deep(a) {
  color: var(--main-color);
}
</style>
