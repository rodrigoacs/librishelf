<template>
  <!-- Linha da lista agrupada que abre o conteúdo logo embaixo, no mesmo card -->
  <div class="grouped-fold">
    <GroupedRow
      :label="label"
      :value="value"
      :help="help"
      :icon="icon"
      :trail-icon="open ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
      interactive
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="contentId"
      @click="open = !open"
    />
    <div
      v-show="open"
      :id="contentId"
      class="fold-content"
      :class="{ flush }"
    >
      <slot />
    </div>
  </div>
</template>

<script setup>
import { useId } from 'vue'
import GroupedRow from './GroupedRow.vue'

/** Uso, dentro de um GroupedList: <GroupedFold v-model:open="open" :label="…" icon="pi pi-bookmark">…</GroupedFold> */
defineProps({
  label: { type: String, required: true },
  value: { type: String, default: '' },
  help: { type: String, default: '' },
  icon: { type: String, default: '' },
  // O conteúdo já são linhas da lista (GroupedRow): sem recuo próprio
  flush: { type: Boolean, default: false }
})
const open = defineModel('open', { type: Boolean, default: false })

const contentId = `fold-${useId()}`
</script>

<style scoped>
/* Separador da dobra e da primeira linha dentro dela (a regra da GroupedRow
   só vale entre linhas irmãs) */
:where(.grouped-fold, .grouped-row) + .grouped-fold > :deep(.grouped-row > .row-body),
.fold-content.flush > :deep(.grouped-row:first-child > .row-body) {
  border-top: 0.5px solid var(--separator);
}

.fold-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-4) var(--space-4);
}

.fold-content.flush {
  gap: 0;
  padding: 0;
}
</style>
