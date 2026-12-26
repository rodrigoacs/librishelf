import sharp from 'sharp'
import path from 'path'
import fs from 'fs/promises'
import UPLOAD_DIR from '../config/uploadDir.js'
import { httpError } from './httpError.js'

const MAX_WIDTH = 356
const MAX_HEIGHT = 500
const AVIF_QUALITY = 65
const AVIF_EFFORT = 6
const JPEG_QUALITY = 85

// Cabe a foto de 48/50 MP dos celulares. Sem o limite, poucos KB comprimidos
// abrem em centenas de MB na memória.
export const MAX_IMAGE_PIXELS = 50_000_000

// Primeiros bytes dos formatos aceitos. Conferidos antes do sharp, para o SVG
// (que pode custar segundos com poucos bytes) nem chegar a ser lido.
const startsWith = (text, at = 0) => buffer => buffer.toString('latin1', at, at + text.length) === text
const SIGNATURES = [
  startsWith('\xff\xd8\xff'), // JPEG
  startsWith('\x89PNG'),
  startsWith('GIF8'),
  buffer => startsWith('RIFF')(buffer) && startsWith('WEBP', 8)(buffer),
  startsWith('ftyp', 4) // AVIF e HEIC
]

/** Único jeito de abrir imagem enviada. → sharp pronto para usar, ou 400 IMAGE_INVALID. */
async function openImage(buffer) {
  if (SIGNATURES.some(matches => matches(buffer))) {
    const image = sharp(buffer, { limitInputPixels: MAX_IMAGE_PIXELS })
    const meta = await image.metadata().catch(() => null)
    if (meta?.width && meta.height) return image
  }
  throw httpError('Arquivo enviado não é uma imagem válida.', 400, 'IMAGE_INVALID')
}

const isValidImage = buffer => openImage(buffer).then(() => true, () => false)

async function saveBookCover(buffer, bookId) {
  const image = await openImage(buffer)

  const jpgPath = path.join(UPLOAD_DIR, `${bookId}.jpg`)
  const avifPath = path.join(UPLOAD_DIR, `${bookId}.avif`)

  const resized = image.resize({
    width: MAX_WIDTH,
    height: MAX_HEIGHT,
    withoutEnlargement: true,
    fit: 'inside'
  })

  await Promise.all([
    resized.clone().jpeg({ quality: JPEG_QUALITY }).toFile(jpgPath),
    resized.clone().avif({ quality: AVIF_QUALITY, effort: AVIF_EFFORT }).toFile(avifPath)
  ])
}

async function deleteBookCover(bookId) {
  const jpgPath = path.join(UPLOAD_DIR, `${bookId}.jpg`)
  const avifPath = path.join(UPLOAD_DIR, `${bookId}.avif`)

  await Promise.all([
    fs.unlink(jpgPath).catch(() => { }),
    fs.unlink(avifPath).catch(() => { })
  ])
}

// Foto de perfil

// Quadrada, em dois tamanhos: sm para listas e cabeçalho (até 48 px na tela,
// 2x/3x nos celulares), lg para o perfil e a folha de recorte.
export const AVATAR_SIZES = { sm: 128, lg: 384 }
const AVATAR_DIR = path.join(UPLOAD_DIR, 'avatars')

function avatarPath(userId, size, ext) {
  return path.join(AVATAR_DIR, `${userId}-${size}.${ext}`)
}

/**
 * O app já manda a foto recortada (quadrada); aqui ela é conferida, girada
 * conforme o EXIF e regravada do zero: o sharp não copia metadados (local da
 * foto, aparelho) para o arquivo novo. Fora do quadrado, corta no centro.
 */
async function saveAvatar(buffer, userId) {
  const base = (await openImage(buffer)).rotate()
  await fs.mkdir(AVATAR_DIR, { recursive: true })
  await Promise.all(Object.entries(AVATAR_SIZES).flatMap(([size, px]) => {
    const square = base.clone().resize({ width: px, height: px, fit: 'cover', position: 'centre' })
    return [
      square.clone().jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toFile(avatarPath(userId, size, 'jpg')),
      square.clone().avif({ quality: AVIF_QUALITY, effort: 4 }).toFile(avatarPath(userId, size, 'avif'))
    ]
  }))
}

async function deleteAvatar(userId) {
  await Promise.all(Object.keys(AVATAR_SIZES).flatMap(size => ['jpg', 'avif'].map(ext =>
    fs.unlink(avatarPath(userId, size, ext)).catch(() => { }))))
}

// Capa de fundo do perfil

// Faixa larga no alto da biblioteca pública (aparece desfocada): 1600 px
// bastam até em tela retina. Gira pela câmera e sai sem EXIF/GPS.
const PROFILE_COVER_DIR = path.join(UPLOAD_DIR, 'profile-covers')
const PROFILE_COVER_MAX = { width: 1600, height: 1000 }

function profileCoverPath(userId, ext) {
  return path.join(PROFILE_COVER_DIR, `${userId}.${ext}`)
}

async function saveProfileCover(buffer, userId) {
  const base = (await openImage(buffer)).rotate()
    .resize({ ...PROFILE_COVER_MAX, fit: 'inside', withoutEnlargement: true })
  await fs.mkdir(PROFILE_COVER_DIR, { recursive: true })
  await Promise.all([
    base.clone().jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toFile(profileCoverPath(userId, 'jpg')),
    base.clone().avif({ quality: AVIF_QUALITY, effort: 4 }).toFile(profileCoverPath(userId, 'avif'))
  ])
}

async function deleteProfileCover(userId) {
  await Promise.all(['jpg', 'avif'].map(ext => fs.unlink(profileCoverPath(userId, ext)).catch(() => { })))
}

export {
  saveBookCover, deleteBookCover, openImage, isValidImage, saveAvatar, deleteAvatar, AVATAR_DIR,
  saveProfileCover, deleteProfileCover, profileCoverPath, PROFILE_COVER_DIR
}