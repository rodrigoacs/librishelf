<template>
  <Teleport to="body">
    <AppDialog
      v-model:visible="visible"
      :header="t('finished.title')"
      :before-close="discardDraft"
      @hide="finishedBook = null"
    >
      <div
        v-if="book"
        class="sheet-stack"
      >
        <div class="book-head">
          <BookCover
            class="cover"
            aria-hidden="true"
            :book-id="book.id"
            :version="book.coverVersion"
            :title="book.title"
            :author="book.authors"
          />
          <div>
            <h3>{{ book.title }}</h3>
            <p>{{ book.authors }}</p>
          </div>
        </div>
        <BookRateBlock
          class="rate"
          :rating="rating"
          :saving="saving"
          @rate="rate"
        />
        <ReviewEditor
          ref="editor"
          :book-id="book.id"
        />
        <div class="finish-actions">
          <AppButton
            :label="t('finished.later')"
            class="btn-text btn-secondary"
            @click="close"
          />
          <AppButton
            :label="t(together ? 'finished.publishAndStory' : 'story.create')"
            icon="pi pi-image"
            :class="writing ? 'btn-outlined' : 'btn-primary'"
            :loading="making"
            @click="makeStory"
          />
        </div>
      </div>
    </AppDialog>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppDialog from '../ui/AppDialog.vue'
import BookCover from '../BookCover.vue'
import BookRateBlock from '../book/BookRateBlock.vue'
import ReviewEditor from '../review/ReviewEditor.vue'
import api from '../../services/api.js'
import { confirmDiscard } from '../../services/confirm.js'
import { finishedBook, openStory } from '../../services/story.js'
import { useToast } from '../../services/toast.js'
import { storyOf } from '../../utils/bookStory.js'

/** Logo depois de "Terminei" no Início: nota, resenha e a imagem para stories. Tudo opcional. */
const { t } = useI18n()
const route = useRoute()
const toast = useToast()

const visible = ref(false)
const book = ref(null)
const rating = ref(null)
const saving = ref(false)
const editor = ref(null)
const making = ref(false)

// Com a resenha em escrita o principal é publicá-la; a imagem pode ir junto
const writing = computed(() => Boolean(editor.value?.editing))
const together = computed(() => writing.value && editor.value.hasText)

watch(finishedBook, value => {
  if (!value) return
  book.value = value
  rating.value = value.rating ?? null
  visible.value = true
}, { immediate: true })

watch(() => route.fullPath, () => { visible.value = false })

function discardDraft() {
  return editor.value?.isDirty() ? confirmDiscard(t) : true
}

async function close() {
  if (await discardDraft()) visible.value = false
}

async function rate(value) {
  const previous = rating.value
  rating.value = value
  saving.value = true
  try {
    rating.value = (await api.setRating(book.value.id, value))?.rating ?? value
  } catch (error) {
    rating.value = previous
    toast.add({ severity: 'error', detail: error.message, life: 4000 })
  } finally {
    saving.value = false
  }
}

async function makeStory() {
  making.value = true
  try {
    // Não publicou: o motivo está no editor
    if (!(await (together.value ? editor.value.save() : discardDraft()))) return
  } finally {
    making.value = false
  }
  const story = storyOf({ ...book.value, rating: rating.value }, editor.value?.review)
  visible.value = false
  openStory(story)
}
</script>

<style scoped>
.book-head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.cover {
  flex: 0 0 3.5rem;
  width: 3.5rem;
}

.book-head h3 {
  margin: 0;
  font-family: var(--font-display);
}

.sheet-stack > .rate {
  padding-inline: 0;
}

.finish-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}

@media (max-width: 639.98px) {
  .finish-actions {
    flex-direction: column-reverse;
  }
}

.book-head p {
  margin: var(--space-1) 0 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}
</style>
