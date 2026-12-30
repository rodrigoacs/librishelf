<template>
  <!-- Cartão do perfil no topo da Conta: foto (tocar troca), nome, "e-mail ·
       confirmado" e, com a biblioteca pública, o cartão abre a página -->
  <section
    class="profile-card"
    aria-labelledby="settings-profile-name"
  >
    <button
      type="button"
      class="profile-photo"
      :aria-label="t('settings.profile.photoButton')"
      data-press
      @click="$emit('photo')"
    >
      <ReaderAvatar
        :username="user?.name || '?'"
        :avatar="avatar"
        size="card"
        solid
      />
    </button>
    <component
      :is="user?.isPublic ? RouterLink : 'div'"
      :to="user?.isPublic ? { name: 'public-library', params: { username: user?.name } } : undefined"
      class="profile-text"
      :class="{ 'is-link': user?.isPublic }"
    >
      <span class="profile-name-row">
        <h2 id="settings-profile-name">{{ user?.name }}</h2>
        <VanguardaBadge
          v-if="user?.badges?.includes('vanguarda')"
          class="profile-badge"
        />
      </span>
      <p class="profile-email">
        <span class="email-text">{{ user?.email }}</span>
        <span
          class="email-status"
          :class="emailVerified ? 'ok' : 'pending'"
        >{{ ' · ' + (emailVerified ? t('settings.profile.verified') : t('settings.account.notVerified')) }}</span>
      </p>
      <span
        v-if="user?.isPublic"
        class="sr-only"
      >{{ t('settings.profile.seeLibrary') }}</span>
      <i
        v-if="user?.isPublic"
        class="pi pi-chevron-right profile-chevron"
        aria-hidden="true"
      ></i>
    </component>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ReaderAvatar from '../ReaderAvatar.vue'
import VanguardaBadge from '../VanguardaBadge.vue'
import { currentUser as user, isEmailVerified as emailVerified } from '../../services/session.js'

defineEmits(['photo'])

const { t } = useI18n()
const avatar = computed(() => user.value?.avatarHidden ? null : (user.value?.avatarVersion ?? null))
</script>

<style scoped>
.profile-card {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.profile-photo {
  flex-shrink: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  cursor: pointer;
}

.profile-photo:focus-visible,
.profile-text.is-link:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.profile-text {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.profile-text.is-link {
  padding-right: var(--space-6);
  border-radius: var(--radius-md);
}

.profile-name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.profile-name-row h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.profile-email {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-subhead);
  line-height: 1.35;
}

.email-text {
  overflow-wrap: anywhere;
}

.email-status {
  white-space: nowrap;
}

.email-status.pending {
  color: var(--warning);
}

.profile-chevron {
  position: absolute;
  top: 50%;
  right: 0;
  color: var(--text-muted);
  font-size: var(--fs-footnote);
  transform: translateY(-50%);
}
</style>
