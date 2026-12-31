<template>
  <!-- Plano: atual e validade, teste grátis, cancelar o mensal, cobranças -->
  <SettingsGroup
    :title="t('settings.plan.title')"
    title-id="settings-group-plan"
    anchor="settings-plan"
  >
    <template #before>
      <p
        v-if="endedText"
        class="ended-note"
      >{{ endedText }}</p>
    </template>

    <SettingsRow
      ref="currentRow"
      :label="t('settings.plan.current')"
      :value="currentName"
      :help="validity"
      icon="pi pi-star"
      tone="purple"
      interactive
      @click="router.push({ name: 'pricing' })"
    />
    <SettingsRow
      v-if="trialAvailable"
      :label="t('settings.plan.trial')"
      :help="t('settings.plan.trialHelp')"
      icon="pi pi-clock"
      tone="orange"
      interactive
      trail-icon=""
      :loading="busy === 'trial'"
      @click="askTrial"
    />
    <SettingsRow
      :label="t('settings.plan.history')"
      icon="pi pi-receipt"
      tone="gray"
      interactive
      @click="openHistory"
    />
    <SettingsRow
      v-if="subscription"
      :label="t('settings.plan.cancel')"
      :help="cancelText('help')"
      icon="pi pi-times-circle"
      tone="red"
      interactive
      danger
      trail-icon=""
      :loading="busy === 'cancel'"
      @click="askCancel"
    />
    <SettingsRow
      v-if="current?.source === 'apple'"
      :label="t('settings.plan.appStore')"
      :help="t(PRO_SALES === 'apple' ? 'settings.plan.appStoreHelp' : 'settings.plan.appStoreElsewhere')"
      icon="pi pi-apple"
      tone="gray"
      :interactive="PRO_SALES === 'apple'"
      @click="manageAppStore"
    />
    <!-- Direito de arrependimento: a compra mais recente ainda no prazo. Por
         último: aparece depois (vem das cobranças) e não pode empurrar o
         "Cancelar assinatura" debaixo do dedo -->
    <SettingsRow
      v-if="withdrawable"
      :label="t('settings.plan.withdraw')"
      :help="t('settings.plan.withdrawHelp', { date: longDate(withdrawable.withdrawableUntil) })"
      icon="pi pi-replay"
      tone="blue"
      interactive
      danger
      trail-icon=""
      :loading="busy === 'withdraw'"
      @click="askWithdraw(withdrawable)"
    />
    <SettingsRow
      v-else-if="historyFailed && hasPurchases(plan)"
      :label="t('common.retry')"
      :help="t('settings.plan.loadFailed')"
      icon="pi pi-refresh"
      tone="gray"
      interactive
      trail-icon=""
      :loading="historyLoading"
      @click="retryPayments"
    />

    <template #after>
      <!-- Único aviso do Pro na Conta (Personalização e Backup não repetem) -->
      <p
        v-if="plan && !plan.pro && !endedText"
        class="pro-note"
      >{{ t('settings.plan.proNote') }}</p>

      <AppDialog
        v-model:visible="historyOpen"
        :header="t('settings.plan.history')"
        size="sm"
      >
        <EmptyState
          v-if="historyFailed"
          variant="error"
          compact
          :level="3"
          :title="t('common.loadErrorTitle')"
          :loading="historyLoading"
          @action="retryPayments"
        />
        <p
          v-else-if="historyLoading"
          class="muted"
          role="status"
        >{{ t('common.loading') }}</p>
        <p
          v-else-if="payments.length === 0"
          class="muted"
        >{{ t('settings.plan.noPayments') }}</p>
        <ul
          v-else
          ref="paymentList"
          class="payments"
          tabindex="-1"
        >
          <li
            v-for="payment in payments"
            :key="payment.id"
          >
            <span class="payment-main">
              <span>{{ t(`plan.kinds.${payment.offer}`) }}</span>
              <span class="amount">{{ money(payment.amountCents, payment.currency) }}</span>
            </span>
            <span class="muted">
              {{ shortDate(payment.paidAt || payment.createdAt) }}<template v-if="payment.method"> · {{ t(`settings.plan.methods.${payment.method}`) }}</template>
              · {{ payment.refundedAt ? t('settings.plan.refunded', { date: shortDate(payment.refundedAt) }) : t(`settings.plan.statuses.${statusGroup(payment.status)}`) }}
            </span>
            <span
              v-if="payment.withdrawableUntil"
              class="payment-withdraw"
            >
              <span>{{ t('settings.plan.withdrawHelp', { date: shortDate(payment.withdrawableUntil) }) }}</span>
              <AppButton
                :label="t('settings.plan.withdraw')"
                class="btn-text btn-danger btn-sm"
                :loading="busy === 'withdraw'"
                @click="askWithdraw(payment)"
              />
            </span>
          </li>
        </ul>
      </AppDialog>
    </template>
  </SettingsGroup>
