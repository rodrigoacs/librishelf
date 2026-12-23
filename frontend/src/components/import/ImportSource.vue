<template>
  <div class="import-source">
    <fieldset class="sources">
      <legend class="section-title sub">{{ t('import.sourceTitle') }}</legend>
      <label
        v-for="item in SOURCES"
        :key="item.id"
        class="source"
        :class="{ checked: source === item.id }"
        data-press
      >
        <input
          v-model="source"
          type="radio"
          name="import-source"
          class="sr-only"
          :value="item.id"
        />
        <i
          :class="item.icon"
          aria-hidden="true"
        ></i>
        <span class="source-text">
          <span class="source-name">{{ t(`import.sources.${item.id}.name`) }}</span>
          <span class="source-desc">{{ t(`import.sources.${item.id}.desc`) }}</span>
        </span>
        <span
          v-if="source === item.id"
          class="source-check"
          aria-hidden="true"
        ><i class="pi pi-check"></i></span>
      </label>
    </fieldset>

    <section
      class="how"
      :aria-label="t(`import.sources.${source}.name`)"
    >
      <template v-if="source === 'skoob'">
        <p class="skoob-intro">{{ t('import.skoob.intro') }}</p>
        <router-link
          :to="{ name: 'import-skoob' }"
          class="btn btn-secondary skoob-link"
        >{{ t('import.skoobSteps') }}</router-link>
      </template>
      <ol
        v-else
        class="steps"
      >
        <li>
          <span class="step-text">
            {{ t(`import.sources.${source}.step1`) }}
            <span class="step-help">{{ t(`import.sources.${source}.step1Help`) }}</span>
          </span>
        </li>
        <li><span class="step-text">{{ t(`import.sources.${source}.step2`) }}</span></li>
        <li>
          <span class="step-text">
            {{ t('import.step3') }}
            <span class="step-help drop-hint">{{ t('import.dropAnywhere') }}</span>
          </span>
        </li>
      </ol>

      <label
        class="btn btn-primary btn-lg file-button"
        :class="{ busy: uploading }"
      >
        <input
          ref="fileInput"
          type="file"
          accept=".csv,text/csv"
          class="sr-only"
          :disabled="uploading"
          @change="onPick"
        />
        <i
          :class="uploading ? 'pi pi-spin pi-spinner' : 'pi pi-upload'"
          aria-hidden="true"
        ></i>
        <span>{{ uploading ? t('import.reading') : t('settings.data.chooseFile') }}</span>
      </label>
    </section>

    <p class="safe-note">
      <i
        class="pi pi-info-circle"
        aria-hidden="true"
      ></i>
      {{ t('import.safeNote') }}
    </p>

    <div
      v-if="dragging"
      class="drop-veil"
      aria-hidden="true"
    >{{ t('import.dropNow') }}</div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '../../services/toast.js'

/**
 * Primeira etapa da importação: de onde vêm os livros, os passos daquela
 * origem e o arquivo. No computador, soltar o CSV vale na tela inteira.
 * O formato é reconhecido no servidor: a escolha só muda as instruções.
 */
const props = defineProps({ uploading: { type: Boolean, default: false } })
const emit = defineEmits(['file'])

const { t } = useI18n()
const toast = useToast()

const SOURCES = [
  { id: 'goodreads', icon: 'pi pi-book' },
  { id: 'skoob', icon: 'pi pi-bookmark' },
  { id: 'sheet', icon: 'pi pi-table' }
]
const source = ref('goodreads')
const fileInput = ref(null)
const dragging = ref(false)

function onPick(event) {
  const file = event.target.files?.[0]
  if (file) emit('file', file)
  // Escolher o mesmo arquivo de novo também dispara o change
  if (fileInput.value) fileInput.value.value = ''
}

const hasFile = event => [...(event.dataTransfer?.types ?? [])].includes('Files')

function onDragOver(event) {
  if (!hasFile(event)) return
  event.preventDefault()
  dragging.value = !props.uploading
}

// relatedTarget nulo = saiu da janela (e não de um elemento para outro)
function onDragLeave(event) {
  if (!event.relatedTarget) dragging.value = false
}

function onDrop(event) {
  if (!hasFile(event)) return
  event.preventDefault()
  dragging.value = false
  const file = event.dataTransfer.files[0]
  if (!file || props.uploading) return
  if (!/\.csv$/i.test(file.name) && !file.type.includes('csv')) {
    toast.add({ severity: 'error', detail: t('import.csvOnly') })
    return
  }
  emit('file', file)
}

const LISTENERS = { dragover: onDragOver, dragleave: onDragLeave, drop: onDrop }
onMounted(() => Object.entries(LISTENERS).forEach(([type, fn]) => window.addEventListener(type, fn)))
onBeforeUnmount(() => Object.entries(LISTENERS).forEach(([type, fn]) => window.removeEventListener(type, fn)))
</script>

<style scoped>
.import-source {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.sources {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-3);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
}

.sources legend {
  margin-bottom: var(--space-3);
  padding: 0;
}

.source {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-4);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  color: var(--text-primary);
  cursor: pointer;
}

.source:hover {
  background: var(--bg-hover);
}

.source.checked {
  box-shadow: inset 0 0 0 2px var(--main-color);
}

.source:focus-within:has(:focus-visible) {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.source-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.source-name {
  font-weight: 600;
}

.source-desc,
.step-help {
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.45;
}

.source-check {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--main-solid);
  color: var(--on-main);
}

.source-check .pi {
  font-size: var(--fs-xs);
}

.how {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--card-pad);
  border-radius: var(--card-radius);
  background: var(--bg-panel);
  color: var(--text-primary);
}

.steps {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: step;
}

.steps li {
  display: flex;
  gap: var(--space-3);
  counter-increment: step;
}

.steps li::before {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(var(--main-color-rgb), 0.18);
  color: var(--main-color);
  content: counter(step);
  font-size: var(--fs-sm);
  font-weight: 700;
}

.step-text {
  padding-top: 2px;
}

.step-help {
  display: block;
}

.skoob-intro {
  margin: 0;
  line-height: 1.5;
}

.file-button {
  position: relative;
}

.file-button:focus-within {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.file-button.busy {
  cursor: progress;
}

.safe-note {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.5;
}

.drop-veil {
  position: fixed;
  inset: var(--space-4);
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed var(--main-color);
  border-radius: var(--radius-lg);
  background: var(--bg-panel);
  color: var(--text-primary);
  font-size: var(--fs-title2);
  font-weight: 700;
  opacity: 0.95;
  pointer-events: none;
}

/* Toque não arrasta arquivo */
@media (pointer: coarse) {
  .drop-hint {
    display: none;
  }
}

@media (max-width: 639.98px) {
  .sources {
    grid-template-columns: minmax(0, 1fr);
  }

  .how {
    align-items: stretch;
  }
}
</style>
