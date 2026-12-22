import { readFile } from 'node:fs/promises'
import { frontend } from './seal.mjs'

// Fontes do app (as mesmas do @fontsource-variable), embutidas em base64: o
// modelo é carregado por setContent e não lê arquivos locais
const FONTS = [
  ['Inter', 'inter/files/inter-latin-wght-normal.woff2'],
  ['Inter', 'inter/files/inter-latin-ext-wght-normal.woff2'],
  ['Source Serif 4', 'source-serif-4/files/source-serif-4-latin-wght-normal.woff2'],
  ['Source Serif 4', 'source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2']
]

export async function fontFaces() {
  const faces = await Promise.all(FONTS.map(async ([family, file]) => {
    const data = (await readFile(frontend(`node_modules/@fontsource-variable/${file}`))).toString('base64')
    return `@font-face { font-family: '${family}'; font-weight: 100 900; src: url(data:font/woff2;base64,${data}) format('woff2'); }`
  }))
  return faces.join('\n')
}