</template>

<script setup>
import { formatMoney } from '../../utils/money.js'
import { formatLongDate } from '../../utils/dates.js'
import { formatShortDate } from '../admin/adminCall.js'
import { useDateTag } from '../../composables/useDateTag.js'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import SettingsRow from './SettingsRow.vue'
import SettingsGroup from './SettingsGroup.vue'
import AppDialog from '../ui/AppDialog.vue'
import AppButton from '../ui/AppButton.vue'
import EmptyState from '../ui/EmptyState.vue'
import api from '../../services/api.js'
import { useToast } from '../../services/toast.js'
import { useConfirm } from '../../services/confirm.js'
import { plan, refresh } from '../../services/plan.js'
import { hasPurchases, planLine } from '../../utils/planStatus.js'
import { focusNext } from '../../utils/focusNext.js'
import { PRO_SALES } from '../../config/app.js'

const { t, locale } = useI18n()
const router = useRouter()
const toast = useToast()
const confirm = useConfirm()

const busy = ref('')
const historyOpen = ref(false)
const historyLoading = ref(false)
const historyFailed = ref(false)
const payments = ref([])

// A linha tocada some depois de cancelar, desistir ou começar o teste: o foco
// vai para onde o resultado aparece, senão volta ao começo da página
const currentRow = ref(null)
const paymentList = ref(null)
// O aviso traz data, valor e e-mail: os 4 s de sempre não dão para ler
const RESULT_LIFE = 8000

const tag = useDateTag()
const longDate = value => formatLongDate(value, tag.value)
const shortDate = value => formatShortDate(value, locale.value)
const money = (cents, currency = 'BRL') => formatMoney(cents, tag.value, currency)

const current = computed(() => (plan.value?.pro ? plan.value.current : null))
const currentName = computed(() => (current.value ? t(`plan.kinds.${current.value.kind}`) : t('settings.plan.free')))

const validity = computed(() => {
  const { key, kind, dates } = planLine(plan.value)
  return t(`settings.plan.${key}`, {
    name: kind ? t(`plan.kinds.${kind}`) : '',
    date: longDate(dates.date),
    end: longDate(dates.end)
  })
})

const endedText = computed(() => {
  if (plan.value?.pro || !plan.value?.endedAt) return ''
  return t('settings.plan.ended', { date: longDate(plan.value.endedAt) })
})

const trialAvailable = computed(() => Boolean(plan.value?.trial?.available) && !plan.value?.pro)
// Mensal do Mercado Pago que ainda cobra, mesmo sem dar Pro agora
const subscription = computed(() => plan.value?.subscription ?? null)
const cancelText = part => t(`settings.plan.cancelStates.${subscription.value.status}.${part}`, { date: longDate(subscription.value.nextChargeAt) })

// Compra ainda no prazo de desistência (a mais recente primeiro, como vem da API)
const withdrawable = computed(() => payments.value.find(payment => payment.withdrawableUntil) ?? null)

const statusGroup = status => (status === 'approved' ? 'paid'
  : ['rejected', 'cancelled'].includes(status) ? 'declined'
    : ['refunded', 'charged_back'].includes(status) ? 'reversed'
      : 'pending')

// Vale uma vez por conta: um toque sem querer não pode gastar o teste
function askTrial() {
  confirm.require({
    header: t('settings.plan.trialTitle'),
    message: t('settings.plan.trialMessage'),
    acceptLabel: t('settings.plan.trialStart'),
    rejectLabel: t('settings.plan.trialLater'),
    accept: startTrial
  })
}

