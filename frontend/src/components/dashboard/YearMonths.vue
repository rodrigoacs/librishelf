<template>
  <!-- Leituras por mês: o título já diz o melhor mês e só ele tem cor. As
       barras são HTML (animam só transform); a tabela com os números é de quem usa -->
  <div
    ref="target"
    class="months"
    :class="{ 'in-view': inView }"
  >
    <div class="card-head">
      <h2>{{ title }}</h2>
      <span
        v-if="summary.total > 0"
        class="card-note"
      >{{ t('dashboard.monthAverage', { n: formatAverage(summary.average) }) }}</span>
    </div>
    <p
      v-if="summary.total === 0"
      class="no-data"
    >{{ t('dashboard.noMonthData', { year }) }}</p>
    <ol
      v-else
      class="bars"
      aria-hidden="true"
    >
      <li
        v-for="(count, index) in months"
        :key="index"
        :class="{ best: count === summary.max }"
      :style="{ '--h': count / summary.max, '--i': index }"
      >
        <button
          type="button"
          class="bar-col"
          tabindex="-1"
          :disabled="!count"
          @click="$emit('open-month', index + 1)"
        >
          <span class="bar-track">
            <span class="bar-fill"></span>
            <span
              v-if="count"
              class="bar-value"
            >{{ count }}</span>
          </span>
          <span class="bar-label">{{ monthInitials[index] }}</span>
        </button>
      </li>
    </ol>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDateTag } from '../../composables/useDateTag.js'
import { useInView } from '../../composables/useInView.js'
import { monthNames } from '../../utils/dates.js'
import { monthSummary } from '../../utils/yearMonths.js'

const props = defineProps({
  year: { type: Number, required: true },
  // Leituras por mês (12 números)
  months: { type: Array, required: true }
})

defineEmits(['open-month'])

const { t } = useI18n()
const dateTag = useDateTag()
const { target, inView } = useInView()

const summary = computed(() => monthSummary(props.months, props.year))
const title = computed(() => {
  if (summary.value.best === null) return t('dashboard.monthsCard')
  const name = monthNames(dateTag.value)[summary.value.best]
  return t('dashboard.bestMonth', { month: name.charAt(0).toUpperCase() + name.slice(1) })
})
const monthInitials = computed(() =>
  Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(dateTag.value, { month: 'narrow' })))
const formatAverage = value => Number(value).toLocaleString(dateTag.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<style scoped>
.months {
  display: flex;
  flex-direction: column;
  padding: var(--card-pad);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
}

.card-head h2 {
  margin: 0;
  font-size: var(--fs-body);
  font-weight: 600;
}

.card-note {
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
  white-space: nowrap;
}

.no-data {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.bars {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 6px;
  flex: 1;
  min-height: 190px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  background: none;
  color: var(--text-secondary);
  font: inherit;
  cursor: pointer;
}

.bar-col:disabled {
  cursor: default;
}

.bar-value {
  position: absolute;
  left: 50%;
  bottom: calc(var(--h) * 100% + 2px);
  transform: translateX(-50%);
  font-size: var(--fs-footnote);
  color: var(--text-secondary);
  opacity: 0;
  transition: opacity var(--dur-medium) var(--ease-standard);
  transition-delay: calc(var(--dur-long) + var(--i) * var(--stagger));
}

.bar-track {
  position: relative;
  flex: 1;
  width: 100%;
  margin-top: var(--space-5);
  /* Linha de base sob as barras */
  border-bottom: 1px solid var(--separator);
}

.bar-fill {
  position: absolute;
  inset: 0;
  border-radius: 3px 3px 0 0;
  background: color-mix(in srgb, var(--text-secondary) 45%, transparent);
  transform-origin: bottom;
  transform: scaleY(0);
  transition: transform var(--dur-long) var(--ease-spring);
  transition-delay: calc(var(--i) * var(--stagger) * 1.5);
}

.bar-label {
  margin-top: var(--space-1);
  font-size: var(--fs-footnote);
}

.in-view .bar-fill {
  transform: scaleY(max(var(--h), 0.02));
}

.in-view .bar-value {
  opacity: 1;
}

.best .bar-fill {
  background: var(--main-color);
}

.best .bar-value,
.best .bar-label {
  color: var(--text-primary);
  font-weight: 700;
}

/* A média embaixo: ao lado, o título ("Fevereiro foi seu melhor mês") quebrava */
@media (max-width: 639.98px) {
  .card-head {
    flex-direction: column;
    gap: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar-fill,
  .bar-value {
    transition: none;
  }
}
</style>
