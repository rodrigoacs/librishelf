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
 *
 * Desenha numa folha fora da tela e só então copia: ao redesenhar (outra
 * opção), a imagem anterior fica à vista até a nova estar pronta. `drawn` =
 * há imagem na tela; `ready` = o arquivo dela já pode sair.
 */
export function useStoryImage(fileName) {
  const { t } = useI18n()
  const toast = useToast()
  const canvasEl = ref(null)
  const drawn = ref(false)
  const ready = ref(false)
  let sheet = null
  let shownOn = null
  let blob = null
  let round = 0

  async function draw(paint) {
    const target = canvasEl.value
    if (!target) return
    const mine = ++round
    ready.value = false
    // Canvas novo (a janela abriu de novo): ainda não há nada nele
    if (target !== shownOn) drawn.value = false
    sheet ??= document.createElement('canvas')
    try {
      await paint(sheet)
      if (mine !== round) return
      target.width = sheet.width
      target.height = sheet.height
      target.getContext('2d').drawImage(sheet, 0, 0)
      shownOn = target
      drawn.value = true
      const result = await canvasToBlob(sheet)
      if (mine !== round) return
      blob = result
      ready.value = true
    } catch {
      if (mine === round) toast.add({ severity: 'error', summary: t('year.storyFailed'), life: 4000 })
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

  onBeforeUnmount(() => {
    round++
    // O Safari limita a memória somada dos canvas: devolve a da folha já
    if (sheet) sheet.width = sheet.height = 0
  })

  return { canvasEl, drawn, ready, canShareFile, draw, download, share }
}
