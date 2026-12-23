<template>
  <div class="page loans-page">
    <PullRefresh :state="pull" />
    <PageHeader
      :title="t('loans.title')"
      :back="{ name: 'library' }"
      :back-label="t('menu.library')"
      :subtitle="open?.length ? t('loans.out', { n: open.length }, open.length) : ''"
    />

    <div class="loans-content">
      <AppSkeleton
        v-if="loading && !open"
        height="180px"
      />
      <EmptyState
        v-else-if="loadError"
        variant="error"
        :title="loadError"
        :action-label="t('common.retry')"
        @action="load"
      />
      <EmptyState
        v-else-if="open && !open.length"
        icon="pi pi-arrow-up-right"
        :title="t('loans.empty.open')"
        :text="t('loans.emptyHint')"
      />

      <ul
        v-if="late.length"
        class="late-list"
        :aria-label="t('loans.overdue')"
      >
        <LoanItem
          v-for="loan in late"
          :key="loan.id"
          :loan="loan"
          :busy="returning === loan.id"
          @open="openBook(loan.bookId)"
          @returned="markReturned(loan)"
        >
          <template #actions>
            <AppButton
              :label="t('loans.nudge', { name: loan.borrower })"
              icon="pi pi-send"
              class="btn-secondary"
              @click="nudge(loan)"
            />
          </template>
        </LoanItem>
      </ul>

      <section
        v-if="onTime.length"
        aria-labelledby="loans-on-time"
      >
        <h2
          id="loans-on-time"
          class="group-title"
        >{{ t('loans.onTime') }}</h2>
        <ul class="loan-list">
          <LoanItem
            v-for="loan in onTime"
            :key="loan.id"
            :loan="loan"
            :busy="returning === loan.id"
            @open="openBook(loan.bookId)"
            @returned="markReturned(loan)"
          />
        </ul>
      </section>

      <GroupedList v-if="open">
        <GroupedFold
          v-model:open="returnedOpen"
          :label="t('loans.returned')"
          icon="pi pi-history"
          flush
        >
          <p
            v-if="returned && !returned.length"
            class="returned-note"
          >{{ t('loans.empty.returned') }}</p>
          <p
            v-else-if="!returned"
            class="returned-note"
          >{{ returnedError || t('common.loading') }}</p>
          <ul
            v-else
            class="loan-list"
          >
            <LoanItem
              v-for="loan in returned"
              :key="loan.id"
              :loan="loan"
              @open="openBook(loan.bookId)"
            />
          </ul>
        </GroupedFold>
        <GroupedRow
          v-for="total in summary?.totals"
          :key="total.currency"
          icon="pi pi-wallet"
          :label="t('loans.collectionValue')"
          :help="t('loans.paid', { amount: formatMoney(total.paidCents, dateTag, total.currency), n: total.books }, total.books)"
          :value="formatMoney(total.valueCents, dateTag, total.currency)"
        />
      </GroupedList>

      <ProNotice
        v-if="plan && !canUse('collector')"
        feature="collector"
        :readonly="Boolean(summary?.totals.length)"
        compact
      />
    </div>

    <BookDialog
      v-if="openedBookId"
      v-model="bookDialogOpen"
      :book-id="openedBookId"
      @updated="load"
      @deleted="load"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import api from '../services/api.js'
import { usePlan } from '../services/plan.js'
import { useToast } from '../services/toast.js'
import AppButton from '../components/ui/AppButton.vue'
import PageHeader from '../components/ui/PageHeader.vue'
import AppSkeleton from '../components/ui/AppSkeleton.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import GroupedFold from '../components/ui/GroupedFold.vue'
import GroupedList from '../components/ui/GroupedList.vue'
import GroupedRow from '../components/ui/GroupedRow.vue'
import LoanItem from '../components/loans/LoanItem.vue'
import BookDialog from '../components/BookDialog.vue'
import ProNotice from '../components/ProNotice.vue'
import PullRefresh from '../components/ui/PullRefresh.vue'
import { useDateTag } from '../composables/useDateTag.js'
import { usePullToRefresh } from '../composables/usePullToRefresh.js'
import { formatDay } from '../utils/dates.js'
import { formatMoney } from '../utils/money.js'
import { shareLink } from '../utils/share.js'

/**
 * Livros emprestados: os vencidos em cima, em cartão; os outros em lista; os
 * já devolvidos só quando a pessoa abre.
 */
const { t } = useI18n()
const { plan, canUse } = usePlan()
const toast = useToast()
const dateTag = useDateTag()

const open = ref(null)
const summary = ref(null)
const loading = ref(false)
const loadError = ref('')

const late = computed(() => (open.value ?? []).filter(loan => loan.overdue))
const onTime = computed(() => (open.value ?? []).filter(loan => !loan.overdue))

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    [open.value, summary.value] = await Promise.all([api.getLoans('open'), api.getCollectionSummary()])
    if (returnedOpen.value) await loadReturned()
  } catch (error) {
    loadError.value = error.message
  } finally {
    loading.value = false
  }
}

// Já devolvidos: a lista só vem quando a dobra abre
const returnedOpen = ref(false)
const returned = ref(null)
const returnedError = ref('')
async function loadReturned() {
  returnedError.value = ''
  try {
    returned.value = await api.getLoans('returned')
  } catch (error) {
    returnedError.value = error.message
  }
}
watch(returnedOpen, value => { if (value) loadReturned() })

const returning = ref(null)
async function markReturned(loan) {
  if (returning.value) return
  returning.value = loan.id
  try {
    await api.returnLoan(loan.id)
    toast.add({
      severity: 'success',
      detail: t('loans.returnedToast', { title: loan.title }),
      life: 6000,
      action: { label: t('common.undo'), onClick: () => undoReturn(loan) }
    })
    await load()
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    returning.value = null
  }
}

async function undoReturn(loan) {
  try {
    await api.reopenLoan(loan.id)
    await load()
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  }
}

// Quem pegou o livro é só um nome: a mensagem sai pronta e a pessoa escolhe a conversa
async function nudge({ borrower: name, title, lentOn }) {
  const result = await shareLink({ text: t('loans.nudgeText', { name, title, from: formatDay(lentOn, dateTag.value) }) })
  if (result === 'copied') toast.add({ severity: 'success', detail: t('loans.nudgeCopied', { name }), life: 5000 })
  if (result === 'failed') toast.add({ severity: 'error', detail: t('loans.nudgeFailed'), life: 4000 })
}

const openedBookId = ref(null)
const bookDialogOpen = ref(false)
function openBook(id) {
  openedBookId.value = id
  bookDialogOpen.value = true
}
watch(bookDialogOpen, value => { if (!value) load() })

// Puxar para atualizar (celular), como Biblioteca e Comunidade
const pull = usePullToRefresh(load)

onMounted(load)
</script>

<style scoped>
.loans-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.late-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.group-title {
  margin: 0 0 var(--space-3);
  font-size: var(--fs-body);
  font-weight: 600;
}

.loan-list {
  margin: 0;
  padding: 0;
  border-radius: var(--radius-group);
  background: var(--bg-panel);
  list-style: none;
}

.returned-note {
  margin: 0;
  padding: var(--space-2) var(--space-4) var(--space-4);
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}
</style>
