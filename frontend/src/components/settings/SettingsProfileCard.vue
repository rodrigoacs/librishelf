<template>
  <!-- Cartão do perfil no topo da Conta: foto (tocar troca), nome, "e-mail ·
       confirmado" e, com a biblioteca pública, o cartão abre a página -->
@CARD@</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ReaderAvatar from '../ReaderAvatar.vue'
import VanguardaBadge from '../VanguardaBadge.vue'
import { currentUser as user, isEmailVerified as emailVerified } from '../../services/session.js'

defineEmits(['photo'])

const { t } = useI18n()
const avatar = computed(() => user.value?.avatarHidden ? null : (user.value?.avatarVersion ?? null))
</script>

<style scoped>
@CSS@</style>
