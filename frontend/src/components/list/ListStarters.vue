<template>
  <section
    v-if="ideas.length"
    aria-labelledby="list-starters"
  >
    <h2
      id="list-starters"
      class="section-title sub"
    >{{ t('lists.starters.title') }}</h2>
    <GroupedList>
      <GroupedRow
        v-for="idea in ideas"
        :key="idea.id"
        :label="idea.title"
        :help="t(`lists.starters.${idea.id}Hint`, { n: idea.count }, idea.count)"
        :icon="ICONS[idea.id]"
      >
        <template #trailing>
          <AppButton
            :label="t('lists.starters.create')"
            :aria-label="`${t('lists.starters.create')}: ${idea.title}`"
            class="btn-secondary"
            :loading="busy === idea.id"
            :disabled="isOffline || Boolean(busy)"
            @click="create(idea)"
          />
        </template>
      </GroupedRow>
    </GroupedList>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import GroupedList from '../ui/GroupedList.vue'
import GroupedRow from '../ui/GroupedRow.vue'
import api from '../../services/api.js'
import { isOffline } from '../../services/network.js'
import { useToast } from '../../services/toast.js'

/**
 * Listas que já nascem com livros da estante: "Próximas leituras" (o Quero
 * ler) e "Lidos em <ano>". Some a que não tem livro ou já foi criada.
 */
const props = defineProps({ lists: { type: Array, required: true } })
const emit = defineEmits(['created'])

const { t } = useI18n()
const toast = useToast()

const ICONS = { want: 'pi pi-bookmark', year: 'pi pi-calendar' }

const starters = ref([])
const busy = ref('')
const ideas = computed(() => starters.value
  .map(starter => ({ ...starter, title: t(`lists.starters.${starter.id}`, { year: starter.year }) }))
  .filter(idea => idea.count > 0 && !props.lists.some(list => list.title === idea.title)))

async function create(idea) {
  busy.value = idea.id
  try {
    emit('created', (await api.createList({ title: idea.title, starter: idea.id })).list)
  } catch (error) {
    toast.add({ severity: 'error', detail: error.message })
  } finally {
    busy.value = ''
  }
}

onMounted(async () => {
  try {
    starters.value = (await api.getListStarters()).starters
  } catch {
    // São só sugestões: sem elas, a tela segue igual
  }
})
</script>

<style scoped>
.section-title {
  margin: 0 0 var(--space-3);
}
</style>
