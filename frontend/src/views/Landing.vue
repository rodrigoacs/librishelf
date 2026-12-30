<template>
  <div class="page landing">
    <PublicBar class="landing-bar">
      <nav
        class="landing-nav"
        :aria-label="t('landing.nav.label')"
      >
        <router-link
          v-for="section in SECTIONS"
          :key="section.id"
          :to="{ hash: `#${section.hash}` }"
        >{{ t(`landing.nav.${section.id}`) }}</router-link>
      </nav>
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
        <div class="hero-side">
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
      </div>
      <LandingShelves />
    </section>

    <section
      id="features"
      class="block"
      aria-labelledby="landing-walk-title"
    >
      <h2
        id="landing-walk-title"
        class="landing-heading"
      >{{ t('landing.walk.title') }}</h2>
      <LandingWalk />
    </section>

    <LandingPublicPage
      id="public-page"
      class="block"
    />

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
          :id="feature"
          :key="feature"
          :shots="[feature]"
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

    <LandingPricing
      id="pricing"
      class="block"
    />

    <LandingFaq
      id="faq"
      class="block"
    />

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
      <i18n-t
        keypath="landing.credit"
        scope="global"
        tag="p"
        class="credit"
      >
        <template #source>
          <a
            href="https://openlibrary.org"
            rel="noopener"
            target="_blank"
          >Open Library</a>
        </template>
      </i18n-t>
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
import LandingShelves from '../components/landing/LandingShelves.vue'
import LandingWalk from '../components/landing/LandingWalk.vue'
import LandingPublicPage from '../components/landing/LandingPublicPage.vue'
import LandingFeature from '../components/landing/LandingFeature.vue'
import LandingVanguarda from '../components/landing/LandingVanguarda.vue'
import LandingPricing from '../components/landing/LandingPricing.vue'
import LandingFaq from '../components/landing/LandingFaq.vue'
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
// Atalhos do topo (só no largo) → id da seção
const SECTIONS = [
  { id: 'features', hash: 'features' },
  { id: 'public', hash: 'public-page' },
  { id: 'pricing', hash: 'pricing' },
  { id: 'faq', hash: 'faq' }
]
const FEATURES = ['reading', 'import']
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
  /* O mesmo respiro acima e abaixo do rodapé */
  padding-bottom: var(--space-5);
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

/* A estante vai de ponta a ponta; o texto e o primeiro livro se alinham com o
   conteúdo por --edge (o % é a largura do herói) */
.landing > .hero {
  --edge: calc(var(--page-pad-x) + max(0px, (100% - 2 * var(--page-pad-x) - var(--page-max)) / 2));
  width: auto;
  max-width: none;
  margin-inline: calc(-1 * var(--page-pad-x));
}

.hero-text {
  display: grid;
  gap: var(--space-5) var(--space-8);
  padding-inline: var(--edge);
}

.landing-nav {
  display: none;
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
  margin: 0 0 var(--space-5);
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
  margin-top: var(--space-5);
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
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

.credit {
  width: 100%;
  margin: 0;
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
  /* "Sign in" e "Create account" sem quebrar em 360 px */
  .landing > .landing-bar {
    gap: var(--space-2);
  }

  .landing-bar > :is(.link-btn, .btn) {
    flex: none;
  }

  .landing-bar > .btn {
    padding-inline: var(--space-3);
  }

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

  .privacy {
    grid-template-columns: 1fr 1fr;
  }

  .features {
    grid-template-columns: 1fr 1fr;
  }

  /* A âncora para abaixo da barra presa (scrollBehavior lê esta margem) */
  .block {
    scroll-margin-top: calc(var(--space-8) * 1.5);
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

  .landing > .hero {
    margin-top: calc(-1 * var(--space-8));
  }

  .hero-text {
    grid-template-columns: 1.25fr 1fr;
    align-items: end;
  }

  /* Rodapé numa linha só, com o crédito das capas à direita. Espaço menor
     entre os links para caber já em 1024 px */
  .landing-footer {
    flex-wrap: nowrap;
    column-gap: var(--space-4);
    white-space: nowrap;
  }

  .landing-footer :deep(.legal-links) {
    gap: var(--space-1);
  }

  .credit {
    width: auto;
    margin-left: auto;
  }

  .landing-nav {
    display: flex;
    gap: var(--space-5);
    margin: 0 auto 0 var(--space-5);
  }

  .landing-nav a {
    padding: var(--space-3) 0;
    color: var(--text-secondary);
    text-decoration: none;
  }

  .landing-nav a:hover {
    color: var(--text-primary);
  }

  .landing-nav a:focus-visible {
    outline: var(--focus-ring);
    outline-offset: var(--focus-offset);
    border-radius: var(--radius-sm);
  }

  .landing-bar :deep(.public-bar-brand) {
    margin-right: 0;
  }

  /* No largo a coluna já limita a linha: o título quebra em três */
  .hero-title {
    max-width: none;
    font-size: calc(var(--fs-3xl) * 1.85);
  }
}
</style>
