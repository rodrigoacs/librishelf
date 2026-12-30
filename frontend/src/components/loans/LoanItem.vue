<template>
  <!-- Um empréstimo: tocar no livro abre; o botão registra a devolução. O
       vencido vem em cartão próprio, com o prazo em primeiro lugar. -->
  <li
    class="loan-item"
    :class="{ late }"
  >
    <button
      type="button"
      class="loan-book"
      data-press
      @click="emit('open')"
    >
      <BookCover
        class="loan-cover"
        aria-hidden="true"
        :book-id="loan.bookId"
        :version="loan.coverVersion"
        :title="loan.title"
        :author="loan.authors || ''"
      />
      <span class="loan-text">
        <span
          v-if="late"
          class="loan-late"
        >
          <i
            class="pi pi-clock"
            aria-hidden="true"
          ></i>
          {{ dueText }}
        </span>
        <span class="loan-title">{{ loan.title }}</span>
        <span class="muted loan-who">
          <span>{{ who }}</span>
          <template v-if="when">
            <span class="loan-dot"> · </span>
            <span>{{ when }}</span>
          </template>
        </span>
        <span
          v-if="!late && !loan.returnedOn"
          class="muted loan-since"
        >{{ t('loans.since', { from: day(loan.lentOn) }) }}</span>
      </span>
      <i
        v-if="loan.remind && !loan.returnedOn"
        class="pi pi-bell loan-bell"
        role="img"
        :title="t('loans.reminderOn')"
        :aria-label="t('loans.reminderOn')"
      ></i>
    </button>
    <div
      v-if="!loan.returnedOn"
      class="loan-actions btn-row"
    >
      <AppButton
        :label="returnLabel"
        :aria-label="`${returnLabel}: ${loan.title}`"
        :class="late ? 'btn-primary' : 'btn-secondary'"
        :loading="busy"
        @click="emit('returned')"
      />
      <slot name="actions" />
    </div>
  </li>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import BookCover from '../BookCover.vue'
import { useDateTag } from '../../composables/useDateTag.js'
import { daysSince, formatDay } from '../../utils/dates.js'

const props = defineProps({
  loan: { type: Object, required: true },
  busy: { type: Boolean, default: false }
})
const emit = defineEmits(['open', 'returned'])

const { t } = useI18n()
const dateTag = useDateTag()
const day = text => formatDay(text, dateTag.value)

const late = computed(() => props.loan.overdue && !props.loan.returnedOn)
const returnLabel = computed(() => t(late.value ? 'loans.back' : 'loans.markReturned'))

const dueText = computed(() => {
  if (!props.loan.dueOn) return t('loans.noDue')
  const days = daysSince(props.loan.dueOn)
  if (days > 0) return t('home.lateSince', { n: days }, days)
  return days === 0 ? t('loans.dueToday') : t('loans.dueIn', { n: -days }, -days)
})

const who = computed(() => {
  const { borrower: name, lentOn } = props.loan
  return late.value ? t('loans.withSince', { name, from: day(lentOn) }) : t('loans.with', { name })
})
const when = computed(() => {
  const { lentOn, returnedOn } = props.loan
  if (returnedOn) return t('loans.returnedOn', { from: day(lentOn), to: day(returnedOn) })
  return late.value ? '' : dueText.value
})
</script>

<style scoped>
.loan-item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding-right: var(--space-4);
}

.loan-item + .loan-item:not(.late) {
  border-top: 0.5px solid var(--separator);
}

.loan-book {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-3) 0 var(--space-3) var(--space-4);
  border: none;
  background: none;
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.loan-book:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
  border-radius: var(--radius-group);
}

.loan-cover {
  flex: none;
  width: 40px;
}

.loan-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.loan-title {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.muted {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.loan-late {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--red);
  font-size: var(--fs-sm);
  font-weight: 600;
}

.loan-bell {
  color: var(--text-secondary);
}

.loan-actions {
  display: flex;
  flex: none;
  gap: var(--space-2);
}

.late {
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  box-shadow: inset 0 0 0 1px var(--red);
}

.late .loan-cover {
  width: 64px;
}

.late .loan-title {
  font-family: var(--font-display);
  font-size: var(--fs-title2);
  font-weight: 700;
  white-space: normal;
}

@media (max-width: 639.98px) {
  .loan-since,
  .loan-dot {
    display: none;
  }

  /* Com quem e até quando, cada um na sua linha: juntos, a frase quebrava no meio */
  .loan-who {
    display: flex;
    flex-direction: column;
    font-size: var(--fs-footnote);
  }

  .late {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    padding: 0 var(--space-4) var(--space-4);
  }

  .late .loan-book {
    padding: var(--space-4) 0;
  }
}
</style>
