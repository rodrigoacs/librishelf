<template>
  <div class="page pricing-container">
    <PublicBar v-if="!isAuthenticated">
      <router-link
        :to="{ name: 'login', query: { redirect: route.fullPath } }"
        class="link-btn tall"
      >{{ t('plan.login') }}</router-link>
    </PublicBar>

    <PageHeader
      :title="lifetime ? t('plan.lifetime.pageTitle') : t('plan.title')"
      :subtitle="lifetime ? t('plan.lifetime.pageSubtitle') : selling ? t('plan.subtitle') : ''"
    />

    <p
      v-if="currentText"
      class="current-note"
    >{{ currentText }}</p>

    <LifetimePlan
      v-if="lifetime"
      :name="t(`plan.kinds.${current.kind}`)"
    />
    <GroupedList v-if="lifetime && selling">
      <GroupedRow
        :label="t('plan.lifetime.offers')"
        :value="t('plan.lifetime.offersHint')"
        interactive
        :trail-icon="showOffers ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
        :aria-expanded="showOffers"
        @click="showOffers = !showOffers"
      />
    </GroupedList>

    <template v-if="!lifetime || showOffers">
      <section
        class="offers"
        aria-labelledby="pricing-offers-title"
      >
        <h2
          id="pricing-offers-title"
          class="section-title"
        >{{ PRO_SALES === 'none' ? t('plan.appTitle') : t('plan.offersTitle') }}</h2>

        <template v-if="AppleOffers && PRO_SALES === 'apple'">
          <p
            v-if="proElsewhere"
            class="free-intro"
          >{{ t('plan.apple.elsewhere') }}</p>
          <AppleOffers v-else-if="isAuthenticated" />
        </template>
        <p
          v-else-if="!selling"
          class="free-intro"
        >{{ t('plan.appNotSold') }}</p>
        <AppSkeleton
          v-else-if="loading"
          height="220px"
        />
        <EmptyState
          v-else-if="failed"
          variant="error"
          compact
          :level="3"
          :title="t('common.loadErrorTitle')"
          @action="load"
        />
        <template v-else>
          <!-- Mensal e anual primeiro; ofertas de fundador num bloco abaixo -->
          <div
            v-for="group in offerGroups"
            :key="group.key"
            class="offer-group"
          >
            <h3
              v-if="group.title"
              class="section-title group-title"
            >{{ group.title }}</h3>
            <p
              v-if="group.intro"
              class="group-intro"
            >{{ group.intro }}</p>
            <div class="offer-grid">
            <article
              v-for="offer in group.offers"
              :key="offer.code"
              class="offer"
              :class="{ highlighted: route.query.offer === offer.code, current: isCurrent(offer), recommended: offer.code === recommended && !isCurrent(offer) }"
              :aria-labelledby="`offer-${offer.code}`"
            >
              <div class="offer-head">
                <component
                  :is="group.title ? 'h4' : 'h3'"
                  :id="`offer-${offer.code}`"
                  class="offer-name"
                >{{ t(`plan.offers.${offer.code}.name`) }}</component>
                <AppTag
                  v-if="isCurrent(offer)"
                  variant="outline"
                  caps
                >{{ t('plan.yourPlan') }}</AppTag>
                <AppTag
                  v-else-if="offer.code === recommended"
                  variant="solid"
                  caps
                >{{ t('plan.recommended') }}</AppTag>
              </div>
              <p class="offer-price">
                <span class="amount">{{ money(offer.priceCents) }}</span>
                <span class="period">{{ t(`plan.offers.${offer.code}.period`) }}</span>
              </p>
              <ul class="offer-points">
                <li>{{ t(`plan.offers.${offer.code}.point1`) }}</li>
                <li>{{ t(`plan.offers.${offer.code}.point2`) }}</li>
                <li
                  v-if="offer.code === 'annual' && saving"
                  class="strong"
                >{{ t('plan.annualSaving', { amount: money(saving) }) }}</li>
                <li
                  v-if="offer.slotsTotal !== null"
                  class="strong"
                >{{ offer.slotsLeft > 0 ? t('plan.slotsLeft', { n: offer.slotsLeft, total: offer.slotsTotal }) : t('plan.soldOut') }}</li>
                <li
                  v-if="offer.endsAt && offer.available"
                  class="strong"
                >{{ t('plan.until', { date: longDate(offer.endsAt) }) }}</li>
              </ul>
              <!-- Já assina: o lugar do botão leva a onde se cancela -->
              <router-link
                v-if="offer.code === 'monthly' && subscribed && !lifetime"
                :to="{ name: 'settings', query: { section: 'plan' } }"
                class="btn btn-outlined offer-button"
              >{{ t('plan.manage') }}</router-link>
              <AppButton
                v-else
                :label="buttonLabel(offer)"
                class="offer-button"
                :class="{ 'btn-outlined': offer.code !== recommended }"
                :disabled="!canBuy(offer)"
                :loading="busy === offer.code"
                @click="subscribe(offer)"
              />
            </article>
            </div>
          </div>
        </template>

        <p
          v-if="selling && !lifetime && plan?.subscription"
          class="switch-note"
        >{{ t('plan.switchNote') }}</p>
        <div
          v-if="trialAvailable"
          class="trial"
        >
          <p>{{ t('plan.trialText') }}</p>
          <AppButton
            :label="t('plan.trialButton')"
            class="btn-outlined btn-sm"
            :loading="busy === 'trial'"
            @click="startTrial"
          />
        </div>
        <LegalText
          v-if="selling"
          tag="p"
          class="fine-print"
          :text="t('plan.finePrint', legalParams())"
        />
      </section>

      <section
        class="features"
        aria-labelledby="pricing-pro-title"
      >
        <h2
          id="pricing-pro-title"
          class="section-title"
        >{{ t('plan.proTitle') }}</h2>
        <ul class="feature-list">
          <li
            v-for="feature in PRO_FEATURES"
            :key="feature"
            :class="{ highlighted: route.query.feature === feature }"
          >
            <span class="feature-name">
              {{ t(`pro.features.${feature}.name`) }}
              <span
                v-if="!isReady(feature)"
                class="soon"
              >{{ t('plan.soon') }}</span>
            </span>
            <span class="feature-desc">{{ t(`pro.features.${feature}.desc`) }}</span>
          </li>
        </ul>
      </section>

      <section
        class="features"
        aria-labelledby="pricing-free-title"
      >
        <h2
          id="pricing-free-title"
          class="section-title"
        >{{ t('plan.freeTitle') }}</h2>
        <p class="free-intro">{{ t('plan.freeIntro') }}</p>
        <ul class="feature-list">
          <li
            v-for="feature in FREE_FEATURES"
            :key="feature"
          >
            <span class="feature-name">
              {{ t(`plan.free.${feature}.name`) }}
              <span
                v-if="!FREE_FEATURES_READY.includes(feature)"
                class="soon"
              >{{ t('plan.soon') }}</span>
            </span>
            <span class="feature-desc">{{ t(`plan.free.${feature}.desc`) }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
import { formatMoney } from '../utils/money.js'
import { formatLongDate } from '../utils/dates.js'
import { useDateTag } from '../composables/useDateTag.js'
import AppTag from '../components/ui/AppTag.vue'
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/ui/PageHeader.vue'
import GroupedList from '../components/ui/GroupedList.vue'
import GroupedRow from '../components/ui/GroupedRow.vue'
import LifetimePlan from '../components/plan/LifetimePlan.vue'
import PublicBar from '../components/PublicBar.vue'
import AppButton from '../components/ui/AppButton.vue'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import LegalText from '../components/legal/LegalText.vue'
import { legalParams } from '../utils/legalText.js'
import api from '../services/api.js'
import { useToast } from '../services/toast.js'
import { isAuthenticated } from '../services/session.js'
import { plan, isReady, refresh } from '../services/plan.js'
import { PRO_FEATURES, FREE_FEATURES, FREE_FEATURES_READY } from '../config/plan.js'
import { PRO_SALES } from '../config/app.js'
import { FOUNDER_OFFERS, annualSaving, visibleOffers } from '../utils/offers.js'
import { isSubscribed, paidUntil } from '../utils/planStatus.js'

// Só no app: o código da compra não entra no site (config/app.js)
const AppleOffers = import.meta.env.MODE === 'app'
  ? defineAsyncComponent(() => import('../components/AppleOffers.vue'))
  : null

/**
 * Preços e o que o Pro traz. Aberta para quem não entrou: o botão de assinar
 * leva ao login e volta para cá. Assinar abre o checkout do Mercado Pago.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToast()

const offers = ref([])
const loading = ref(true)
const failed = ref(false)
const busy = ref('')
const recommended = 'annual'

const tag = useDateTag()
const money = cents => formatMoney(cents, tag.value)
const longDate = value => formatLongDate(value, tag.value)

const current = computed(() => plan.value?.current ?? null)
const lifetime = computed(() => Boolean(current.value?.lifetime))
// Vitalício não compra: as ofertas ficam fechadas, a não ser que o link peça uma
const showOffers = ref(Boolean(route.query.offer))
// Pro do site ou concedido: já vale no iPhone, não há o que assinar
const proElsewhere = computed(() => Boolean(current.value) && !['apple', 'trial'].includes(current.value.source))
const trialAvailable = computed(() => isAuthenticated.value && Boolean(plan.value?.trial?.available) && !plan.value?.pro)

// Fundador anual pode ser renovado com a janela fechada por quem já tem um ativo
const founderRenewal = computed(() => current.value?.kind === 'founder_annual')

const shown = computed(() => visibleOffers(offers.value, { founderRenewal: founderRenewal.value }))

const offerGroups = computed(() => [
  { key: 'regular', offers: shown.value.filter(offer => !FOUNDER_OFFERS.includes(offer.code)) },
  { key: 'founder', title: t('plan.founderTitle'), intro: t('plan.founderIntro'), offers: shown.value.filter(offer => FOUNDER_OFFERS.includes(offer.code)) }
].filter(group => group.offers.length))

// Por que o anual é o recomendado, com a conta feita
const saving = computed(() => annualSaving(offers.value))

const isCurrent = offer => current.value?.kind === offer.code

const currentText = computed(() => {
  if (!plan.value?.pro || !current.value || lifetime.value) return ''
  const renews = current.value.autoRenew && new Date(paidUntil(current.value)) > new Date()
  return t(renews ? 'plan.currentRenews' : 'plan.currentUntil', {
    name: t(`plan.kinds.${current.value.kind}`),
    date: longDate(renews ? paidUntil(current.value) : current.value.endsAt)
  })
})

const subscribed = computed(() => isSubscribed(plan.value))

function canBuy(offer) {
  if (lifetime.value) return false
  if (offer.code === 'founder_annual' && founderRenewal.value) return true
  return offer.available
}

function buttonLabel(offer) {
  if (lifetime.value) return t('plan.haveLifetime')
  if (!offer.available && !(offer.code === 'founder_annual' && founderRenewal.value)) return t('plan.soldOut')
  if (offer.code === 'monthly') return t('plan.subscribe')
  return isCurrent(offer) ? t('plan.renew') : t('plan.buy')
}

async function load() {
  loading.value = true
  failed.value = false
  try {
    offers.value = (await api.getOffers()).offers
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

async function subscribe(offer) {
  if (!isAuthenticated.value) {
    router.push({ name: 'login', query: { redirect: `/pricing?offer=${offer.code}` } })
    return
  }
  busy.value = offer.code
  try {
    const { url } = await api.checkout(offer.code)
    window.location.assign(url)
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message })
    busy.value = ''
  }
}

async function startTrial() {
  busy.value = 'trial'
  try {
    await api.startTrial()
    await refresh()
    toast.add({ severity: 'success', detail: t('pro.trialStarted') })
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message })
  } finally {
    busy.value = ''
  }
}

const selling = PRO_SALES === 'web'

// Voltou do Mercado Pago pelo histórico: o navegador pode devolver a tela como
// estava, com o botão girando (https://web.dev/articles/bfcache)
function onPageShow(event) {
  if (!event.persisted) return
  busy.value = ''
  if (isAuthenticated.value) refresh().catch(() => { /* fica o plano que já estava na tela */ })
}

