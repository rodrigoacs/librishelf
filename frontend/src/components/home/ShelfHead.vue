<template>
  <!-- Título de seção do Início com o link dela. No celular o texto do link
       vira ícone, para os dois caberem numa linha só -->
  <div
    class="shelf-head"
    :class="{ 'own-icon': icon }"
  >
    <h2
      :id="id"
      class="section-title"
    >{{ title }}</h2>
    <router-link
      :to="to"
      class="see-all"
    >
      <span class="see-all-text">{{ link }}</span>
      <i
        class="pi"
        :class="icon || 'pi-chevron-right'"
        aria-hidden="true"
      ></i>
    </router-link>
  </div>
</template>

<script setup>
/**
 * Sem `icon`, o link leva à seção inteira: no celular fica a seta depois do
 * título, como em "Continuar lendo", e o toque vale na linha toda. Com `icon`,
 * o destino é outro (ex.: Encontrar leitores) e só o ícone, à direita, é tocável.
 */
defineProps({
  id: { type: String, required: true },
  title: { type: String, required: true },
  link: { type: String, required: true },
  to: { type: Object, required: true },
  icon: { type: String, default: '' }
})
</script>

<style scoped>
.shelf-head {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.shelf-head h2 {
  min-width: 0;
  margin: 0;
}

.see-all {
  flex: none;
  color: var(--main-color);
  text-decoration: none;
  font-size: var(--fs-md);
  white-space: nowrap;
}

.see-all:hover {
  text-decoration: underline;
}

.see-all:focus-visible {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-sm);
}

.see-all .pi {
  display: none;
}

@media (max-width: 639.98px) {
  .shelf-head {
    justify-content: flex-start;
    align-items: center;
    gap: var(--space-2);
  }

  /* Só com a letra bem grande: a palavra que não couber parte em vez de
     empurrar o link para fora da tela */
  .shelf-head h2 {
    hyphens: auto;
    overflow-wrap: anywhere;
  }

  .see-all {
    display: inline-flex;
    color: var(--text-secondary);
  }

  .see-all .pi {
    display: block;
    font-size: calc(var(--fs-title2) * 0.8);
  }

  /* Continua sendo o nome do link para o leitor de tela */
  .see-all-text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  /* 44 px de toque na linha inteira, sem mudar o desenho */
  .see-all::after {
    content: '';
    position: absolute;
    inset: 50% 0 auto;
    height: max(100%, 44px);
    transform: translateY(-50%);
  }

  .own-icon .see-all {
    position: relative;
    margin-left: auto;
    color: var(--main-color);
  }

  .own-icon .see-all .pi {
    font-size: var(--fs-title2);
  }

  .own-icon .see-all::after {
    inset: 50% auto auto 50%;
    width: 44px;
    height: 44px;
    transform: translate(-50%, -50%);
  }
}
</style>
