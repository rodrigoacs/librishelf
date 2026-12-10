<template>
  <!-- Resumo do ano no Painel, igual em toda largura: números do ano, barras
       do mês que crescem, a lista agrupada do Painel (slot) e a rosca das
       categorias. As barras e a rosca são HTML/SVG (animam só
       transform/opacity); a tabela com os números continua para leitor de
       tela. A partir de 1024 px, meses e categorias lado a lado. -->
  <section
    ref="root"
    class="year-overview"
    :class="{ 'in-view': inView }"
    :aria-label="t('dashboard.overviewLabel', { year })"
  >
    <dl class="tiles">
      <div class="tile">
        <dt class="stat-label">{{ t('dashboard.tileRead') }}</dt>
        <dd class="stat-value">{{ formatNumber(totals?.books ?? readInYear) }}</dd>
      </div>
      <div class="tile">
        <dt class="stat-label">{{ t('dashboard.tilePages') }}</dt>
        <dd class="stat-value">{{ totals ? formatNumber(totals.pages) : '–' }}</dd>
      </div>
      <div class="tile">
        <dt class="stat-label">{{ t('dashboard.tileRating') }}</dt>
        <dd class="stat-value">{{ totals?.averageRating ? formatAverage(totals.averageRating) : '–' }}</dd>
      </div>
    </dl>

    <div class="card months">
      <div class="card-head">
        <h3 class="section-title">{{ t('dashboard.monthsCard') }}</h3>
        <span
          v-if="readInYear > 0"
          class="card-note"
        >{{ t('dashboard.monthAverage', { n: formatAverage(monthAverage) }) }}</span>
      </div>
      <p
        v-if="readInYear === 0"
        class="no-data"
      >{{ t('dashboard.noMonthData', { year }) }}</p>
      <template v-else>
        <ol
          class="bars"
          aria-hidden="true"
        >
          <li
            v-for="(count, index) in months"
            :key="index"
            :style="{ '--h': count / maxMonth, '--i': index }"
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
                <span class="bar-value">{{ count }}</span>
              </span>
              <span class="bar-label">{{ monthInitials[index] }}</span>
            </button>
          </li>
        </ol>
      </template>
    </div>

    <!-- Lista agrupada do Painel (aviso de ISBN, retrospectiva, os números) -->
    <div class="after-months">
      <slot name="after-months" />
    </div>

    <div class="card genres">
      <h3 class="section-title">{{ t('dashboard.favoriteGenres') }}</h3>
      <p
        v-if="slices.length === 0"
        class="no-data"
      >{{ t('dashboard.noTagsData') }}</p>
      <div
        v-else
        class="donut-row"
      >
        <svg
          class="donut"
          viewBox="0 0 42 42"
          aria-hidden="true"
        >
          <circle
            class="donut-hole"
            cx="21"
            cy="21"
            r="15.915"
          />
          <circle
            v-for="slice in slices"
            :key="slice.name"
            class="donut-slice"
            cx="21"
            cy="21"
            r="15.915"
            :stroke="slice.color"
            :stroke-dasharray="`${slice.pct} ${100 - slice.pct}`"
            :stroke-dashoffset="25 - slice.start"
          />
        </svg>
        <ul class="legend">
          <li
            v-for="(slice, index) in slices"
            :key="slice.name"
            :style="{ '--i': index }"
          >
            <component
              :is="slice.other ? 'span' : 'button'"
              :type="slice.other ? undefined : 'button'"
              class="legend-item"
              @click="!slice.other && $emit('open-tag', slice.name)"
            >
              <span
                class="swatch"
                :style="{ background: slice.color }"
                aria-hidden="true"
              ></span>
              <span class="legend-name">{{ slice.label }}</span>
              <span class="legend-pct">{{ Math.round(slice.pct) }}%</span>
            </component>
          </li>
        </ul>
      </div>
    </div>

  </section>
</template>

<script setup>
import { useDateTag } from '../../composables/useDateTag.js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { colorsFor } from '../../utils/tagColors.js'
import { prefersReducedMotion } from '../../utils/motion.js'

const props = defineProps({
  year: { type: Number, required: true },
  // Leituras por mês (12 números)
  months: { type: Array, default: () => [] },
  readInYear: { type: Number, default: 0 },
  // [{ name, count }]
  topTags: { type: Array, default: () => [] },
  // GET /dashboard/year/:ano → totals (livros, páginas, nota média); null enquanto carrega
  totals: { type: Object, default: null }
})

defineEmits(['open-month', 'open-tag'])

const { t } = useI18n()
const dateLocale = useDateTag()
const monthInitials = computed(() =>
  Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(dateLocale.value, { month: 'narrow' })))
const maxMonth = computed(() => Math.max(1, ...props.months))
// Média por mês: no ano atual, só dos meses que já começaram
const monthAverage = computed(() => {
  const now = new Date()
  const months = props.year === now.getFullYear() ? now.getMonth() + 1 : 12
  return props.readInYear / months
})

