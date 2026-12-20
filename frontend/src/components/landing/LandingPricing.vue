<template>
  <section
    class="landing-pricing"
    aria-labelledby="landing-pricing-title"
  >
    <h2
      id="landing-pricing-title"
      class="landing-heading"
    >{{ t('landing.pricing.title') }}</h2>

    <div class="plans">
      <article
        class="plan"
        aria-labelledby="landing-plan-free"
      >
        <h3 id="landing-plan-free">{{ t('landing.pricing.free') }}</h3>
        <p class="price">{{ formatMoney(0, tag) }}</p>
        <p class="plan-note">{{ t('landing.pricing.freeNote') }}</p>
        <LandingChecks
          class="plan-points"
          :items="FREE_FEATURES.map(feature => t(`plan.free.${feature}.name`))"
        />
        <SignupLink class="plan-action" />
      </article>

      <article
        class="plan pro"
        aria-labelledby="landing-plan-pro"
      >
        <h3 id="landing-plan-pro">{{ t('landing.pricing.pro') }}</h3>
        <!-- Preços da mesma fonte da tela de Preços (GET /plan/offers) -->
        <ul
          v-if="forSale.length"
          class="prices"
        >
          <li
            v-for="offer in forSale"
            :key="offer.code"
          >
            <span class="price">{{ formatMoney(offer.priceCents, tag) }}</span>
            <span class="period">{{ t(`plan.offers.${offer.code}.period`) }}</span>
          </li>
        </ul>
        <LandingChecks
          class="plan-points"
          :items="PRO_FEATURES.map(feature => t(`pro.features.${feature}.name`))"
        />
        <router-link
          :to="{ name: 'pricing' }"
          class="btn btn-secondary plan-action"
        >{{ t('landing.pricing.seePlans') }}</router-link>
      </article>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import api from '../../services/api.js'
import { useDateTag } from '../../composables/useDateTag.js'
import { formatMoney } from '../../utils/money.js'
import { offersForSale } from '../../utils/offers.js'
import { FREE_FEATURES, PRO_FEATURES } from '../../config/plan.js'
import SignupLink from './SignupLink.vue'
import LandingChecks from './LandingChecks.vue'

/** Grátis e Pro. Sem resposta das ofertas, o Pro aparece sem os preços. */
const { t } = useI18n()
const tag = useDateTag()
const offers = ref([])
const forSale = computed(() => offersForSale(offers.value))

onMounted(async () => {
  try {
    offers.value = (await api.getOffers()).offers
  } catch {
    // fica sem os preços; o link para a tela de Preços continua
  }
})
</script>

<style scoped>
.plans {
  display: grid;
  gap: var(--space-4);
}

.plan {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-7) var(--space-6);
  border: 1px solid var(--border-color);
  border-radius: calc(var(--radius-lg) * 1.5);
  background: var(--bg-panel);
}

.plan.pro {
  border-color: rgba(var(--main-color-rgb), 0.6);
  box-shadow: 0 0 0 1px rgba(var(--main-color-rgb), 0.35);
}

.plan h3 {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-body);
  font-weight: 600;
}

.pro h3 {
  color: var(--main-color);
}

.plan-note {
  margin: 0;
  color: var(--text-secondary);
  line-height: 1.5;
}

.price {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-2xl);
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.prices {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-6);
  margin: 0;
  padding: 0;
  list-style: none;
}

.period {
  margin-left: var(--space-2);
  color: var(--text-secondary);
}

.plan-points {
  padding-top: var(--space-4);
  border-top: 1px solid var(--separator);
}

.plan-action {
  align-self: flex-start;
  margin-top: auto;
}

@media (min-width: 640px) {
  .plans {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
