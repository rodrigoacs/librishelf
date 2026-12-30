<template>
  <PeopleList
    :people="people"
    v-bind="$attrs"
  >
    <template #meta="{ person: reader }">
      {{ t('discover.books', { n: reader.totalBooks }, reader.totalBooks) }}
      <template v-if="reader.commonBooks"> · <strong>{{ t('discover.common', { n: reader.commonBooks }, reader.commonBooks) }}</strong></template>
      <!-- Antes não aparecia nada: parecia que o botão Seguir tinha sumido -->
      <span
        v-if="!reader.followStatus && !reader.acceptsFollowers"
        class="not-accepting"
      >{{ t('discover.notAccepting') }}</span>
    </template>
    <template #actions="{ person: reader }">
      <span
        v-if="reader.followStatus === 'accepted'"
        class="status-pill ok"
      >{{ t('discover.following') }}</span>
      <span
        v-else-if="reader.followStatus === 'pending'"
        class="status-pill"
      >{{ t('communityView.pending') }}</span>
      <AppButton
        v-else-if="reader.acceptsFollowers"
        :label="t('discover.follow')"
        icon="pi pi-user-plus"
        class="btn-sm btn-outlined"
        :loading="busy === reader.username"
        @click="follow(reader)"
      />
      <router-link
        :to="{ name: 'public-library', params: { username: reader.username } }"
        class="see-shelf"
      >{{ t('discover.see_shelf') }}</router-link>
    </template>
  </PeopleList>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '../../services/toast.js'
import api from '../../services/api.js'
import AppButton from '../ui/AppButton.vue'
import PeopleList from './PeopleList.vue'

/**
 * Leitores com o botão Seguir (Encontrar leitores e o feed vazio). O resto dos
 * atributos (carregando, erro, vazio) vai para a PeopleList. Emite "followed".
 */
defineOptions({ inheritAttrs: false })
defineProps({
  people: { type: Array, required: true }
})
const emit = defineEmits(['followed'])

const { t } = useI18n()
const toast = useToast()
const busy = ref('')

async function follow(reader) {
  busy.value = reader.username
  try {
    const { status } = await api.follow(reader.username)
    reader.followStatus = status
    toast.add({ severity: 'success', detail: t(status === 'accepted' ? 'discover.followed' : 'discover.requested', { name: reader.username }), life: 3000 })
    emit('followed')
  } catch (err) {
    toast.add({ severity: 'error', detail: err.message, life: 4000 })
  } finally {
    busy.value = ''
  }
}
</script>

<style scoped>
.not-accepting {
  display: block;
}

.see-shelf {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  white-space: nowrap;
}

.see-shelf:hover {
  color: var(--text-primary);
}

/* Celular: uma ação por linha, para o nome e os números caberem. O nome já
   leva à estante */
@media (max-width: 639.98px) {
  .see-shelf:not(:only-child) {
    display: none;
  }
}
</style>
