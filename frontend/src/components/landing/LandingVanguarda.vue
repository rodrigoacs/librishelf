<template>
  <section
    v-if="state.visible"
    class="landing-vanguarda"
    aria-labelledby="landing-vanguarda-title"
  >
    <p class="tag">{{ t('landing.vanguarda.label') }}</p>
    <h2
      id="landing-vanguarda-title"
      class="landing-heading"
    >{{ t('landing.vanguarda.title') }}</h2>
    <ol class="steps">
      <li
        v-for="step in STEPS"
        :key="step"
      >{{ t(`landing.vanguarda.steps.${step}`) }}</li>
    </ol>
    <div class="action">
      <SignupLink class="btn-lg cta" />
      <i18n-t
        v-if="state.slotsLeft !== null"
        keypath="landing.vanguarda.slots"
        :plural="state.slotsLeft"
        tag="p"
        class="slots"
        role="status"
      >
        <template #n>
          <strong>{{ state.slotsLeft }}</strong>
        </template>
      </i18n-t>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import api from '../../services/api.js'
import { loadVanguarda } from '../../utils/vanguarda.js'
import SignupLink from './SignupLink.vue'

/**
 * Vanguarda: Pro vitalício para os primeiros que confirmam o e-mail e
 * cadastram 10 livros (backend/src/services/vanguardaService.js). As vagas
 * vêm do servidor; sem vagas ou sem resposta, o bloco não aparece.
 */
const STEPS = ['account', 'email', 'books']

const { t } = useI18n()
const state = ref({ visible: false, slotsLeft: 0 })

onMounted(async () => {
  state.value = await loadVanguarda(() => api.getVanguardaSlots())
})
</script>

<style scoped>
/* O único bloco em cor cheia da página: é a oferta com prazo (as vagas) */
.landing-vanguarda {
  padding: var(--space-7) var(--space-6);
  border-radius: calc(var(--radius-lg) * 1.5);
  background: var(--main-solid);
  color: var(--on-main);
}

.tag {
  display: inline-block;
  margin: 0 0 var(--space-4);
  padding: var(--space-1) var(--space-3);
  border: 1px solid currentColor;
  border-radius: var(--radius-pill);
  font-size: var(--fs-footnote);
  font-weight: 600;
}

h2 {
  max-width: 22ch;
  margin: 0;
  color: inherit;
}

.steps {
  display: grid;
  gap: var(--space-4);
  margin: var(--space-6) 0 0;
  padding: 0;
  list-style: none;
  counter-reset: step;
  font-size: var(--fs-body);
  line-height: 1.4;
}

.steps li {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding-top: 0.2rem;
  counter-increment: step;
}

/* Trilha ligando um passo ao próximo (vertical no celular) */
.steps li:not(:last-child)::after {
  content: '';
  position: absolute;
  top: calc(2rem + var(--space-1));
  bottom: calc(-1 * var(--space-4) + var(--space-1));
  left: calc(1rem - 1px);
  width: 2px;
  border-radius: var(--radius-pill);
  background: var(--on-main);
  opacity: 0.4;
}

/* Os passos são uma sequência de verdade: o número fica */
.steps li::before {
  content: counter(step);
  margin-top: -0.2rem;
  display: grid;
  place-items: center;
  flex: none;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  background: var(--on-main);
  color: var(--main-solid);
  font-family: var(--font-display);
  font-weight: 700;
}

.action {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-5);
  margin-top: var(--space-7);
}

/* Botão claro sobre o azul (o .btn padrão sumiria no fundo) */
.landing-vanguarda .cta {
  --btn-bg: var(--on-main);
  --btn-fg: var(--main-solid);
  --btn-border: var(--on-main);
}

.slots {
  margin: 0;
  font-size: var(--fs-body);
  font-variant-numeric: tabular-nums;
}

.slots strong {
  font-family: var(--font-display);
  font-size: var(--fs-xl);
}

@media (min-width: 1024px) {
  .landing-vanguarda {
    padding: var(--space-8) calc(var(--space-8) * 1.5);
  }

  .steps {
    grid-template-columns: repeat(3, minmax(0, 14rem));
    gap: var(--space-6);
  }

  .steps li {
    flex-direction: column;
    padding-top: 0;
  }

  .steps li::before {
    margin-top: 0;
  }

  /* No largo a trilha corre na horizontal, do número ao próximo */
  .steps li:not(:last-child)::after {
    top: calc(1rem - 1px);
    bottom: auto;
    left: calc(2rem + var(--space-2));
    right: calc(-1 * var(--space-6) + var(--space-2));
    width: auto;
    height: 2px;
  }
}

@media (max-width: 639.98px) {
  .landing-vanguarda .cta {
    width: 100%;
  }
}
</style>
