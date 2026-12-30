<template>
  <!-- Pedidos para seguir, em cima do feed: o primeiro já com a resposta à
       mão; o resto em "Ver todas" -->
  <section
    class="follow-requests"
    aria-labelledby="follow-requests-title"
  >
    <div class="requests-head">
      <h2 id="follow-requests-title">{{ t('menu.pending_requests', { n: people.length }, people.length) }}</h2>
      <button
        v-if="people.length > 1"
        type="button"
        class="link-btn tall"
        :aria-expanded="open"
        @click="open = !open"
      >{{ open ? t('communityView.requests_less') : t('communityView.requests_all') }}</button>
    </div>
    <ul>
      <li
        v-for="person in open ? people : people.slice(0, 1)"
        :key="person.username"
      >
        <ReaderAvatar
          :username="person.username"
          :avatar="person.avatarVersion ?? null"
        />
        <ReaderName
          class="name"
          :username="person.username"
          :is-public="person.isPublic"
        />
        <div class="answers btn-row">
          <AppButton
            :label="t('communityView.reject')"
            :aria-label="`${t('communityView.reject')} @${person.username}`"
            class="btn-sm btn-secondary"
            :disabled="busy === person.username"
            @click="emit('reject', person.username)"
          />
          <AppButton
            :label="t('communityView.accept')"
            :aria-label="`${t('communityView.accept')} @${person.username}`"
            class="btn-sm btn-primary"
            :loading="busy === person.username"
            @click="emit('accept', person.username)"
          />
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import ReaderAvatar from '../ReaderAvatar.vue'
import ReaderName from '../ReaderName.vue'

const props = defineProps({
  people: { type: Array, required: true },
  // Quem está sendo respondido agora
  busy: { type: String, default: '' },
  // Vindo do aviso do Início: já abre com todos
  expanded: { type: Boolean, default: false }
})
const emit = defineEmits(['accept', 'reject'])

const { t } = useI18n()
const open = ref(props.expanded)
</script>

<style scoped>
.follow-requests {
  padding: var(--space-3) var(--space-4) var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.requests-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: 44px;
}

.requests-head h2 {
  margin: 0;
  font-size: var(--fs-body);
  font-weight: 600;
}

.requests-head .link-btn {
  flex: none;
}

ul {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.name {
  flex: 999 1 auto;
  max-width: calc(100% - 3.5rem);
  margin-left: var(--space-1);
}

/* Nome comprido no celular: os botões descem e dividem a linha de baixo. Na
   mesma linha a sobra fica com o nome (999 contra 1) */
@media (max-width: 639.98px) {
  .answers {
    flex: 1 1 auto;
  }
}
</style>
