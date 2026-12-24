<template>
  <!-- No body: pode abrir de dentro do livro, que deixa o resto da tela inerte -->
  <Teleport to="body">
    <AppDialog
      :visible="visible"
      :header="t('posts.comments')"
      :before-close="discardDraft"
      @update:visible="visible = $event"
      @hide="openedPost = null"
    >
      <div
        v-if="loading"
        class="sheet-stack"
        aria-busy="true"
        :aria-label="t('common.loading')"
      >
        <AppSkeleton height="5rem" />
        <AppSkeleton height="3rem" />
      </div>
      <EmptyState
        v-else-if="!event"
        variant="error"
        compact
        :level="3"
        :title="failed || t('communityView.load_error')"
        @action="load"
      />
      <div
        v-else
        class="post"
      >
        <p
          v-if="event.hidden"
          class="sheet-note danger"
        >{{ t('posts.hiddenPost') }}</p>
        <div
          class="post-event"
          :class="`kind-${item.type}`"
        >
          <CommunityFeedItem
            :item="item"
            :shown-spoilers="shownSpoilers"
            opened
            @reveal="key => shownSpoilers = new Set(shownSpoilers).add(key)"
            @report="reporting = { kind: 'update', id: event.post.id }"
          />
        </div>

        <ul
          v-if="comments.length"
          class="comments"
          :aria-label="t('posts.comments')"
        >
          <li
            v-for="comment in comments"
            :key="comment.id"
            class="comment"
          >
            <ReaderAvatar
              :username="comment.author.username"
              :avatar="comment.author.avatarVersion"
              size="feed"
            />
            <div class="comment-body">
              <p class="comment-head">
                <ReaderName
                  :username="comment.author.username"
                  :is-public="comment.author.isPublic"
                />
                <time :datetime="comment.createdAt">{{ timeAgo(comment.createdAt, { locale }) }}</time>
              </p>
              <p class="comment-text">{{ comment.body }}</p>
              <p
                v-if="comment.hidden"
                class="comment-hidden"
              >{{ t('posts.hiddenComment') }}</p>
            </div>
            <IconButton
              v-if="!comment.mine"
              icon="pi pi-flag"
              :label="t('comment.reportOf', { name: comment.author.username })"
              title
              @click="reporting = { kind: 'comment', id: comment.id }"
            />
            <IconButton
              v-if="comment.canDelete"
              icon="pi pi-trash"
              :label="t('comment.deleteOf', { name: comment.author.username })"
              title
              @click="askDelete(comment)"
            />
          </li>
        </ul>
        <p
          v-else
          class="no-comments"
        >{{ t('posts.empty') }}</p>

        <form
          class="composer"
          novalidate
          @submit.prevent="send"
        >
          <label
            :for="fieldId"
            class="sr-only"
          >{{ t('posts.write') }}</label>
          <textarea
            :id="fieldId"
            v-model="draft"
            rows="1"
            :maxlength="MAX_TEXT"
            :placeholder="t('posts.write')"
            :aria-describedby="error ? `${fieldId}-error` : undefined"
            @keydown.ctrl.enter.prevent="send"
            @keydown.meta.enter.prevent="send"
          ></textarea>
          <AppButton
            type="submit"
            :label="t('posts.send')"
            class="btn-primary"
            :loading="sending"
            :disabled="!draft.trim()"
          />
          <small
            v-if="error"
            :id="`${fieldId}-error`"
            class="composer-error"
            role="alert"
          >{{ error }}</small>
        </form>
      </div>
    </AppDialog>
  </Teleport>
  <ReportDialog
    v-if="reporting"
    :visible="true"
    :kind="reporting.kind"
    :target-id="reporting.id"
    @update:visible="reporting = null"
  />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppDialog from '../ui/AppDialog.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import EmptyState from '../ui/EmptyState.vue'
import IconButton from '../form/IconButton.vue'
import ReaderAvatar from '../ReaderAvatar.vue'
import ReaderName from '../ReaderName.vue'
import ReportDialog from '../review/ReportDialog.vue'
import CommunityFeedItem from './CommunityFeedItem.vue'
import api from '../../services/api.js'
import { confirmDiscard, useConfirm } from '../../services/confirm.js'
import { openedPost, setCommentCount } from '../../services/posts.js'
import { useToast } from '../../services/toast.js'
import { feedItem } from '../../utils/feedGroups.js'
import { timeAgo } from '../../utils/relativeTime.js'

