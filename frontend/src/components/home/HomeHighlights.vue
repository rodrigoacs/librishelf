<template>
  <!-- O que pede atenção hoje: a meta (ou o ano) e o empréstimo vencido -->
  <div
    v-if="yearCard || late"
    class="highlights"
  >
    <router-link
      v-if="yearCard"
      :to="{ name: read > 0 ? 'year' : 'dashboard' }"
      class="highlight goal"
      data-press
    >
      <span class="goal-head">
        <strong>{{ yearCard.title }}</strong>
        <span
          v-if="goal"
          class="muted"
        >{{ t('home.goalCount', { n: read, goal }) }}</span>
      </span>
      <ProgressBar
        v-if="goal"
        :value="read"
        :max="goal"
      />
      <span
        v-if="read > 0"
        class="muted"
      >{{ t('home.seeYear') }}</span>
    </router-link>

    <router-link
      v-if="late"
      :to="{ name: 'loans' }"
      class="highlight late"
      data-press
    >
      <BookCover
        class="late-cover"
        aria-hidden="true"
        :book-id="late.bookId"
        :version="late.coverVersion"
        :title="late.title"
        :author="late.authors || ''"
      />
      <span class="late-text">
        <strong>{{ t('home.lateWith', { title: late.title, name: late.borrower }) }}</strong>
        <span class="late-when">
          <i
            class="pi pi-clock"
            aria-hidden="true"
          ></i>
          {{ lateText }}
        </span>
      </span>
      <i
        class="pi pi-chevron-right chevron"
        aria-hidden="true"
      ></i>
    </router-link>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BookCover from '../BookCover.vue'
import ProgressBar from '../ui/ProgressBar.vue'
import { daysSince } from '../../utils/dates.js'

/**
 * Cartões do Início logo depois da leitura: quanto falta para a meta (sem
 * meta, os lidos do ano) e o empréstimo vencido há mais tempo. Sem nada a
 * dizer, não aparece.
 */
const props = defineProps({
  goal: { type: Number, default: null },
  read: { type: Number, default: 0 },
  year: { type: Number, required: true },
  // Empréstimos em aberto, do prazo mais antigo para o mais novo (como a API manda)
  loans: { type: Array, default: () => [] }
})

const { t } = useI18n()

const yearCard = computed(() => {
  if (props.goal) {
    const left = props.goal - props.read
    return { title: left > 0 ? t('home.goalLeft', { n: left }, left) : t('home.goalReached', { year: props.year }) }
  }
  return props.read > 0 ? { title: t('home.yearCount', { n: props.read, year: props.year }, props.read) } : null
})

const overdue = computed(() => props.loans.filter(loan => loan.overdue))
const late = computed(() => overdue.value[0] ?? null)
const lateText = computed(() => {
  const days = Math.max(1, daysSince(late.value.dueOn))
  const more = overdue.value.length - 1
  return [t('home.lateSince', { n: days }, days), more > 0 ? t('home.lateMore', { n: more }) : ''].filter(Boolean).join(' · ')
})
</script>

<style scoped>
.highlights {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
  gap: var(--space-3);
}

.highlight {
  display: flex;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  color: var(--text-primary);
  text-decoration: none;
}

.highlight:hover {
  background: var(--bg-hover);
}

.highlight:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.highlight strong {
  font-weight: 600;
}

.goal {
  flex-direction: column;
  justify-content: center;
}

.goal-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
}

.muted {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
}

.goal-head .muted {
  white-space: nowrap;
}

.late {
  align-items: center;
  box-shadow: inset 0 0 0 1px rgba(var(--red-rgb), 0.6);
}

.late-cover {
  flex: none;
  width: 2.5rem;
}

.late-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.late-when {
  color: var(--red);
  font-size: var(--fs-sm);
}

.late-when .pi {
  font-size: 0.9em;
}

.chevron {
  color: var(--text-muted);
  font-size: var(--fs-footnote);
}
</style>
