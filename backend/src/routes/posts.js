import express from 'express'
import { authenticateToken } from '../middlewares/auth.js'
import { validateNumericId } from '../middlewares/validateId.js'
import { commentLimiter, reportLimiter, socialLimiter } from '../middlewares/rateLimiter.js'
import * as postService from '../services/postService.js'
import STATUS from '../utils/statusCodes.js'
import sendError from '../utils/sendError.js'

/** Posts da comunidade: abrir, curtir, comentar e denunciar. */
const router = express.Router()

router.use(authenticateToken)

const target = req => [req.params.type, Number(req.params.id), req.user.id]

// As de comentário vêm antes: "comments" não é um tipo de post
router.delete('/comments/:id', validateNumericId(), async (req, res) => {
  try {
    await postService.removeComment(Number(req.params.id), req.user.id)
    res.status(STATUS.NO_CONTENT).send()
  } catch (error) {
    sendError(res, error, 'Erro ao excluir comentário')
  }
})

// kind: comment | update — { reason, note? }
router.post('/reports/:kind/:id', reportLimiter, validateNumericId(), async (req, res) => {
  try {
    if (!['comment', 'update'].includes(req.params.kind)) return res.status(STATUS.NOT_FOUND).end()
    res.status(STATUS.OK).json(await postService.report(req.params.kind, Number(req.params.id), req.user.id, req.body ?? {}))
  } catch (error) {
    sendError(res, error, 'Erro ao denunciar comentário')
  }
})

router.get('/:type/:id', validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await postService.get(...target(req)))
  } catch (error) {
    sendError(res, error, 'Erro ao abrir o post')
  }
})

router.post('/:type/:id/like', socialLimiter, validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await postService.like(...target(req), true))
  } catch (error) {
    sendError(res, error, 'Erro ao curtir')
  }
})

router.delete('/:type/:id/like', socialLimiter, validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await postService.like(...target(req), false))
  } catch (error) {
    sendError(res, error, 'Erro ao descurtir')
  }
})

// { body, hasSpoiler? }
router.post('/:type/:id/comments', commentLimiter, validateNumericId(), async (req, res) => {
  try {
    res.status(STATUS.CREATED).json(await postService.comment(...target(req), req.body))
  } catch (error) {
    sendError(res, error, 'Erro ao comentar')
  }
})

export default router
