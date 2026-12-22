<template>
  <component :is="view === 'landing' ? Landing : Home" />
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { currentUser } from '../services/session.js'
import { rootView } from '../utils/rootRoute.js'

/**
 * Rota /: a landing para o visitante, o Início para quem entrou (o guard do
 * router já carregou a sessão). Cada uma num arquivo à parte: o visitante não
 * baixa o Início e quem está logado não baixa a landing.
 */
const Landing = import.meta.env.MODE === 'app' ? null : defineAsyncComponent(() => import('./Landing.vue'))
const Home = defineAsyncComponent(() => import('./Home.vue'))

const view = computed(() => rootView(currentUser.value))
</script>
