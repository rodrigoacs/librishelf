<template>
  <section
    class="lifetime"
    aria-labelledby="lifetime-title"
  >
    <span class="kind">
      <i
        class="pi pi-flag"
        aria-hidden="true"
      ></i>
      {{ name }}
    </span>
    <h2
      id="lifetime-title"
      class="lifetime-title"
    >{{ t('plan.lifetime.title') }}</h2>
    <p>{{ t('plan.lifetime.text') }}</p>
  </section>

  <ProShortcuts :title="t('plan.lifetime.yours')" />
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import ProShortcuts from './ProShortcuts.vue'

/**
 * Quem tem o Pro para sempre não precisa de vitrine: vê que está tudo pago e
 * um atalho para cada recurso.
 */
defineProps({ name: { type: String, required: true } })
const { t } = useI18n()
</script>

<style scoped>
.lifetime {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-5);
  border-radius: var(--card-radius);
  background: var(--main-solid);
  color: var(--on-main);
}

.kind {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: 600;
}

.lifetime-title {
  margin: 0;
  color: inherit;
  font-family: var(--font-display);
  font-size: var(--fs-2xl);
  line-height: 1.2;
}

.lifetime p {
  margin: 0;
}
</style>
