import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { IS_APP } from '../config/app.js'
import { saveFile } from '../services/saveFile.js'
import { useToast } from '../services/toast.js'
import { canvasToBlob } from '../utils/storyCanvas.js'

// Compartilhar arquivo (folha do sistema) só onde o navegador aceita imagem.
// No app, um botão só: a folha do sistema já traz compartilhar e salvar.
const canShareFile = !IS_APP && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' &&
  (() => {
    try {
      return navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] })
    } catch {
      return false
    }
  })()

/**
 * Imagem para stories num <canvas>: desenha, baixa e compartilha.
 *   draw(canvas => drawYearStory(canvas, …))
 *   fileName: () => 'librishelf-2026.png'
 */
export function useStoryImage(fileName) {
  const { t } = useI18n()
  const toast = useToast()
  const canvasEl = ref(null)
  const ready = ref(false)
  let blob = null
  let round = 0

  async function draw(paint) {
    if (!canvasEl.value) return
    const mine = ++round
    ready.value = false
    try {
      await paint(canvasEl.value)
      const result = await canvasToBlob(canvasEl.value)
      if (mine !== round) return
      blob = result
      ready.value = true
    } catch {
      toast.add({ severity: 'error', summary: t('year.storyFailed'), life: 4000 })
    }
  }

  function download() {
    if (blob) return saveFile(blob, fileName())
  }

  // A imagem já está pronta: o share sai no mesmo clique (o navegador exige)
  async function share(title) {
    if (!blob) return
    const file = new File([blob], fileName(), { type: 'image/png' })
    try {
      await navigator.share({ files: [file], title })
    } catch (error) {
      if (error?.name !== 'AbortError') download()
    }
  }

  onBeforeUnmount(() => { round++ })

  return { canvasEl, ready, canShareFile, draw, download, share }
}
