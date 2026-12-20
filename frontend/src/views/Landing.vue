<template>
  <div class="page landing">
    <PublicBar class="landing-bar">
      <router-link
        :to="{ name: 'login' }"
        class="link-btn tall"
      >{{ t('landing.login') }}</router-link>
      <SignupLink
        class="btn-sm"
        :label="t('landing.signupShort')"
      />
    </PublicBar>

    <section
      class="hero"
      aria-labelledby="landing-title"
    >
      <div class="hero-text">
        <h1
          id="landing-title"
          class="hero-title"
        >{{ t('landing.hero.title') }}</h1>
        <p class="hero-lead">{{ t('landing.hero.text') }}</p>
        <div
          ref="heroCta"
          class="hero-action"
        >
          <SignupLink class="btn-lg" />
          <p class="hero-note">{{ t('landing.hero.note') }}</p>
        </div>
        <LandingChecks
          class="hero-points"
          :items="HERO_POINTS.map(point => t(`landing.hero.points.${point}`))"
        />
      </div>

      <!-- Dois celulares numa prateleira: um em pé, o outro encostado nele -->
      <div class="shelf">
        <div class="shelf-books">
          <LandingShot
            class="book upright"
            name="home"
            eager
          />
          <LandingShot
            class="book leaning"
            name="library"
            eager
          />
        </div>
        <div
          class="plank"
          aria-hidden="true"
        ></div>
      </div>
    </section>

    <section
      class="block"
      aria-labelledby="landing-problems-title"
    >
      <h2
        id="landing-problems-title"
        class="landing-heading"
      >{{ t('landing.problems.title') }}</h2>
      <div class="problems">
        <article
          v-for="problem in PROBLEMS"
          :key="problem.id"
          class="problem"
          :aria-labelledby="`landing-problem-${problem.id}`"
        >
          <svg
            class="problem-icon"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              v-for="d in problem.icon"
              :key="d"
              :d="d"
            />
          </svg>
          <h3 :id="`landing-problem-${problem.id}`">{{ t(`landing.problems.${problem.id}.title`) }}</h3>
          <p>{{ t(`landing.problems.${problem.id}.text`) }}</p>
        </article>
      </div>
    </section>

    <section
      class="block"
      aria-labelledby="landing-features-title"
    >
      <h2
        id="landing-features-title"
        class="landing-heading"
      >{{ t('landing.features.title') }}</h2>
      <div class="features">
        <LandingFeature
          v-for="feature in FEATURES"
          :id="feature.id"
          :key="feature.id"
          :shots="feature.shots"
        />
      </div>
    </section>

    <LandingVanguarda class="block" />

    <section
      class="block privacy-block"
      aria-labelledby="landing-privacy-title"
    >
      <h2
        id="landing-privacy-title"
        class="landing-heading"
      >{{ t('landing.privacy.title') }}</h2>
      <LandingChecks
        class="privacy"
        :items="PRIVACY.map(item => t(`landing.privacy.${item}`))"
      />
    </section>

    <LandingPricing class="block" />

    <section
      ref="endCta"
      class="block closing"
      aria-labelledby="landing-closing-title"
    >
      <img
        class="closing-seal"
        src="/favicon.svg"
        alt=""
        width="72"
        height="72"
        loading="lazy"
      />
      <h2
        id="landing-closing-title"
        class="landing-heading"
      >{{ t('landing.closing') }}</h2>
      <SignupLink class="btn-lg" />
      <p class="hero-note">{{ t('landing.hero.note') }}</p>
    </section>

    <footer class="landing-footer">
      <LegalLinks />
      <a :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a>
      <a
        :href="INSTAGRAM.url"
        rel="noopener"
        target="_blank"
      >{{ t('landing.instagram', { handle: INSTAGRAM.handle }) }}</a>
    </footer>

    <LandingStickyCta
      v-if="heroCta && endCta"
      :hero="heroCta"
      :end="endCta"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PublicBar from '../components/PublicBar.vue'
