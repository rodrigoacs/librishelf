<template>
  <div class="landing-walk">
    <div>
      <article
        v-for="step in STEPS"
        :key="step"
        ref="stepEls"
        class="step"
        :data-step="step"
        :aria-labelledby="`landing-walk-${step}`"
      >
        <h3 :id="`landing-walk-${step}`">{{ t(`landing.walk.${step}.title`) }}</h3>
        <p>{{ t(`landing.walk.${step}.text`) }}</p>
        <LandingShot
          class="inline-shot"
          :name="step"
        />
      </article>
    </div>

    <!-- No largo, um celular só acompanha a rolagem e troca de tela -->
    <div class="stage">
      <div class="phone">
        <LandingShot
          v-for="step in STEPS"
          :key="step"
          :name="step"
          :class="{ on: step === active }"
        />
      </div>
      <div
        class="progress"
        aria-hidden="true"
      >
        <i
          v-for="(step, index) in STEPS"
          :key="step"
          :class="{ on: index <= STEPS.indexOf(active) }"
        ></i>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import LandingShot from './LandingShot.vue'

/** Percurso pelos recursos. Cada passo tem o nome do print (shots.js). */
const STEPS = ['add', 'library', 'loans', 'year']

const { t } = useI18n()
const stepEls = ref([])
const active = ref(STEPS[0])
let observer = null

onMounted(() => {
  // A linha do meio da tela diz qual é o passo
  observer = new IntersectionObserver(entries => {
    const entry = entries.find(item => item.isIntersecting)
    if (entry) active.value = entry.target.dataset.step
  }, { rootMargin: '-50% 0px -50% 0px' })
  stepEls.value.forEach(el => observer.observe(el))
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.step + .step {
  margin-top: var(--space-8);
}

.step h3 {
  margin: 0 0 var(--space-3);
  font-family: var(--font-display);
  font-size: var(--fs-xl);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.step p {
  max-width: 34rem;
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-lg);
  line-height: 1.5;
}

.inline-shot {
  width: min(17rem, 78vw);
  margin: var(--space-6) auto 0;
}

.stage {
  display: none;
}

@media (min-width: 1024px) {
  .landing-walk {
    display: grid;
    grid-template-columns: 1fr 24rem;
    gap: var(--space-8);
  }

  .step {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 78vh;
  }

  .step + .step {
    margin-top: 0;
  }

  .step h3 {
    font-size: var(--fs-2xl);
  }

  .inline-shot {
    display: none;
  }

  /* A altura do celular cabe na janela, abaixo da barra do topo */
  .stage {
    --phone: min(18.5rem, calc((100vh - 10rem) * 0.46));
    position: sticky;
    top: calc(50vh - var(--phone) * 1.05);
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: start;
    gap: var(--space-4);
  }

  .phone {
    display: grid;
    width: var(--phone);
  }

  .phone > * {
    grid-area: 1 / 1;
    opacity: 0;
    transition: opacity var(--dur-medium) var(--ease-standard);
  }

  .phone > .on {
    opacity: 1;
  }

  .progress {
    display: flex;
    gap: var(--space-2);
  }

  .progress i {
    width: 2rem;
    height: var(--space-1);
    border-radius: var(--radius-pill);
    background: var(--bg-input);
  }

  .progress .on {
    background: var(--main-color);
  }
}

@media (prefers-reduced-motion: reduce) {
  .phone > * {
    transition: none;
  }
}
</style>
