<template>
  <!-- Atalhos do Início: cada linha só quando faz sentido -->
  <GroupedList v-if="resume || pendingRequests > 0">
    <!-- Pulou os primeiros passos (pacote 42): retoma de onde parou -->
    <GroupedRow
      v-if="resume"
      :label="t('home.resumeOnboarding')"
      icon="pi pi-compass"
      tone="green"
      :to="{ name: 'onboarding' }"
    />
    <GroupedRow
      v-if="pendingRequests > 0"
      :label="t('home.requestsRow')"
      :aria-label="t('home.pendingRequests', { n: pendingRequests }, pendingRequests)"
      icon="pi pi-user-plus"
      tone="blue"
      :badge="pendingRequests"
      :to="{ name: 'community', query: { tab: 'requests' } }"
    />
  </GroupedList>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import GroupedList from '../ui/GroupedList.vue'
import GroupedRow from '../ui/GroupedRow.vue'
import { currentUser } from '../../services/session.js'
import { pendingRequests } from '../../services/social.js'
import { canResumeOnboarding } from '../../utils/onboarding.js'

const { t } = useI18n()
const resume = computed(() => canResumeOnboarding(currentUser.value))
</script>