import LegalLinks from '../components/legal/LegalLinks.vue'
import LandingShot from '../components/landing/LandingShot.vue'
import LandingFeature from '../components/landing/LandingFeature.vue'
import LandingVanguarda from '../components/landing/LandingVanguarda.vue'
import LandingPricing from '../components/landing/LandingPricing.vue'
import SignupLink from '../components/landing/SignupLink.vue'
import LandingChecks from '../components/landing/LandingChecks.vue'
import LandingStickyCta from '../components/landing/LandingStickyCta.vue'
import { CONTACT_EMAIL, INSTAGRAM } from '../config/site.js'

/**
 * Landing: a rota / para quem não tem sessão (views/Root.vue). Só promete o
 * que o plano grátis faz hoje; a conferência de cada afirmação está na
 * resposta do pacote da landing (e em marketing/instagram/LEIA-ME.md).
 */
const HERO_POINTS = ['barcode', 'goodreads', 'ads', 'languages']
// Ícones de traço, 24 × 24: duas fichas sobrepostas (cópia) e uma seta
// saindo da caixa (emprestado)
const PROBLEMS = [
  { id: 'duplicate', icon: ['M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z', 'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2'] },
  { id: 'loan', icon: ['M13 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7', 'M10 12h10', 'M17 9l3 3-3 3'] }
]
const FEATURES = [
  { id: 'add', shots: ['add'] },
  { id: 'reading', shots: ['reading'] },
  { id: 'public', shots: ['public'] },
  { id: 'stats', shots: ['dashboard', 'year'] },
  { id: 'import', shots: ['import'] }
]
const PRIVACY = ['ads', 'trackers', 'public', 'data']

const { t } = useI18n()
// Botão do herói e o fim da página: entre os dois, a barra de baixo aparece
const heroCta = ref(null)
const endCta = ref(null)
</script>

<style scoped>
.landing {
  /* Página de divulgação: conteúdo até 1200 px, no meio da tela (exceção à
     regra da largura toda, que vale para as telas do app). A .page já limita
     os filhos por --page-max (main.css). */
  --page-max: 75rem;
  display: flex;
  flex-direction: column;
  gap: calc(var(--space-8) * 1.5);
  overflow-x: clip;
}

.landing > * {
  width: 100%;
  margin-inline: auto;
}

/* A barra do topo vai de ponta a ponta; a marca e os botões se alinham com
   o conteúdo (o % do padding é a largura do conteúdo da página) */
.landing > .landing-bar {
  width: auto;
  margin-inline: calc(-1 * var(--page-pad-x));
  padding-inline: calc(var(--page-pad-x) + max(0px, (100% - var(--page-max)) / 2));
}

/* ---------- Herói ---------- */

.hero {
  display: grid;
  gap: var(--space-8);
  padding-top: var(--space-7);
}

.hero-title {
  max-width: 14ch;
  margin: 0;
  font-family: var(--font-display);
  font-size: calc(var(--fs-3xl) * 1.05);
  font-weight: 700;
  line-height: 1.02;
  letter-spacing: -0.025em;
  text-wrap: balance;
}

.hero-lead {
  max-width: 34rem;
  margin: var(--space-5) 0 var(--space-6);
  color: var(--text-secondary);
  font-size: var(--fs-lg);
  line-height: 1.5;
}

.hero-action {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
}

.hero-note {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

.hero-points {
  gap: var(--space-2) var(--space-6);
  margin-top: var(--space-6);
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
}

/* A prateleira: o celular da esquerda em pé; o da direita tomba sobre ele,
   girando no canto de baixo do lado para onde cai. Com 6° de giro, a quina
   de cima anda sen(6°) × altura (≈ 0,226 da largura) para a esquerda: é a
   folga que fica entre os dois no pé da prateleira. */
.shelf {
  --book: min(38vw, 15rem);
  --lean: -6deg;
  position: relative;
  justify-self: center;
  width: calc(var(--book) * 2.3);
  max-width: 100%;
}

/* Luz azul atrás dos celulares: o único brilho da página */
.shelf::before {
  content: '';
  position: absolute;
  inset: -15% -25% 0;
  background: radial-gradient(closest-side, rgba(var(--main-color-rgb), 0.35), transparent);
  pointer-events: none;
}

.shelf-books {
  position: relative;
  display: flex;
  align-items: flex-end;
}

.book {
  flex: 0 0 var(--book);
}

.leaning {
  margin-left: calc(var(--book) * 0.226);
  transform: rotate(var(--lean));
  transform-origin: bottom left;
  animation: tip var(--dur-spring) var(--ease-spring) 350ms both;
}

.upright {
  animation: rise var(--dur-long) var(--ease-enter) both;
}

@keyframes tip {
  from {
    transform: rotate(0deg);
  }
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(var(--space-4));
  }
}

