<template>
  <!-- Linha da Conta: a GroupedRow com o mesmo nome de antes (as seções da
       Conta continuam importando SettingsRow). Props e slots passam direto. -->
  <GroupedRow
    ref="row"
    v-bind="$attrs"
  >
    <template
      v-if="$slots.trailing"
      #trailing
    >
      <slot name="trailing" />
    </template>
  </GroupedRow>
</template>

<script setup>
import { ref } from 'vue'
import GroupedRow from '../ui/GroupedRow.vue'

defineOptions({ inheritAttrs: false })
const row = ref(null)
defineExpose({ focus: options => row.value?.focus(options) })
</script>
