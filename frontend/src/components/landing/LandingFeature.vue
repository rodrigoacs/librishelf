<template>
  <article
    class="landing-feature"
    :class="{ wide: shots.length > 1 }"
    :aria-labelledby="`landing-feature-${id}`"
  >
    <div class="feature-text">
      <h3 :id="`landing-feature-${id}`">{{ t(`landing.features.${id}.title`) }}</h3>
      <p>{{ t(`landing.features.${id}.text`) }}</p>
    </div>
    <!-- O celular sobe da borda de baixo do cartão: só o topo da tela aparece -->
    <div class="feature-window">
      <LandingShot
        v-for="shot in shots"
        :key="shot"
        :name="shot"
      />
    </div>
  </article>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import LandingShot from './LandingShot.vue'

/** Cartão de recurso: título, texto curto e um ou dois prints recortados. */
defineProps({
  id: { type: String, required: true },
  shots: { type: Array, required: true }
})

const { t } = useI18n()
</script>

<style scoped>
.landing-feature {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: calc(var(--radius-lg) * 1.5);
  background: var(--bg-panel);
}

.feature-text {
  padding: var(--space-6) var(--space-6) var(--space-5);
}

.feature-text h3 {
  margin: 0 0 var(--space-2);
  font-family: var(--font-display);
  font-size: var(--fs-xl);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.feature-text p {
  margin: 0;
  max-width: 34rem;
  color: var(--text-secondary);
  font-size: var(--fs-body);
  line-height: 1.5;
}

.feature-window {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: var(--space-4);
  height: 19rem;
  margin-top: auto;
  padding: 0 var(--space-6);
  overflow: hidden;
  /* A tela some aos poucos na borda de baixo, em vez de um corte seco */
  mask-image: linear-gradient(to bottom, #000 72%, transparent);
}

.feature-window > * {
  flex: 0 0 13.5rem;
}

/* Dois celulares lado a lado cabem na largura do celular */
.wide .feature-window {
  gap: var(--space-3);
  padding: 0 var(--space-4);
}

.wide .feature-window > * {
  flex-basis: calc(50% - var(--space-2));
  max-width: 13.5rem;
}

@media (min-width: 640px) {
  .wide {
    grid-column: span 2;
  }
}

@media (min-width: 1024px) {
  /* Cartão largo (dois prints): texto à esquerda, celulares à direita */
  .wide {
    flex-direction: row;
    align-items: stretch;
  }

  .wide .feature-text {
    flex: 1 1 0;
    align-self: center;
    padding: var(--space-7);
  }

  /* Os celulares vão até o pé do cartão, que tem a altura da linha */
  .wide .feature-window {
    flex: 1.3 1 0;
    height: auto;
    min-height: 21rem;
    margin-top: var(--space-7);
  }

  .feature-window {
    height: 21rem;
  }

  .feature-window > * {
    flex-basis: 14.5rem;
  }

  .wide .feature-window {
    gap: var(--space-6);
  }

  .wide .feature-window > * {
    flex-basis: calc(50% - var(--space-3));
    max-width: 14.5rem;
  }
}
</style>
