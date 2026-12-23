// Capas da estante da landing (frontend/src/assets/landing/covers/<id>.avif|webp),
// servidas pelo próprio site: a CSP não aceita imagem de outro domínio.
//
//   npm run landing:covers   (no e2e/) baixa da Open Library as de shelfBooks.js
//
// 400 px de altura: 2x o tamanho na tela. Mostra a proporção (w) de cada uma
// para conferir com o shelfBooks.js.
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { LANDING_BOOKS } from '../../frontend/src/components/landing/shelfBooks.js'

const sharp = createRequire(new URL('../../backend/package.json', import.meta.url))('sharp')
const OUT = new URL('../../frontend/src/assets/landing/covers/', import.meta.url)

await mkdir(OUT, { recursive: true })
for (const { cover, title } of LANDING_BOOKS) {
  const res = await fetch(`https://covers.openlibrary.org/b/id/${cover}-L.jpg?default=false`, { signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(`capa de "${title}": ${res.status}`)
  const image = sharp(Buffer.from(await res.arrayBuffer())).resize({ height: 400, withoutEnlargement: true })
  const file = ext => fileURLToPath(new URL(`${cover}.${ext}`, OUT))
  const [{ width, height }] = await Promise.all([
    image.clone().avif({ quality: 50, effort: 6 }).toFile(file('avif')),
    image.clone().webp({ quality: 72 }).toFile(file('webp'))
  ])
  console.log(`${cover} ${title}: ratio ${(width / height).toFixed(3)}`)
}
