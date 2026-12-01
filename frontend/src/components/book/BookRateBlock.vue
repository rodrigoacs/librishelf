<template>
  <!-- "Sua nota" em card (celular): o texto e "4 de 5" em cima, as 5
       estrelas de 44 px (grupo de rádio) e a legenda de como tirar a nota -->
  <section
    class="rate-block"
    aria-labelledby="rate-block-title"
  >
    <div class="rate-card">
      <div class="rate-head">
        <h3
          id="rate-block-title"
          class="rate-title"
        >{{ t('rating.yours') }}</h3>
        <span
          class="rate-value"
          aria-hidden="true"
        >{{ rating ? t('rating.outOf', { n: rating }) : t('rating.none') }}</span>
      </div>
      <StarRating
        :model-value="rating"
        size="xl"
        radio
        animated
        :disabled="saving"
        :label="t('rating.label')"
        @update:model-value="value => emit('rate', value)"
      />
    </div>
    <p class="grouped-footer">{{ t('rating.tapAgain') }}</p>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import StarRating from '../StarRating.vue'

/** "Sua nota" no livro aberto do celular, logo depois do cabeçalho. */
defineProps({
  rating: { type: Number, default: null },
  saving: { type: Boolean, default: false }
})
const emit = defineEmits(['rate'])

const { t } = useI18n()
</script>

<style scoped>
.rate-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.rate-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3) var(--space-4) var(--space-2);
  border-radius: var(--radius-lg);
  background: var(--bg-panel);
}

.rate-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
}

.rate-title {
  margin: 0;
  font-size: var(--fs-body);
  font-weight: 400;
}

.rate-value {
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
  font-variant-numeric: tabular-nums;
}

/* A primeira estrela alinha com o texto (o alvo de 44 px sobra à esquerda) */
.rate-card :deep(.star-rating) {
  flex-wrap: nowrap;
  margin-left: calc(-1 * var(--space-2));
}
</style>
