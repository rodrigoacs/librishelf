<template>
  <section
    class="text-queue"
    :aria-label="t(`admin.moderation.${kind}.queue`)"
    :aria-busy="loading ? 'true' : 'false'"
  >
    <template v-if="loading">
      <AppSkeleton
        v-for="n in 3"
        :key="n"
        height="120px"
      />
    </template>
    <EmptyState
      v-else-if="failed"
      variant="error"
      compact
      :level="3"
      :title="t('common.loadErrorTitle')"
      @action="load"
    />
    <p
      v-else-if="items.length === 0"
      class="empty-note"
    >
      <i
        class="pi pi-check-circle"
        aria-hidden="true"
      ></i>
      {{ t(`admin.moderation.${kind}.empty.${status}`) }}
    </p>
    <ul
      v-else
      class="cards"
    >
      <li
        v-for="item in items"
        :key="keyOf(item)"
        class="card"
      >
        <div class="info">
          <span class="head">
            <button
              type="button"
              class="person"
              @click="emit('open-user', item.userId)"
            >@{{ item.username }}</button>
            <AppTag :tone="item.hidden ? 'orange' : 'green'">{{ item.hidden ? t('admin.moderation.hidden') : t('admin.moderation.visible') }}</AppTag>
            <AppTag
              v-if="!item.active"
              tone="orange"
            >{{ t('admin.accounts.suspendedTag') }}</AppTag>
            <AppTag v-if="item.hasSpoiler">{{ t('review.spoiler') }}</AppTag>
          </span>
          <blockquote class="reported-text">{{ item.bio ?? item.body }}</blockquote>
          <span class="meta">
            <span
              v-if="item.reports.open"
              class="count open"
            >{{ t('admin.moderation.openCount', { n: item.reports.open }, item.reports.open) }}</span>
            <span
              v-else
              class="count"
            >{{ t('admin.moderation.totalCount', { n: item.reports.total }, item.reports.total) }}</span>
            <span>{{ item.reports.reasons.map(reason => t(`${source.reasons}.${reason}`)).join(', ') }}</span>
          </span>
          <ul
            v-if="item.reports.notes?.length"
            class="notes"
          >
            <li
              v-for="note in item.reports.notes"
              :key="note"
            >{{ note }}</li>
          </ul>
          <span class="btn-row">
            <AppButton
              v-if="kind === 'bios' || !item.hidden"
              :label="t(source.texts.remove)"
              :icon="kind === 'bios' ? 'pi pi-trash' : 'pi pi-eye-slash'"
              class="btn-danger btn-sm"
              :loading="busy === `${keyOf(item)}:remove`"
              :disabled="Boolean(busy)"
              @click="act(item, 'remove')"
            />
            <AppButton
              :label="t(item.hidden ? source.texts.restore : source.texts.keep)"
              icon="pi pi-check"
              class="btn-outlined btn-secondary btn-sm"
              :loading="busy === `${keyOf(item)}:keep`"
              :disabled="Boolean(busy)"
              @click="act(item, 'keep')"
            />
          </span>
        </div>
      </li>
    </ul>
    <p class="hint">{{ t(source.texts.hint) }}</p>
  </section>
</template>

<script setup>
import AppTag from '../ui/AppTag.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppButton from '../ui/AppButton.vue'
import AppSkeleton from '../ui/AppSkeleton.vue'
import EmptyState from '../ui/EmptyState.vue'
import api from '../../services/api.js'
import { useToast } from '../../services/toast.js'
import { LockedError, useAdminCall } from './adminCall.js'

/**
 * Textos denunciados: apresentações do perfil (kind="bios") ou comentários e
 * atualizações da leitura (kind="comments"). Manter zera as denúncias;
 * remover apaga a apresentação e só oculta o comentário.
 */
const props = defineProps({
  kind: { type: String, required: true }, // bios | comments
  status: { type: String, default: 'open' } // open | hidden | all
})
const emit = defineEmits(['open-user', 'changed'])
const { t } = useI18n()
const toast = useToast()
const call = useAdminCall()

const SOURCES = {
  bios: {
    load: status => api.adminBioReports(status),
    act: (item, action) => api.adminModerateBio(item.userId, action),
    reasons: 'avatar.reasons',
    texts: { remove: 'moderation.bioRemove', keep: 'moderation.bioKeep', restore: 'moderation.bioRestore', hint: 'moderation.bioHint', removed: 'moderation.bioRemovedDone', kept: 'moderation.bioKeptDone' }
  },
  comments: {
    load: status => api.adminCommentReports(status),
    act: (item, action) => api.adminModerateComment(item.kind, item.id, action === 'remove' ? 'hide' : 'keep'),
    reasons: 'review.reasons',
    texts: { remove: 'moderation.commentRemove', keep: 'moderation.commentKeep', restore: 'moderation.commentRestore', hint: 'moderation.commentHint', removed: 'moderation.commentRemovedDone', kept: 'moderation.commentKeptDone' }
  }
}
const source = computed(() => SOURCES[props.kind])
const keyOf = item => (item.kind ? `${item.kind}:${item.id}` : item.userId)

const items = ref([])
const loading = ref(true)
const failed = ref(false)
const busy = ref('')

async function load() {
  loading.value = true
  failed.value = false
  try {
    items.value = await call(() => source.value.load(props.status))
  } catch (error) {
    if (!(error instanceof LockedError)) failed.value = true
  } finally {
    loading.value = false
  }
}

async function act(item, action) {
  busy.value = `${keyOf(item)}:${action}`
  try {
    await call(() => source.value.act(item, action))
    toast.add({ severity: 'success', summary: t(action === 'remove' ? source.value.texts.removed : source.value.texts.kept), life: 3000 })
    emit('changed')
    await load()
  } catch (error) {
    if (!(error instanceof LockedError)) toast.add({ severity: 'error', detail: error.message })
  } finally {
    busy.value = ''
  }
}

watch(() => props.status, load)
onMounted(load)
</script>

<style scoped>
.text-queue {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr));
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  display: flex;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
}

.notes {
  margin: 0;
  padding-left: var(--space-4);
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.reported-text {
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  color: var(--text-primary);
  font-size: var(--fs-sm);
  line-height: 1.45;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.info {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.head,
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.meta {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
}

.person {
  padding: 0;
  border: none;
  background: none;
  color: var(--main-color);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.person:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.count.open {
  color: var(--text-primary);
  font-weight: 600;
}

.hint {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--fs-xs);
}

/* Os botões dividem a largura do cartão */
@media (max-width: 639.98px) {
  .info {
    flex: 1;
  }
}
</style>