@media (prefers-reduced-motion: reduce) {
  .leaning,
  .upright {
    animation: none;
  }
}

.plank {
  position: relative;
  height: var(--space-3);
  margin: 0 calc(-1 * var(--space-5));
  border-top: 1px solid var(--border-hover);
  border-radius: 0 0 var(--radius-sm) var(--radius-sm);
  background: var(--bg-input);
  box-shadow: var(--shadow-3);
}

/* ---------- Seções ---------- */

.landing :deep(.landing-heading),
.landing-heading {
  max-width: 24ch;
  margin: 0 0 var(--space-6);
  font-family: var(--font-display);
  font-size: var(--fs-2xl);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.problems {
  display: grid;
  gap: var(--space-4);
}

.problem {
  padding: var(--space-6);
  border: 1px solid var(--border-color);
  border-radius: calc(var(--radius-lg) * 1.5);
  background: var(--bg-panel);
}

.problem-icon {
  width: 2.75rem;
  height: 2.75rem;
  margin-bottom: var(--space-4);
  padding: var(--space-2);
  box-sizing: border-box;
  border-radius: var(--radius-md);
  background: rgba(var(--main-color-rgb), 0.16);
  fill: none;
  stroke: var(--main-color);
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.problem h3 {
  margin: 0 0 var(--space-2);
  font-family: var(--font-display);
  font-size: var(--fs-xl);
  font-weight: 600;
  line-height: 1.2;
}

.problem p {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-body);
  line-height: 1.5;
}

.features {
  display: grid;
  gap: var(--space-4);
}

/* Privacidade: as quatro garantias num bloco só (região comum) */
.privacy {
  gap: var(--space-5) var(--space-7);
  padding: var(--space-6);
  border: 1px solid var(--border-color);
  border-radius: calc(var(--radius-lg) * 1.5);
  background: var(--bg-panel);
  font-size: var(--fs-body);
}

.closing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-8) 0;
  text-align: center;
}

.closing .landing-heading {
  margin: 0 0 var(--space-2);
}

.closing-seal {
  width: 4.5rem;
  height: auto;
}

.landing-footer {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3) var(--space-5);
  padding-top: var(--space-5);
  border-top: 1px solid var(--separator);
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.landing-footer a {
  color: inherit;
}

.landing-footer a:hover {
  color: var(--main-color);
}

.landing-footer a:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

/* Celular: o botão principal na largura toda (alvo maior para o polegar) */
@media (max-width: 639.98px) {
  .hero-action .btn-lg,
  .closing .btn-lg {
    width: 100%;
  }

  .hero-action {
    justify-content: center;
  }
}

@media (pointer: coarse) {
  .landing-footer a {
    padding: var(--space-2) 0;
  }
}

@media (min-width: 640px) {
  /* Barra do topo presa: Entrar e Criar conta sempre à mão */
  .hero-points {
    grid-template-columns: repeat(2, max-content);
  }

  .landing-bar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--bg-app);
  }

  .hero-title {
    font-size: calc(var(--fs-3xl) * 1.4);
  }

  .problems,
  .privacy {
    grid-template-columns: 1fr 1fr;
  }

  .features {
    grid-template-columns: 1fr 1fr;
    grid-auto-flow: dense;
  }

  .landing :deep(.landing-heading),
  .landing-heading {
    font-size: var(--fs-3xl);
  }
}

@media (min-width: 1024px) {
  .landing {
    gap: calc(var(--space-8) * 2);
  }

  .hero {
    grid-template-columns: 1.1fr 1fr;
    align-items: center;
    padding-top: var(--space-8);
  }

  /* No largo a coluna já limita a linha: o título quebra em três */
  .hero-title {
    max-width: none;
    font-size: calc(var(--fs-3xl) * 1.85);
  }

  .shelf {
    --book: min(19vw, 15rem);
  }

  .features {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
