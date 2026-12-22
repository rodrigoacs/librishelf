import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const frontend = path => fileURLToPath(new URL(`../../frontend/${path}`, import.meta.url))

// Selo nas cores do tema escuro (pacote 45b): todas as imagens têm fundo escuro
const DARK_SEAL = { '#0a68b4': '#3a86ff', '#07477d': '#1f5fc4', '#d3e6f7': '#dbe8ff' }

export async function sealSvg() {
  let svg = await readFile(frontend('public/favicon.svg'), 'utf8')
  for (const [light, dark] of Object.entries(DARK_SEAL)) svg = svg.replaceAll(light, dark)
  return svg.replace('<svg ', '<svg width="100%" height="100%" ')
}
