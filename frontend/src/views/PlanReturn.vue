<template>
  <div class="page plan-return-container">
    <PageHeader :title="t('planReturn.title')" />

    <section
      class="status-card"
      :class="tone"
      aria-live="polite"
    >
      <i
        :class="icon"
        aria-hidden="true"
      ></i>
      <div class="status-text">
        <h2
          ref="statusTitle"
          class="status-title"
          tabindex="-1"
        >{{ t(`planReturn.states.${view}.title`) }}</h2>
        <p class="status-body">{{ body }}</p>
      </div>
    </section>

    <ProShortcuts
      v-if="hasPro && startsNow"
      :title="t('planReturn.start')"
    />

    <div class="actions">
      <AppButton
        v-if="canReopen"
        :label="t('planReturn.reopen')"
        icon="pi pi-external-link"
        @click="reopen"
      />
      <AppButton
        v-if="canCheckAgain"
        :label="t('planReturn.checkAgain')"
        icon="pi pi-refresh"
        :class="{ 'btn-outlined': canReopen }"
        :loading="asking"
        @click="checkAgain"
      />
      <router-link
        v-if="['rejected', 'expired'].includes(view)"
        :to="{ name: 'pricing', query: checkout?.offer ? { offer: checkout.offer } : {} }"
        class="btn btn-primary"
      >{{ t('planReturn.tryAgain') }}</router-link>
      <router-link
        :to="{ name: 'settings', query: { section: 'plan' } }"
        class="link-btn tall"
      >{{ t('planReturn.toAccount') }}</router-link>
    </div>
  </div>
</template>

<script setup>
import { dateTag, formatLongDate } from '../utils/dates.js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '../components/ui/PageHeader.vue'
import AppButton from '../components/ui/AppButton.vue'
import ProShortcuts from '../components/plan/ProShortcuts.vue'
import api from '../services/api.js'
import { hasPro, refresh } from '../services/plan.js'
import { checkoutLine } from '../utils/planStatus.js'
import { focusNext } from '../utils/focusNext.js'

/**
 * Volta do Mercado Pago: /plan/return?result=…&ref=<referência>&payment_id=…
 * (a assinatura volta sem payment_id: o servidor confere pelo id dela).
 * Confere o pagamento na hora (sync) e depois consulta o estado enquanto ele
 * estiver em andamento. O que vale é a resposta do servidor, nunca o
 * "result" da URL.
 *
 * Sem resposta (quem volta do app do banco costuma trocar de rede), continua
 * tentando, diz que não conseguiu e deixa a pessoa pedir de novo: a tela nunca
 * para em "Conferindo".
 */
const { t, locale } = useI18n()
const route = useRoute()

const POLL_MS = 4000
const MAX_POLL_MS = 3 * 60 * 1000
const SECOND_SYNC_MS = 45 * 1000
const WAITING = ['processing', 'pending', 'waiting']

const checkout = ref(null)
const failed = ref(false)
const timedOut = ref(false)
const failures = ref(0)
const asking = ref(false)
const statusTitle = ref(null)
let startedAt = Date.now()
let timer = null
let left = false
// Conferir no Mercado Pago conta no limite de ações da conta, o mesmo de
// cancelar e desistir: uma vez ao chegar e outra se demorar
let syncsLeft = 2

const reference = typeof route.query.ref === 'string' ? route.query.ref : ''
const isSubscription = route.query.result === 'subscription'
const paymentId = [route.query.payment_id, route.query.collection_id].find(value => typeof value === 'string' && /^\d{1,20}$/.test(value)) || null
const canSync = Boolean(paymentId) || isSubscription

const view = computed(() => {
  if (!reference || failed.value) return 'unknown'
  // Uma falha só não assusta: a próxima tentativa vem em segundos
  if (!checkout.value) return failures.value > 1 ? 'unreachable' : 'checking'
  return checkout.value.state
})

const tone = computed(() => {
  const fixed = { active: 'ok', scheduled: 'ok', rejected: 'bad', expired: 'bad', problem: 'warn', unknown: 'warn', unreachable: 'warn' }[view.value]
  if (fixed) return fixed
  return timedOut.value ? 'warn' : 'wait'
})
const icon = computed(() => ({
  ok: 'pi pi-check-circle', bad: 'pi pi-times-circle', warn: 'pi pi-exclamation-circle', wait: 'pi pi-spinner pi-spin'
}[tone.value]))