/** Um post e os comentários dele. Abre por openPost() (services/posts.js), de qualquer tela. */
const { t, locale } = useI18n()
const route = useRoute()
const toast = useToast()
const confirm = useConfirm()

const MAX_TEXT = 1000
const fieldId = 'post-comment'

const visible = ref(false)
const event = ref(null)
const comments = ref([])
const loading = ref(false)
const failed = ref('')
const draft = ref('')
const error = ref('')
const sending = ref(false)
const reporting = ref(null)
const shownSpoilers = ref(new Set())

const item = computed(() => feedItem(event.value))

async function load() {
  const target = openedPost.value
  loading.value = true
  failed.value = ''
  event.value = null
  try {
    const result = await api.getPost(target)
    if (openedPost.value !== target) return
    comments.value = result.comments
    event.value = result.event
  } catch (err) {
    failed.value = err.message
  } finally {
    loading.value = false
  }
}

watch(openedPost, post => {
  visible.value = Boolean(post)
  if (!post) return
  draft.value = ''
  error.value = ''
  shownSpoilers.value = new Set()
  load()
}, { immediate: true })

// Um link daqui (perfil, livro) leva a outra tela: a janela não vai junto
watch(() => route.fullPath, () => { visible.value = false })

function discardDraft() {
  return draft.value.trim() ? confirmDiscard(t) : true
}

function setComments(list) {
  comments.value = list
  setCommentCount(event.value.post, list.length)
}

async function send() {
  if (!draft.value.trim() || sending.value) return
  sending.value = true
  error.value = ''
  try {
    const created = await api.addComment(event.value.post, draft.value)
    setComments([...comments.value, created])
    draft.value = ''
  } catch (err) {
    error.value = err.message
  } finally {
    sending.value = false
  }
}

function askDelete(comment) {
  confirm.require({
    header: t('posts.deleteTitle'),
    message: t('posts.deleteMessage'),
    icon: 'pi pi-exclamation-triangle',
    acceptClass: 'btn-danger',
    rejectClass: 'btn-text btn-secondary',
    acceptLabel: t('review.deleteConfirm'),
    rejectLabel: t('common.cancel'),
    accept: async () => {
      try {
        await api.deleteComment(comment.id)
        setComments(comments.value.filter(other => other.id !== comment.id))
      } catch (err) {
        toast.add({ severity: 'error', detail: err.message, life: 4000 })
      }
    }
  })
}
</script>

<style scoped>
.post,
.comments {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.post-event {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--separator);
}

.post-event :deep(.feed-body) {
  flex: 1;
  min-width: 0;
}

.comments {
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.comment-body {
  flex: 1;
  min-width: 0;
}

.comment-head,
.comment-text,
.comment-hidden,
.no-comments {
  margin: 0;
}

.comment-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--space-2);
  font-size: var(--fs-sm);
}

.comment-head time,
.comment-hidden,
.no-comments {
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}

.comment-text {
  line-height: 1.45;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* Sempre à mão, embaixo da lista que rola */
.composer {
  position: sticky;
  bottom: calc(-1 * var(--space-6));
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-2);
  margin: 0 calc(-1 * var(--space-6)) calc(-1 * var(--space-6));
  padding: var(--space-3) var(--space-6);
  border-top: 1px solid var(--separator);
  background: var(--bg-panel);
}

.composer textarea {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  max-height: 8rem;
  padding: 0.6rem var(--space-3);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-input);
  color: var(--text-primary);
  font: inherit;
  line-height: 1.4;
  resize: none;
  /* Cresce com o texto onde o navegador sabe; nos outros, rola */
  field-sizing: content;
}

.composer textarea:focus {
  outline: none;
  border-color: var(--main-color);
  box-shadow: var(--focus-glow);
}

.composer .btn {
  min-height: 44px;
}

.composer-error {
  flex-basis: 100%;
  color: var(--red);
}
</style>
