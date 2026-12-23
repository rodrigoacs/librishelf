<template>
  <AppDialog
    v-model:visible="visible"
    size="xl"
    :dismissable="false"
    dialog-class="book-form-dialog"
    :aria-label="t('book.dialog_label')"
    :before-close="confirmLeave"
  >
    <div class="dialog-shell">
      <IconButton
        class="close-btn"
        icon="pi pi-times"
        :label="t('common.close')"
        @click="requestClose"
      />
      <template v-if="visible">
        <!-- v-show: voltar do formulário encontra a busca como estava -->
        <BookQuickAdd
          v-show="!manual"
          :key="formKey"
          id-prefix="new-book"
          :scan="scan"
          @saved="onSaved"
          @manual="draft => { manual = draft }"
          @open="openOwned"
          @cancel="visible = false"
        />
        <BookEditForm
          v-if="manual"
          ref="form"
          mode="create"
          id-prefix="new-book"
          :draft="manual"
          @saved="onSaved"
          @cancel="visible = false"
          @back="manual = null"
        />
      </template>
    </div>
  </AppDialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import AppDialog from './ui/AppDialog.vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import BookEditForm from './book/BookEditForm.vue'
import BookQuickAdd from './book/BookQuickAdd.vue'
import IconButton from './form/IconButton.vue'

/**
 * Adicionar livro: achar e confirmar (BookQuickAdd) ou preencher à mão
 * (BookEditForm), na mesma janela.
 */
const { t } = useI18n()
const router = useRouter()

const props = defineProps({
  visible: Boolean,
  // Abrir já lendo o código de barras (primeiros passos)
  scan: { type: Boolean, default: false }
})

const emit = defineEmits(['update:visible', 'save'])

const visible = ref(props.visible)
const form = ref(null)
// Rascunho do formulário completo; null = na busca
const manual = ref(null)

// Folha arrastada para baixo, X, Esc ou voltar do celular: com dados
// digitados ou lidos pelo código de barras, pergunta antes de descartar
function confirmLeave() {
  return form.value?.confirmLeave?.() ?? true
}

async function requestClose() {
  if (await confirmLeave()) visible.value = false
}
// Formulário novo a cada abertura
const formKey = ref(0)

watch(() => props.visible, value => {
  visible.value = value
  manual.value = null
  if (value) formKey.value++
})

watch(visible, value => emit('update:visible', value))

function onSaved(result) {
  emit('save', result)
  visible.value = false
}

// Já está na estante: abre o livro na Biblioteca
function openOwned(id) {
  visible.value = false
  router.push({ name: 'library', query: { book: id } })
}
</script>

<style>
/* Diálogos de livro (Adicionar livro e o livro aberto): mais altos que o padrão */
.book-form-dialog > .app-dialog-panel {
  max-height: min(92vh, 860px);
}

@media (max-width: 1023.98px) {
  .book-form-dialog > .app-dialog-panel {
    max-height: calc(100dvh - 2rem);
  }
}
</style>

<style scoped>
.dialog-shell {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: min(92vh, 860px);
}

.close-btn {
  position: absolute;
  top: 1rem;
  right: 1rem;
  z-index: 10;
}

@media (max-width: 1023.98px) {
  .dialog-shell {
    max-height: calc(100dvh - 2rem);
  }

  .close-btn {
    top: 0.75rem;
    right: 0.75rem;
  }
}

/* Celular (folha): o X na linha do título, logo abaixo da alça */
@media (max-width: 639.98px) {
  .dialog-shell {
    max-height: none;
    flex: 1;
  }

  .close-btn {
    top: calc(-1 * var(--space-2));
    right: 0.5rem;
  }
}
</style>