const canReopen = computed(() => ['pending', 'waiting'].includes(view.value) && Boolean(checkout.value?.url))
const canCheckAgain = computed(() => view.value === 'unreachable' || (timedOut.value && WAITING.includes(view.value)))
// Comprado para depois do plano atual: ainda não há o que começar a usar
const startsNow = computed(() => view.value === 'active' && checkoutLine(checkout.value).key !== 'planReturn.activeLater')

const longDate = value => formatLongDate(value, dateTag(locale.value))

const body = computed(() => {
  if (view.value === 'pending' && checkout.value?.expiresAt) {
    return t('planReturn.pendingUntil', { date: new Date(checkout.value.expiresAt).toLocaleString(dateTag(locale.value), { dateStyle: 'short', timeStyle: 'short' }) })
  }
  if (timedOut.value && WAITING.includes(view.value)) return t('planReturn.slow')
  if (!checkout.value || failed.value) return t(`planReturn.states.${view.value}.body`)
  const { key, dates } = checkoutLine(checkout.value)
  return t(key, { date: longDate(dates.date), end: longDate(dates.end) })
})

function reopen() {
  window.location.assign(checkout.value.url)
}

async function check({ sync = false } = {}) {
  const syncing = sync && canSync && syncsLeft > 0
  try {
    const result = syncing
      ? await api.syncCheckout(reference, paymentId)
      : await api.checkoutStatus(reference)
    if (syncing) syncsLeft--
    checkout.value = result
    failures.value = 0
    if (['active', 'scheduled'].includes(result.state)) await refresh().catch(() => { /* a Conta atualiza ao abrir */ })
  } catch (error) {
    // Sem rede (status 0) o servidor nem soube: não gasta a conferência
    if (syncing && error.status) syncsLeft--
    failures.value++
    // 404: a referência não é desta conta (ou não existe)
    if (error.status === 404 || error.status === 400) failed.value = true
  }
  schedule()
}

/** Recomeça a contagem e confere já. */
async function restart() {
  if (asking.value) return
  asking.value = true
  startedAt = Date.now()
  // O botão volta só depois de MAX_POLL_MS: uma conferência a mais por vez
  if (timedOut.value) syncsLeft = Math.max(syncsLeft, 1)
  await check({ sync: true })
  asking.value = false
  timedOut.value = false
}

async function checkAgain() {
  const button = document.activeElement
  await restart()
  // Carregando, o botão perde o foco: volta a ele ou vai ao resultado
  focusNext(canCheckAgain.value ? { value: button } : statusTitle)
}

/** A internet voltou: não espera a próxima tentativa. */
function onOnline() {
  if (!failed.value && (!checkout.value || WAITING.includes(checkout.value.state))) restart()
}

function schedule() {
  clearTimeout(timer)
  if (left || failed.value || (checkout.value && !WAITING.includes(checkout.value.state))) return
  const elapsed = Date.now() - startedAt
  if (elapsed > MAX_POLL_MS) {
    timedOut.value = true
    return
  }
  // A primeira conferência ainda não foi feita, ou já passou tempo para outra
  const sync = syncsLeft === 2 || elapsed > SECOND_SYNC_MS
  timer = setTimeout(() => check({ sync }), POLL_MS)
}

onMounted(() => {
  if (!reference) return
  check({ sync: true })
  window.addEventListener('online', onOnline)
})

onBeforeUnmount(() => {
  left = true
  clearTimeout(timer)
  window.removeEventListener('online', onOnline)
})
</script>

<style scoped>
.plan-return-container {
  /* Largura toda, como as outras telas */
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.plan-return-container > .page-header {
  margin-bottom: 0;
}

.status-card {
  display: flex;
  gap: var(--space-4);
  align-items: flex-start;
  padding: var(--card-pad);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.status-card > .pi {
  font-size: var(--fs-xl);
  margin-top: var(--space-1);
  color: var(--text-secondary);
}

.status-card.ok > .pi {
  color: var(--green);
}

.status-card.bad > .pi {
  color: var(--red);
}

.status-card.warn > .pi {
  color: var(--orange);
}

.status-title {
  margin: 0 0 var(--space-1);
  font-size: var(--fs-md);
  color: var(--text-primary);
}

/* Recebe o foco só por código, quando o botão de conferir some */
.status-title:focus {
  outline: none;
}

.status-body {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.5;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-5);
}

@media (max-width: 639.98px) {
  .actions {
    flex-direction: column;
    align-items: stretch;
  }

  .actions .link-btn {
    justify-content: center;
  }
}
</style>
