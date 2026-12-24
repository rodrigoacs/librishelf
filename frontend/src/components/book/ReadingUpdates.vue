<template>
  <section
    v-if="updates.length"
    class="reading-updates"
    aria-labelledby="reading-updates-title"
  >
    <h3
      id="reading-updates-title"
      class="section-title"
    >{{ t('updates.title') }}</h3>
    <ul class="updates">
      <li
        v-for="item in shown"
        :key="item.id"
        class="update"
      >
        <p class="update-head">
          <span>{{ [progressText({ ...item, pageCount }, t), timeAgo(item.createdAt, { locale })].filter(Boolean).join(' · ') }}</span>
          <AppTag
            v-if="item.hasSpoiler"
            tone="orange"
          >{{ t('review.spoiler') }}</AppTag>
        </p>
        <p class="update-text">{{ item.body }}</p>
        <p
          v-if="item.hidden"
          class="update-head"
        >{{ t('posts.hiddenPost') }}</p>
        <PostActions :post="{ type: 'update', id: item.id, mine: true, likeCount: item.likeCount, commentCount: item.commentCount }">
          <IconButton
            icon="pi pi-trash"
            :label="t('updates.delete')"
            title
            @click="askDelete(item)"
          />
        </PostActions>
      </li>
    </ul>
    <button
      v-if="updates.length > SHOWN && !all"
      type="button"
      class="link-btn"
      @click="all = true"
    >{{ t('updates.showAll', { n: updates.length }) }}</button>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppTag from '../ui/AppTag.vue'
import IconButton from '../form/IconButton.vue'
import PostActions from '../community/PostActions.vue'
import api from '../../services/api.js'
import { useConfirm } from '../../services/confirm.js'
import { useToast } from '../../services/toast.js'
import { progressText } from '../../utils/readingProgress.js'
import { timeAgo } from '../../utils/relativeTime.js'

/** O que a pessoa escreveu enquanto lia o livro (só o dono vê aqui; os outros, no feed). */
const props = defineProps({
  bookId: { type: Number, required: true },
  pageCount: { type: Number, default: null }
})
const { t, locale } = useI18n()
const toast = useToast()
const confirm = useConfirm()

const SHOWN = 3
const updates = ref([])
const all = ref(false)
const shown = computed(() => (all.value ? updates.value : updates.value.slice(0, SHOWN)))

// Extra do livro: com erro, a parte não aparece
async function load() {
  try {
    updates.value = (await api.getReadingUpdates(props.bookId)).updates
  } catch {
    // Fica o que já estava na tela
  }
}

function askDelete(item) {
  confirm.require({
    header: t('posts.deleteTitle'),
    message: t('updates.deleteMessage'),
    icon: 'pi pi-exclamation-triangle',
    acceptClass: 'btn-danger',
    rejectClass: 'btn-text btn-secondary',
    acceptLabel: t('review.deleteConfirm'),
    rejectLabel: t('common.cancel'),
    accept: async () => {
      try {
        await api.deleteReadingUpdate(props.bookId, item.id)
        updates.value = updates.value.filter(other => other.id !== item.id)
      } catch (error) {
        toast.add({ severity: 'error', detail: error.message, life: 4000 })
      }
    }
  })
}

onMounted(load)
defineExpose({ load })
</script>

<style scoped>
.reading-updates,
.updates {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.updates {
  margin: 0;
  padding: 0;
  list-style: none;
}

.section-title,
.update-head,
.update-text {
  margin: 0;
}

.update {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3) var(--space-4) var(--space-1);
  border-radius: var(--radius-group);
  background: var(--bg-panel);
}

.update-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

.update-text {
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
