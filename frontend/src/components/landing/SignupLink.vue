<template>
  <router-link
    :to="{ name: 'register' }"
    class="btn signup-link"
  >{{ label || t('landing.signup') }}</router-link>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

/**
 * "Criar conta" da landing (topo, herói, Vanguarda, fim). O ?ref= de
 * divulgação já ficou guardado no navegador (utils/utm.js), então o link
 * não precisa levar nada: o cadastro manda junto.
 */
defineProps({
  label: { type: String, default: '' }
})

const { t } = useI18n()
</script>
