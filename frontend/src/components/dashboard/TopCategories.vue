<template>
  <!-- Rosca das categorias da estante, em SVG (anima só transform/opacity) -->
  <div
    ref="target"
    class="genres"
    :class="{ 'in-view': inView }"
  >
    <h2 class="section-title">{{ t('dashboard.favoriteGenres') }}</h2>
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
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useInView } from '../../composables/useInView.js'
import { colorsFor } from '../../utils/tagColors.js'

const props = defineProps({
  // [{ name, count }]
  topTags: { type: Array, default: () => [] }
})

defineEmits(['open-tag'])

const { t } = useI18n()
const { target, inView } = useInView()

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
</script>

<style scoped>
.genres {
  padding: var(--card-pad);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.genres h2 {
  margin: 0 0 var(--space-3);
}

.no-data {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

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
  .donut,
  .legend li {
    transition: none;
  }
}
</style>