async function startTrial() {
  busy.value = 'trial'
  try {
    const { endsAt } = await api.startTrial()
    await refresh()
    toast.add({ severity: 'success', detail: t('settings.plan.trialStarted', { date: longDate(endsAt) }) })
    focusNext(currentRow)
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message })
  } finally {
    busy.value = ''
  }
}

async function manageAppStore() {
  if (import.meta.env.MODE !== 'app' || PRO_SALES !== 'apple') return
  const { manage } = await import('../../services/native/purchases.js')
  await manage().catch(error => toast.add({ severity: 'error', detail: error.message }))
  await refresh().catch(() => { /* a Conta atualiza na próxima abertura */ })
}

function askCancel() {
  confirm.require({
    header: t('settings.plan.cancelTitle'),
    message: cancelText('message'),
    acceptLabel: t('settings.plan.cancelConfirm'),
    rejectLabel: t('settings.plan.keep'),
    acceptClass: 'btn-danger',
    accept: cancel
  })
}

async function cancel() {
  busy.value = 'cancel'
  try {
    const { endsAt } = await api.cancelSubscription()
    await refresh()
    toast.add({ severity: 'success', life: RESULT_LIFE, detail: endsAt ? t('settings.plan.canceled', { date: longDate(endsAt) }) : t('settings.plan.canceledNow') })
    focusNext(currentRow)
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message })
  } finally {
    busy.value = ''
  }
}

async function loadPayments() {
  historyLoading.value = true
  try {
    payments.value = (await api.planPayments()).payments
    historyFailed.value = false
  } catch {
    historyFailed.value = true
  } finally {
    historyLoading.value = false
  }
}

async function retryPayments() {
  const button = document.activeElement
  await loadPayments()
  if (historyFailed.value) focusNext({ value: button })
  else focusNext(historyOpen.value ? paymentList : currentRow)
}

function openHistory() {
  historyOpen.value = true
  loadPayments()
}

// Quem pagou pelo Mercado Pago vê o botão de desistir sem abrir o histórico
// (o plano atual pode ser outro, com o que foi comprado na fila)
onMounted(() => {
  if (hasPurchases(plan.value)) loadPayments()
})

function askWithdraw(payment) {
  confirm.require({
    header: t('settings.plan.withdrawTitle'),
    message: t(payment.offer === 'monthly' ? 'settings.plan.withdrawMessageMonthly' : 'settings.plan.withdrawMessage', {
      amount: money(payment.amountCents, payment.currency)
    }),
    acceptLabel: t('settings.plan.withdrawConfirm'),
    rejectLabel: t('settings.plan.keep'),
    acceptClass: 'btn-danger',
    accept: () => withdraw(payment)
  })
}

async function withdraw(payment) {
  busy.value = 'withdraw'
  try {
    await api.withdrawPayment(payment.id)
    await Promise.all([refresh(), loadPayments()])
    toast.add({ severity: 'success', life: RESULT_LIFE, detail: t('settings.plan.withdrawn', { amount: money(payment.amountCents, payment.currency) }) })
    focusNext(historyOpen.value ? paymentList : currentRow)
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message })
  } finally {
    busy.value = ''
  }
}
</script>

<style scoped>
.ended-note,
.pro-note {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: rgba(var(--main-color-rgb), 0.08);
  color: var(--text-primary);
  font-size: var(--fs-sm);
  line-height: 1.45;
}

.pro-note {
  background: none;
  padding-top: 0;
  padding-bottom: 0;
  color: var(--text-secondary);
}

.muted {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.payments {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

/* Recebe o foco só por código, depois de carregar ou desistir */
.payments:focus {
  outline: none;
}

.payments li {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3) 0;
}

.payments li + li {
  border-top: 1px solid var(--border-color);
}

.payment-main {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  color: var(--text-primary);
  font-weight: 600;
  font-size: var(--fs-sm);
}

.amount {
  font-variant-numeric: tabular-nums;
}

.payment-withdraw {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  color: var(--text-muted);
  font-size: var(--fs-xs);
}
</style>
