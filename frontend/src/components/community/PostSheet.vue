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
            @report="reporting = reportOf(event.post)"
          />
        </div>

        <div
          ref="listEl"
          class="comments-area"
          role="group"
          :aria-label="t('posts.comments')"
          tabindex="-1"
        >
          <ul
            v-if="comments.length"
            class="comments"
            :aria-label="t('posts.comments')"
          >
            <li
              v-for="comment in comments"
              :id="`comment-${comment.id}`"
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
                  <!-- Quem escreveu lê o texto à vista: aqui, só o lembrete -->
                  <span
                    v-if="comment.mine && comment.hasSpoiler"
                    class="comment-flag"
                  >{{ t('review.spoiler') }}</span>
                </p>
                <button
                  v-if="isCovered(comment)"
                  type="button"
                  class="link-btn"
                  @click="showSpoiler(comment)"
                >{{ t('review.showSpoiler') }}</button>
                <p
                  v-else
                  class="comment-text"
                  tabindex="-1"
                >{{ comment.body }}</p>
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
                @click="reporting = { kind: 'comment', targetId: comment.id }"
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
        </div>

        <p
          class="sr-only"
          role="status"
        >{{ announcement }}</p>

        <form
          class="composer"
          novalidate
          @submit.prevent="send"
        >
          <CommentInput
            ref="composer"
            v-model="draft"
            v-model:spoiler="hasSpoiler"
            input-id="post-comment"
            :label="t('posts.write')"
            :error="error"
            @submit="send"
          >
            <template #action>
              <AppButton
                type="submit"
                :label="t('posts.send')"
                class="btn-primary"
                :loading="sending"
                :disabled="!draft.trim()"
              />
            </template>
          </CommentInput>
        </form>
      </div>
    </AppDialog>
  </Teleport>
  <ReportDialog
    v-if="reporting"
    v-bind="reporting"
    visible
    @update:visible="reporting = null"
  />
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppDialog from '../ui/AppDialog.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import EmptyState from '../ui/EmptyState.vue'
import CommentInput from '../form/CommentInput.vue'
import IconButton from '../form/IconButton.vue'
import ReaderAvatar from '../ReaderAvatar.vue'
import ReaderName from '../ReaderName.vue'
import ReportDialog from '../review/ReportDialog.vue'
import CommunityFeedItem from './CommunityFeedItem.vue'
import api from '../../services/api.js'
import { confirmDiscard, useConfirm } from '../../services/confirm.js'
import { openedPost, setCommentCount } from '../../services/posts.js'
import { useToast } from '../../services/toast.js'
import { commentLimit } from '../../utils/commentLimit.js'
import { feedItem } from '../../utils/feedGroups.js'
import { focusNext } from '../../utils/focusNext.js'
import { timeAgo } from '../../utils/relativeTime.js'

/** Um post e os comentários dele. Abre por openPost() (services/posts.js), de qualquer tela. */
const { t, locale } = useI18n()
const route = useRoute()
const toast = useToast()
const confirm = useConfirm()

const visible = ref(false)
const event = ref(null)
const comments = ref([])
const loading = ref(false)
const failed = ref('')
const draft = ref('')
const hasSpoiler = ref(false)
const error = ref('')
const sending = ref(false)
const reporting = ref(null)
const shownSpoilers = ref(new Set())
const announcement = ref('')
const composer = ref(null)
const listEl = ref(null)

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
  hasSpoiler.value = false
  error.value = ''
  announcement.value = ''
  shownSpoilers.value = new Set()
  load()
}, { immediate: true })

// Um link daqui (perfil, livro) leva a outra tela: a janela não vai junto
watch(() => route.fullPath, () => { visible.value = false })

function discardDraft() {
  return draft.value.trim() ? confirmDiscard(t) : true
}

/** O que o ReportDialog precisa: a resenha tem a própria denúncia. */
function reportOf({ type, id }) {
  return type === 'review' ? { kind: 'review', reviewId: id } : { kind: 'update', targetId: id }
}

const spoilerKey = comment => `comment:${comment.id}`
const isCovered = comment => comment.hasSpoiler && !comment.mine && !shownSpoilers.value.has(spoilerKey(comment))
const rowOf = comment => document.getElementById(`comment-${comment.id}`)

async function showSpoiler(comment) {
  shownSpoilers.value = new Set(shownSpoilers.value).add(spoilerKey(comment))
  await nextTick()
  rowOf(comment)?.querySelector('.comment-text')?.focus({ preventScroll: true })
}

function setComments(list, message) {
  comments.value = list
  setCommentCount(event.value.post, list.length)
  announcement.value = message
}

async function send() {
  if (!draft.value.trim() || sending.value) return
  // O aviso do limite já está embaixo do campo
  if (commentLimit(draft.value).over) {
    composer.value?.focus()
    return
  }
  sending.value = true
  error.value = ''
  announcement.value = ''
  try {
    const created = await api.addComment(event.value.post, { body: draft.value, hasSpoiler: hasSpoiler.value })
    setComments([...comments.value, created], t('posts.sent'))
    draft.value = ''
    hasSpoiler.value = false
    await nextTick()
    rowOf(created)?.scrollIntoView({ block: 'center' })
  } catch (err) {
    error.value = err.message
  } finally {
    sending.value = false
    // O botão ficou desligado e perdeu o foco: segue no campo
    composer.value?.focus()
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
      announcement.value = ''
      try {
        await api.deleteComment(comment.id)
        setComments(comments.value.filter(other => other.id !== comment.id), t('posts.deleted'))
        // A lixeira saiu da tela com o comentário; no campo, o teclado do celular abriria
        focusNext(listEl)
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
.comment-flag,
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

.comments-area:focus,
.comment-text:focus {
  outline: none;
}

.comments-area:focus-visible,
.comment-text:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

/* Sempre à mão, embaixo da lista que rola */
.composer {
  position: sticky;
  bottom: calc(-1 * var(--space-6));
  margin: 0 calc(-1 * var(--space-6)) calc(-1 * var(--space-6));
  padding: var(--space-3) var(--space-6);
  border-top: 1px solid var(--separator);
  background: var(--bg-panel);
}

.composer .btn {
  min-height: 44px;
}
</style>
