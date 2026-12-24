<template>
  <span class="activity">
    <PageAction
      :label="t('activity.title')"
      :aria-label="unreadActivity ? t('activity.openNew', { n: unreadActivity }, unreadActivity) : t('activity.title')"
      icon="pi pi-bell"
      round
      secondary
      aria-haspopup="dialog"
      @click="open = true"
    />
    <span
      v-if="unreadActivity"
      class="badge"
      aria-hidden="true"
    >{{ unreadActivity > 9 ? '9+' : unreadActivity }}</span>
  </span>

  <AppDialog
    v-model:visible="open"
    :header="t('activity.title')"
  >
    <div
      v-if="loading && !items.length"
      class="sheet-stack"
      aria-busy="true"
      :aria-label="t('common.loading')"
    >
      <AppSkeleton
        v-for="n in 4"
        :key="n"
        height="3.5rem"
      />
    </div>
    <EmptyState
      v-else-if="failed"
      variant="error"
      compact
      :level="3"
      :title="t('communityView.load_error')"
      @action="load"
    />
    <EmptyState
      v-else-if="!items.length"
      icon="pi pi-bell"
      compact
      :level="3"
      :title="t('activity.emptyTitle')"
      :text="t('activity.emptyText')"
    />
    <ul
      v-else
      class="notices"
    >
      <li
        v-for="item in items"
        :key="`${item.kind}:${item.post?.type}:${item.post?.id}:${item.at}`"
      >
        <button
          type="button"
          class="notice-row"
          :class="{ unread: item.unread }"
          @click="choose(item)"
        >
          <AvatarStack :people="item.actors" />
          <span class="notice-main">
            <span class="notice-line">
              <span
                v-if="item.unread"
                class="sr-only"
              >{{ t('activity.new') }}</span>
              {{ activityText(item, t) }}
              <strong v-if="item.post">{{ item.post.title }}</strong>
            </span>
            <span
              v-if="item.body"
              class="notice-body"
            >{{ item.body }}</span>
            <time :datetime="item.at">{{ timeAgo(item.at, { locale }) }}</time>
          </span>
        </button>
      </li>
    </ul>
  </AppDialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppDialog from '../ui/AppDialog.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import AvatarStack from '../ui/AvatarStack.vue'
import EmptyState from '../ui/EmptyState.vue'
import PageAction from '../ui/PageAction.vue'
import api from '../../services/api.js'
import { openPost } from '../../services/posts.js'
import { unreadActivity } from '../../services/social.js'
import { activityText } from '../../utils/activity.js'
import { timeAgo } from '../../utils/relativeTime.js'

/** Sino da Comunidade: curtidas, comentários, respostas e seguidores novos. */
const open = defineModel('open', { type: Boolean, default: false })
const emit = defineEmits(['followers'])
const { t, locale } = useI18n()

const items = ref([])
const loading = ref(false)
const failed = ref(false)

async function load() {
  loading.value = true
  failed.value = false
  try {
    items.value = (await api.getActivity()).items
    // Abriu = viu; os novos seguem marcados até fechar
    if (unreadActivity.value) {
      await api.markActivitySeen()
      unreadActivity.value = 0
    }
  } catch {
    failed.value = !items.value.length
  } finally {
    loading.value = false
  }
}

watch(open, value => { if (value) load() }, { immediate: true })

function choose(item) {
  open.value = false
  if (item.post) openPost(item.post)
  else emit('followers')
}
</script>

<style scoped>
.activity {
  position: relative;
  display: inline-flex;
}

.badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.3rem;
  border-radius: var(--radius-pill);
  background: var(--badge);
  color: #fff;
  font-size: var(--fs-2xs);
  font-weight: 700;
  line-height: 1.25rem;
  text-align: center;
  pointer-events: none;
}

.notices {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0 calc(-1 * var(--space-3));
  padding: 0;
  list-style: none;
}

.notice-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.notice-row.unread {
  background: rgba(var(--main-color-rgb), 0.08);
}

.notice-row:hover {
  background: var(--bg-hover);
}

.notice-row:focus-visible {
  outline: var(--focus-ring);
  outline-offset: -2px;
}

.notice-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  line-height: 1.4;
}

.notice-line strong {
  font-family: var(--font-display);
  font-weight: 600;
}

.notice-body {
  overflow: hidden;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-main time {
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
}
</style>
