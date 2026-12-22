import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const toBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(',')[1])
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})

/** Fechar a folha sem escolher nada não é erro. */
const ignoreCancel = error => {
  if (!/cancel/i.test(error?.message ?? '')) throw error
}

export async function shareFile(blob, filename) {
  const { uri } = await Filesystem.writeFile({ path: filename, data: await toBase64(blob), directory: Directory.Cache })
  await Share.share({ files: [uri] }).catch(ignoreCancel)
}

/** → 'shared' | 'cancelled' */
export async function shareUrl({ title, text, url }) {
  try {
    await Share.share({ title, text, url })
    return 'shared'
  } catch (error) {
    ignoreCancel(error)
    return 'cancelled'
  }
}
