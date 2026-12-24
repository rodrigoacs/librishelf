import express from 'express'
import { metaLimiter, publicLimiter } from '../middlewares/rateLimiter.js'
import * as metaService from '../services/metaService.js'
import logger from '../utils/logger.js'
import STATUS from '../utils/statusCodes.js'

const router = express.Router()

/**
 * Prévia de cada página pública, em duas rotas:
 *
 *   GET /meta<página>            trecho HTML para o <head> (robots e Open
 *     Graph). Quem chama é o nginx do frontend (SSI, location interna
 *     /__meta/). Em erro responde 500 e o nginx usa o trecho padrão (noindex +
 *     tags genéricas).
 *   GET /meta<página>/image.jpg  og:image, 1200×630. Público (quem busca é o
 *     WhatsApp, Facebook…). A URL leva ?v= com a versão do conteúdo, então dá
 *     para guardar em cache por bastante tempo.
 */
function preview(path, { head, image }) {
  router.get(path, metaLimiter, async (req, res) => {
    try {
      const html = await head(req.params)
      res.set('Cache-Control', 'no-store')
      res.type('html').send(html)
    } catch (error) {
      logger.error('Erro ao montar a prévia de página pública', { path, error: error.message })
      res.status(STATUS.INTERNAL_SERVER_ERROR).type('html').send('')
    }
  })

  router.get(`${path}/image.jpg`, publicLimiter, async (req, res) => {
    try {
      const found = await image(req.params)
      if (!found) return res.status(STATUS.NOT_FOUND).type('text').send('Not found')
      res.set('Cache-Control', 'public, max-age=86400')
      res.set('ETag', `"${found.version}"`)
      res.type('jpeg').send(found.buffer)
    } catch (error) {
      logger.error('Erro ao montar a imagem da prévia', { path, error: error.message })
      res.status(STATUS.INTERNAL_SERVER_ERROR).type('text').send('')
    }
  })
}

preview('/u/:username', {
  head: ({ username }) => metaService.libraryHead(username),
  image: ({ username }) => metaService.libraryImage(username)
})
preview('/u/:username/lists/:id', {
  head: ({ username, id }) => metaService.listHead(username, id),
  image: ({ username, id }) => metaService.listImage(username, id)
})
preview('/u/:username/reviews/:id', {
  head: ({ username, id }) => metaService.reviewHead(username, id),
  image: ({ username, id }) => metaService.reviewImage(username, id)
})
preview('/books/:key', {
  head: ({ key }) => metaService.bookHead(key),
  image: ({ key }) => metaService.bookImage(key)
})

export default router
