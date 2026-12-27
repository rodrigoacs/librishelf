import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import preloadIconFont from './vite/preloadIconFont.js'
import serviceWorker from './vite/serviceWorker.js'
import hoverMedia from './vite/hoverMedia.js'
import appCsp from './vite/appCsp.js'
import pkg from './package.json' with { type: 'json' }

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Backend local que o dev server repassa em /api (mesmo esquema do nginx em produção).
  const apiTarget = env.VITE_DEV_API_TARGET || 'http://localhost:3050'

  // Apps das lojas (npm run build:app): arquivos dentro do app, sem service worker
  const isApp = mode === 'app'

  return {
    plugins: [vue(), preloadIconFont(), isApp ? appCsp(env.VITE_API_URL) : serviceWorker()],
    build: {
      outDir: isApp ? 'dist-app' : 'dist',
      // Licenças das bibliotecas que vão no build, com link na tela /license
      // https://vite.dev/config/build-options#build-license
      license: { fileName: 'licenses.txt' }
    },
    // :hover só com mouse/trackpad: no toque ele gruda (vite/hoverMedia.js)
    css: {
      postcss: { plugins: [hoverMedia()] }
    },
    // Hora do build: a área administrativa mostra qual versão do frontend está no ar
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __APP_BUILD_TIME__: JSON.stringify(new Date().toISOString())
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    server: {
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, '')
        }
      }
    }
  }
})
