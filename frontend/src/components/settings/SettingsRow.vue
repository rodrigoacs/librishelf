<template>
  <!-- Linha da Conta: a GroupedRow com o mesmo nome de antes (as seções da
       Conta continuam importando SettingsRow). Props e slots passam direto. -->
  <GroupedRow v-bind="$attrs">
    <template
      v-if="$slots.trailing"
      #trailing
    >
      <slot name="trailing" />
    </template>
  </GroupedRow>
</template>

<script setup>
import GroupedRow from '../ui/GroupedRow.vue'

defineOptions({ inheritAttrs: false })
</script>