onMounted(() => {
  if (selling) load()
  window.addEventListener('pageshow', onPageShow)
})
onBeforeUnmount(() => window.removeEventListener('pageshow', onPageShow))
</script>

<style scoped>
.pricing-container {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

/* O espaço até o conteúdo vem do gap (igual em todas as telas do Pro) */
.pricing-container > .page-header {
  margin-bottom: 0;
}

.current-note {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: rgba(var(--main-color-rgb), 0.08);
  color: var(--text-primary);
  font-size: var(--fs-sm);
}

.section-title {
  margin: 0 0 var(--space-3);
}

.offer-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.offer-group + .offer-group {
  margin-top: var(--space-6);
}

.group-title {
  margin: 0;
}

.group-intro {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.45;
}

/* Sempre aos pares (mensal/anual, fundador anual/vitalício): nada fica sozinho */
.offer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

@media (max-width: 639.98px) {
  .offer-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.offer {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--card-pad);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.offer.recommended,
.offer.highlighted {
  border-color: var(--main-color);
}

.offer.current {
  background: rgba(var(--main-color-rgb), 0.06);
}

.offer-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.offer-name {
  margin: 0;
  font-size: var(--fs-md);
  color: var(--text-primary);
}

.offer-price {
  margin: 0;
  display: flex;
  align-items: baseline;
  gap: var(--space-1);
  flex-wrap: wrap;
}

.amount {
  font-size: var(--fs-xl);
  font-weight: 700;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.period {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.offer-points {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  flex: 1;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.45;
}

.offer-points .strong {
  color: var(--text-primary);
  font-weight: 600;
}

.offer-button {
  width: 100%;
}

.switch-note {
  margin: var(--space-4) 0 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.45;
}

.trial {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
}

.trial p {
  margin: 0;
  color: var(--text-primary);
  font-size: var(--fs-sm);
}

.fine-print {
  margin: var(--space-3) 0 0;
  color: var(--text-secondary);
  font-size: var(--fs-xs);
  line-height: 1.5;
}

.fine-print :deep(a) {
  color: var(--main-color);
}

.free-intro {
  margin: 0 0 var(--space-3);
  color: var(--text-primary);
  font-size: var(--fs-sm);
}

.feature-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.feature-list li {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3) var(--space-4);
}

.feature-list li + li {
  border-top: 1px solid var(--border-color);
}

.feature-list li.highlighted {
  background: rgba(var(--main-color-rgb), 0.06);
}

.feature-name {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--text-primary);
  font-weight: 600;
  font-size: var(--fs-sm);
}

.feature-desc {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.45;
}

.soon {
  font-size: var(--fs-2xs);
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-pill);
  padding: 0 var(--space-2);
}
</style>
