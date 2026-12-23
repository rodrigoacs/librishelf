<template>
  <section
    class="landing-faq"
    aria-labelledby="landing-faq-title"
  >
    <div>
      <h2
        id="landing-faq-title"
        class="landing-heading"
      >{{ t('landing.faq.title') }}</h2>
      <i18n-t
        keypath="landing.faq.contact"
        scope="global"
        tag="p"
        class="contact"
      >
        <template #email>
          <a :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a>
        </template>
      </i18n-t>
    </div>
    <div>
      <details
        v-for="item in ITEMS"
        :key="item"
      >
        <summary>{{ t(`landing.faq.${item}.question`) }}</summary>
        <p>{{ t(`landing.faq.${item}.answer`) }}</p>
      </details>
    </div>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { CONTACT_EMAIL } from '../../config/site.js'

const ITEMS = ['typing', 'skoob', 'privacy', 'app', 'renewal']

const { t } = useI18n()
</script>

<style scoped>
.landing-faq {
  display: grid;
  gap: var(--space-4) var(--space-8);
}

.contact {
  margin: 0;
  color: var(--text-secondary);
  line-height: 1.5;
}

.contact a {
  color: var(--main-color);
}

details {
  border-bottom: 1px solid var(--separator);
}

summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: 3.75rem;
  font-weight: 600;
  list-style: none;
  cursor: pointer;
}

summary::-webkit-details-marker {
  display: none;
}

summary::after {
  content: '';
  flex: none;
  width: 0.5rem;
  height: 0.5rem;
  margin-right: var(--space-1);
  border: solid var(--text-secondary);
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

[open] summary::after {
  transform: rotate(225deg);
}

summary:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

details p {
  max-width: 38rem;
  margin: 0;
  padding-bottom: var(--space-5);
  color: var(--text-secondary);
  line-height: 1.5;
}

@media (min-width: 1024px) {
  .landing-faq {
    grid-template-columns: 0.8fr 1.2fr;
  }
}
</style>
