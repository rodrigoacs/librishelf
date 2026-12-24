<template>
  <!-- Ação principal do cabeçalho da página: no celular o botão de vidro na
       altura do título grande; a partir de 640 px o botão preenchido. Mesmo
       nome acessível nos dois. -->
  <GlassButton
    v-if="phone"
    :icon="round ? icon : ''"
    :label="round ? '' : label"
    :aria-label="round ? label : ''"
  />
  <AppButton
    v-else
    :label="label"
    :icon="icon"
    :class="secondary ? 'btn-secondary' : 'btn-primary'"
  />
</template>

<script setup>
import AppButton from './AppButton.vue'
import GlassButton from './GlassButton.vue'
import { useIsPhone } from '../../composables/useIsPhone.js'

/**
 * Uso (no slot actions do PageHeader):
 *   <PageAction :label="t('lists.new')" icon="pi pi-plus" @click="…" />
 *   <PageAction :label="t('home.findReaders')" icon="pi pi-user-plus" round aria-haspopup="dialog" @click="…" />
 * `round`: no celular só o ícone, num círculo (o texto vira o aria-label).
 * Atributos e eventos (disabled, aria-*, @click) vão para o botão.
 */
defineProps({
  label: { type: String, required: true },
  icon: { type: String, default: '' },
  round: { type: Boolean, default: false },
  // Ao lado da ação principal da tela
  secondary: { type: Boolean, default: false }
})

const phone = useIsPhone()
</script>
