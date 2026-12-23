<template>
  <section
    class="landing-public"
    aria-labelledby="landing-public-title"
  >
    <div>
      <h2
        id="landing-public-title"
        class="landing-heading"
      >{{ t('landing.publicPage.title') }}</h2>
      <p class="lead">{{ t('landing.publicPage.text') }}</p>
      <LandingChecks
        class="points"
        :items="POINTS.map(point => t(`landing.publicPage.points.${point}`))"
      />

      <label
        for="landing-public-name"
        class="label"
      >{{ t('landing.publicPage.try') }}</label>
      <div class="address">
        <span aria-hidden="true">{{ ADDRESS }}</span>
        <input
          id="landing-public-name"
          type="text"
          :value="typed"
          :placeholder="EXAMPLE_NAME"
          :maxlength="USERNAME_MAX"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          aria-describedby="landing-public-help"
          @input="onInput"
        />
      </div>
      <p
        id="landing-public-help"
        class="help"
      >{{ t('landing.publicPage.tryHelp') }}</p>
      <SignupLink />
    </div>

    <div
      class="preview"
      role="group"
      :aria-label="t('landing.publicPage.preview')"
    >
      <p class="bar">{{ ADDRESS }}{{ name }}</p>
      <div class="owner">
        <span
          class="avatar"
          aria-hidden="true"
        >{{ initial }}</span>
        <div>
          <strong>{{ t('landing.publicPage.libraryOf', { name }) }}</strong>
          <span>{{ t('landing.publicPage.numbers') }}</span>
        </div>
      </div>
      <div class="body">
        <h3>{{ t('landing.publicPage.reading') }}</h3>
        <ul class="reading">
          <li
            v-for="{ book, page, pages } in READING"
            :key="book.cover"
          >
            <span class="thumb">
              <LandingCover :book="book" />
            </span>
            <div>
              <strong>{{ book.title }}</strong>
              <ProgressBar
                :value="page"
                :max="pages"
                :label="book.title"
                size="xs"
              />
              <span>{{ t('landing.publicPage.page', { page, pages }) }}</span>
            </div>
          </li>
        </ul>
        <ul class="wall">
          <li
            v-for="book in WALL"
            :key="book.cover"
          >
            <LandingCover
              :book="book"
              :alt="book.title"
            />
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { cleanUsername, USERNAME_MAX } from '../../utils/landingDemo.js'
import ProgressBar from '../ui/ProgressBar.vue'
import { LANDING_BOOKS } from './shelfBooks.js'
import LandingChecks from './LandingChecks.vue'
import LandingCover from './LandingCover.vue'
import SignupLink from './SignupLink.vue'

/** Página pública: o que ela mostra e uma prévia com o nome que a pessoa digitar. */
const POINTS = ['off', 'search', 'anytime']
const ADDRESS = 'librishelf.com/u/'
const EXAMPLE_NAME = 'maria'
const titled = title => LANDING_BOOKS.find(book => book.title === title)
const READING = [
  { book: titled('Torto arado'), page: 148, pages: 264 },
  { book: titled('Duna'), page: 503, pages: 680 }
]
// Duas ou três fileiras cheias, conforme a largura
const WALL = LANDING_BOOKS.filter(book => !READING.some(item => item.book === book)).slice(0, 12)

const { t } = useI18n()
const typed = ref('')
const name = computed(() => typed.value || EXAMPLE_NAME)
const initial = computed(() => [...name.value][0].toUpperCase())

// O que o cadastro não aceita sai enquanto a pessoa digita, em vez de virar erro
function onInput(event) {
  typed.value = cleanUsername(event.target.value)
  event.target.value = typed.value
}
</script>

<style scoped>
.landing-public {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-7);
}

.lead {
  max-width: 34rem;
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-lg);
  line-height: 1.5;
}

.points {
  margin: var(--space-5) 0 var(--space-7);
}

.label {
  display: block;
  margin-bottom: var(--space-2);
  font-weight: 600;
}

.address {
  display: flex;
  align-items: center;
  max-width: 28rem;
  padding-left: var(--space-4);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-input);
}

.address:focus-within {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.address span {
  color: var(--text-secondary);
}

.address input {
  flex: 1;
  min-width: 0;
  min-height: 3rem;
  padding: 0 var(--space-3) 0 0;
  border: 0;
  outline: 0;
  background: none;
  color: var(--text-primary);
  font: inherit;
  font-weight: 600;
}

.address input::placeholder {
  color: var(--text-secondary);
}

.help {
  margin: var(--space-2) 0 var(--space-5);
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

.preview {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: calc(var(--radius-lg) * 1.5);
  background: var(--bg-panel);
}

.preview span {
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

.bar {
  margin: 0;
  padding: var(--space-3) var(--space-5);
  overflow: hidden;
  background: var(--bg-input);
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.owner {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-5);
}

.owner > div {
  min-width: 0;
}

.owner strong {
  display: block;
  font-family: var(--font-display);
  font-size: var(--fs-xl);
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.owner .avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 50%;
  background: rgba(var(--main-color-rgb), 0.2);
  color: var(--main-color);
  font-family: var(--font-display);
  font-size: var(--fs-xl);
  font-weight: 700;
}

.body {
  padding: var(--space-5);
  border-top: 1px solid var(--separator);
  background: var(--bg-app);
}

.body h3 {
  margin: 0 0 var(--space-3);
  font-size: var(--fs-body);
  font-weight: 600;
}

.reading,
.wall {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.reading li {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--bg-panel);
}

.reading li > div {
  display: grid;
  flex: 1;
  gap: var(--space-2);
  min-width: 0;
  font-size: var(--fs-subhead);
}

.thumb {
  flex: none;
  width: 2.75rem;
  height: 4.125rem;
}

.wall {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: var(--space-5);
}

.wall li {
  aspect-ratio: 2 / 3;
  min-width: 0;
}

@media (min-width: 640px) {
  .reading {
    grid-template-columns: 1fr 1fr;
  }

  .wall {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .landing-public {
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    align-items: center;
    gap: var(--space-8);
  }
}
</style>
