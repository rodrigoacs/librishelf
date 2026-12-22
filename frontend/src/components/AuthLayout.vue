<template>
  <div class="auth-container">
    <div
      class="visual-side"
      aria-hidden="true"
    >
      <div class="visual-overlay"></div>

      <div class="visual-content">
        <!-- Sem título: a marca, igual à do menu (toda branca sobre o mosaico) -->
        <p class="visual-title">
          <template v-if="title">{{ title }}</template>
          <BrandWordmark
            v-else
            mono
          />
        </p>
        <p
          v-if="subtitle"
          class="visual-subtitle"
        >{{ subtitle }}</p>
      </div>

      <!-- Decorativo: capas de bibliotecas públicas, escondido de leitores de tela. -->
      <div class="mosaic-grid">
        <div
          v-for="(cover, index) in covers"
          :key="cover"
          class="mosaic-item"
          :class="spanClass(index)"
        >
          <img
            :src="coverFileUrl(cover)"
            alt=""
            loading="lazy"
            decoding="async"
            @error="event => event.target.closest('.mosaic-item')?.remove()"
          />
        </div>
      </div>
    </div>

    <div class="form-side">
      <div class="form-wrapper">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import BrandWordmark from './BrandWordmark.vue'
import api from '../services/api.js'
import { coverFileUrl } from '../utils/covers.js'

defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' }
})

const covers = ref([])

function spanClass(index) {
  if (index % 7 === 0) return 'span-2x2'
  if (index % 5 === 0) return 'span-2x1'
  if (index % 3 === 0) return 'span-1x2'
  return ''
}

onMounted(async () => {
  try {
    covers.value = await api.getRandomCovers()
  } catch {
    // Sem capas o lado visual fica só com o gradiente; não é um erro para o usuário.
  }
})
</script>

<style scoped>
.auth-container {
  display: flex;
  min-height: 100vh;
  min-height: 100dvh;
  /* 100%, não 100vw: com barra de rolagem o 100vw passava da tela (era o
     motivo do overflow-x: hidden no body). O mosaico fica cortado aqui. */
  width: 100%;
  background-color: var(--bg-app);
  overflow: hidden;
}

.visual-side {
  flex: 1.5;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-panel);
  overflow: hidden;
}

.mosaic-grid {
  position: absolute;
  top: -10%;
  left: -10%;
  width: 120%;
  height: 120%;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  grid-auto-rows: 180px;
  grid-auto-flow: dense;
  gap: var(--space-2);
  opacity: 0.35;
  filter: blur(3px) grayscale(30%);
  transform: rotate(-2deg);
  pointer-events: none;
}

.mosaic-item {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background-color: var(--bg-panel);
}

.mosaic-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* Uma vez só e em menos de 5 s: movimento longo pediria botão de pausa */
  animation: subtleZoom 4s ease-out forwards;
}

.span-2x2 {
  grid-column: span 2;
  grid-row: span 2;
}

.span-2x1 {
  grid-column: span 2;
}

.span-1x2 {
  grid-row: span 2;
}

@keyframes subtleZoom {
  from { transform: scale(1); }
  to { transform: scale(1.05); }
}

.visual-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(0, 0, 0, 0.95) 10%, rgba(var(--main-color-rgb), 0.3) 100%);
  z-index: 1;
}

.visual-content {
  position: relative;
  z-index: 2;
  text-align: center;
  padding: var(--space-8);
  max-width: 600px;
}

.visual-title {
  font-size: 5.5rem;
  font-weight: 700;
  margin: 0;
  font-family: var(--font-display);
  color: #fff;
  letter-spacing: -3px;
  line-height: 1.1;
  /* Sombra do bloco todo: com text-shadow, a do SHELF escurecia o I do LIBRI */
  filter: drop-shadow(0 10px 30px rgba(0, 0, 0, 0.8));
  animation: fadeUp 1s ease-out;
}

.visual-subtitle {
  font-size: var(--fs-lg);
  color: #fff;
  margin-top: var(--space-2);
  font-weight: 300;
  letter-spacing: 2px;
  text-transform: uppercase;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.8);
  opacity: 0.9;
  animation: fadeUp 1s ease-out 0.2s backwards;
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.form-side {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-panel);
  padding: var(--space-7);
  min-width: 450px;
  box-shadow: -10px 0 30px rgba(0, 0, 0, 0.5);
  z-index: 5;
}

.form-wrapper {
  width: 100%;
  max-width: 400px;
}

/* Estilos do formulário que vem pelo slot (Login / Register). */
.form-wrapper :deep(.header) {
  margin-bottom: 2.5rem;
}

.form-wrapper :deep(.header h1) {
  font-size: var(--fs-2xl);
  color: var(--text-primary);
  margin: 0 0 var(--space-2) 0;
}

.form-wrapper :deep(.subtitle) {
  color: var(--text-secondary);
  margin: 0;
}

.form-wrapper :deep(.auth-form) {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.form-wrapper :deep(.w-full) {
  width: 100%;
}

.form-wrapper :deep(.field-hint) {
  display: block;
  margin-top: var(--space-2);
  font-size: var(--fs-sm);
  color: var(--text-muted);
}

.form-wrapper :deep(.footer) {
  margin-top: var(--space-7);
  text-align: center;
  color: var(--text-secondary);
  font-size: var(--fs-md);
}

.form-wrapper :deep(.footer p) {
  margin: var(--space-2) 0;
}

.form-wrapper :deep(.footer a) {
  color: var(--main-color);
  text-decoration: none;
  font-weight: 600;
}

.form-wrapper :deep(.footer a:hover) {
  text-decoration: underline;
}

.form-wrapper :deep(.footer .muted-link) {
  color: var(--text-muted);
  font-weight: 400;
  font-size: var(--fs-sm);
}

@media (max-width: 1023.98px) {
  .auth-container {
    flex-direction: column;
  }

  .visual-side {
    flex: 0 0 calc(140px + var(--safe-top, 0px));
    padding-top: var(--safe-top, 0px);
  }

  .mosaic-grid {
    opacity: 0.2;
    filter: blur(5px) grayscale(50%);
  }

  .visual-title {
    font-size: 3rem;
    letter-spacing: -1px;
  }

  .visual-subtitle {
    display: none;
  }

  /* Formulário no meio do espaço que sobra, em vez de grudado no topo */
  .form-side {
    flex: 1;
    min-width: 0;
    width: 100%;
    padding: var(--space-7) var(--space-5);
    align-items: center;
    box-shadow: none;
  }

  .form-wrapper :deep(.header) {
    margin-bottom: var(--space-6);
    text-align: center;
  }
}
</style>
