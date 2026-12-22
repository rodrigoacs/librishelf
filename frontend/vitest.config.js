import { defineConfig } from 'vitest/config'

/**
 * Testes unitários do frontend (npm test): funções puras de src/utils/.
 * Fuso fixo em São Paulo: é onde os bugs de "dia anterior" aparecem.
 */
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify('0.0.0') },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'vite/**/*.test.js'],
    env: { TZ: 'America/Sao_Paulo' }
  }
})
