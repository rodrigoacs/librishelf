<template>
  <div class="license-libraries">
    <GroupedList v-if="libraries.length">
      <GroupedFold
        v-for="library in libraries"
        :key="`${library.name}@${library.version}`"
        :label="library.name"
        :value="library.license"
      >
        <!-- Texto original, em inglês e com as quebras de linha do autor -->
        <p
          class="license-text"
          lang="en"
        >{{ library.text || library.license }}</p>
      </GroupedFold>
    </GroupedList>
    <p
      v-else-if="failed"
      class="license-error"
      role="status"
    >{{ t('license.librariesError') }}</p>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import GroupedList from '../ui/GroupedList.vue'
import GroupedFold from '../ui/GroupedFold.vue'
import { parseLicenses } from '../../utils/licenses.js'

/**
 * Bibliotecas e fontes que vão no build, com a licença de cada uma. A lista
 * vem do licenses.txt do próprio build (no app, com as do app); no servidor de
 * desenvolvimento ele não existe.
 */
const { t } = useI18n()
const libraries = ref([])
const failed = ref(false)

onMounted(async () => {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}licenses.txt`)
    libraries.value = response.ok ? parseLicenses(await response.text()) : []
  } catch {
    // Sem internet: mostra o aviso abaixo
  }
  failed.value = !libraries.value.length
})
</script>

<style scoped>
.license-libraries {
  margin-top: var(--space-4);
}

.license-text {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--fs-footnote);
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.license-error {
  margin: 0;
  color: var(--text-secondary);
}
</style>
