<template>
  <!-- Grupo da Conta, como os Ajustes do iPhone: a GroupedList com título
       (cabeçalho de 13 px), um trecho opcional antes da lista (before), as
       linhas (padrão) e o que vem depois, como as folhas (after; AppDialog é
       <dialog>, fora do fluxo). -->
  <GroupedList
    :title="title"
    :title-id="titleId"
    :anchor="anchor"
    :hidden-title="hiddenTitle || title === sectionTitle"
    class="settings-group"
  >
    <template
      v-if="$slots.before"
      #before
    >
      <slot name="before" />
    </template>
    <slot />
    <template
      v-if="$slots.after"
      #after
    >
      <slot name="after" />
    </template>
  </GroupedList>
</template>

<script setup>
import { inject, ref } from 'vue'
import GroupedList from '../ui/GroupedList.vue'

defineProps({
  title: { type: String, required: true },
  // id do título (aria-labelledby da seção)
  titleId: { type: String, required: true },
  // id da seção, para chegar por link ou foco (ex.: settings-plan)
  anchor: { type: String, default: '' },
  // Título só para leitor de tela (ex.: "Excluir conta", separado no fim)
  hiddenTitle: { type: Boolean, default: false }
})

// Grupo com o mesmo nome da seção aberta: o título já está em cima
const sectionTitle = inject('settingsSectionTitle', ref(''))
</script>