// Rosca: as 4 maiores categorias e o resto em "Outras"
const DONUT_SLICES = 4
const slices = computed(() => {
  const tags = props.topTags.filter(tag => tag.count > 0)
  const total = tags.reduce((sum, tag) => sum + tag.count, 0)
  if (!total) return []
  const top = tags.slice(0, DONUT_SLICES)
  const rest = tags.slice(DONUT_SLICES).reduce((sum, tag) => sum + tag.count, 0)
  const colors = colorsFor(top.map(tag => tag.name))
  const list = top.map(tag => ({ name: tag.name, label: tag.name, count: tag.count, color: colors.get(tag.name) }))
  if (rest > 0) list.push({ name: '__other', label: t('dashboard.otherTags'), count: rest, color: 'var(--text-muted)', other: true })
  let start = 0
  return list.map(slice => {
    const pct = (slice.count / total) * 100
    const out = { ...slice, pct, start }
    start += pct
    return out
  })
})

const formatNumber = value => Number(value || 0).toLocaleString(dateLocale.value)
const formatAverage = value => Number(value).toLocaleString(dateLocale.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

// Barras e rosca crescem quando entram na tela (não lá embaixo, sem ninguém ver)
const root = ref(null)
const inView = ref(false)
let observer = null
onMounted(() => {
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    inView.value = true
    return
  }
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      inView.value = true
      observer.disconnect()
    }
  }, { threshold: 0.15 })
  if (root.value) observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.year-overview {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.after-months {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

/* Fora do celular, o mesmo espaço dos outros cartões do Painel até a meta */
@media (min-width: 640px) {
  .year-overview {
    margin-bottom: var(--space-6);
  }
}

/* Largo: meses e categorias lado a lado, a lista agrupada embaixo */
@media (min-width: 1024px) {
  .year-overview {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    grid-template-areas:
      "tiles tiles"
      "months genres"
      "after after";
    gap: var(--space-4);
  }

  .tiles {
    grid-area: tiles;
  }

  .months {
    grid-area: months;
  }

  .genres {
    grid-area: genres;
  }

  .after-months {
    grid-area: after;
  }

  /* As barras enchem o cartão (a altura vem da rosca ao lado) */
  .months {
    display: flex;
    flex-direction: column;
  }

  .bars {
    flex: 1;
    height: auto;
    min-height: 168px;
  }

  .donut {
    flex-basis: 140px;
    width: 140px;
    height: 140px;
  }
}

.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-2);
  margin: 0;
}

.tile {
  /* Rótulo de 13 px em cima e o número em serifa 26 embaixo */
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.tile dt {
  font-size: var(--fs-footnote);
}

.tile dd {
  margin: 0;
  font-size: 1.625rem;
  white-space: nowrap;
}

.card {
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

.card h3 {
  margin: 0;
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

/* Barras do mês */
.bars {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 6px;
  height: 168px;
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
  font-size: var(--fs-2xs);
  color: var(--text-secondary);
  opacity: 0;
  transition: opacity var(--dur-medium) var(--ease-standard);
  transition-delay: calc(var(--dur-long) + var(--i) * var(--stagger));
}

.bar-track {
  position: relative;
  flex: 1;
  width: 100%;
  margin-top: var(--space-4);
  /* Linha de base sob as barras */
  border-bottom: 1px solid var(--separator);
}

.bar-fill {
  position: absolute;
  inset: 0;
  border-radius: 3px 3px 0 0;
  background: var(--main-solid);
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

/* Rosca */
.donut-row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.donut {
  flex: 0 0 112px;
  width: 112px;
  height: 112px;
  opacity: 0;
  transform: rotate(-90deg) scale(0.7);
  transition: transform var(--dur-spring) var(--ease-spring), opacity var(--dur-medium) var(--ease-standard);
}

.in-view .donut {
  opacity: 1;
  transform: none;
}

.donut-hole {
  fill: none;
}

.donut-slice {
  fill: none;
  stroke-width: 6;
}

.legend {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.legend li {
  opacity: 0;
  transform: translate3d(8px, 0, 0);
  transition: transform var(--dur-medium) var(--ease-enter), opacity var(--dur-medium) var(--ease-enter);
  transition-delay: calc(var(--dur-medium) + var(--i) * var(--stagger) * 2);
}

.in-view .legend li {
  opacity: 1;
  transform: none;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: none;
  background: none;
  color: var(--text-primary);
  font: inherit;
  font-size: var(--fs-sm);
  text-align: left;
}

button.legend-item {
  cursor: pointer;
}

.swatch {
  flex-shrink: 0;
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.legend-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.legend-pct {
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .bar-fill,
  .bar-value,
  .donut,
  .legend li {
    transition: none;
  }
}
</style>
