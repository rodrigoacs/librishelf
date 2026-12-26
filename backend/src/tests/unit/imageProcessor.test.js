import sharp from 'sharp'
import { MAX_IMAGE_PIXELS, isValidImage, openImage } from '../../utils/imageProcessor.js'

const create = (width, height) => sharp({ create: { width, height, channels: 3, background: '#336699' } })

describe('imagem enviada', () => {
  it.each(['jpeg', 'png', 'webp', 'avif', 'gif'])('aceita %s', async format => {
    const buffer = await create(40, 60)[format]().toBuffer()
    expect(await isValidImage(buffer)).toBe(true)
    const { width, height } = await (await openImage(buffer)).metadata()
    expect([width, height]).toEqual([40, 60])
  })

  it('recusa SVG, TIFF e texto com nome de imagem', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="60"><rect width="40" height="60"/></svg>')
    const tiff = await create(40, 60).tiff().toBuffer()
    for (const buffer of [svg, Buffer.concat([Buffer.from('<?xml version="1.0"?>'), svg]), tiff, Buffer.from('não é imagem'), Buffer.alloc(0)]) {
      expect(await isValidImage(buffer)).toBe(false)
      await expect(openImage(buffer)).rejects.toMatchObject({ status: 400, errorCode: 'IMAGE_INVALID' })
    }
  })

  it('recusa imagem pequena em bytes e enorme em pixels', async () => {
    const width = 8000
    const height = Math.ceil(MAX_IMAGE_PIXELS / width) + 1
    const bomb = await create(width, height).png({ compressionLevel: 9 }).toBuffer()
    expect(bomb.length).toBeLessThan(1024 * 1024)
    expect(await isValidImage(bomb)).toBe(false)
  }, 30_000)
})
