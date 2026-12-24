import express from 'express'
import { authenticateToken } from '../middlewares/auth.js'
import * as pushService from '../services/pushService.js'
import { httpError } from '../utils/httpError.js'
import sendError from '../utils/sendError.js'
import STATUS from '../utils/statusCodes.js'

/**
 * Avisos no celular (apps das lojas)
 *   GET    /push           { follows, loans, activity }
 *   PATCH  /push           { follows?, loans?, activity? } → o mesmo do GET
 *   PUT    /push/device    { token, locale } registra este aparelho
 *   DELETE /push/device    { token }
 */
const router = express.Router()

router.use(authenticateToken)

const handle = (context, action, status = STATUS.OK) => async (req, res) => {
  try {
    const body = await action(req)
    res.status(status)
    if (status === STATUS.NO_CONTENT) res.end()
    else res.json(body)
  } catch (error) {
    sendError(res, error, context)
  }
}

router.get('/', handle('Erro ao carregar avisos', req => pushService.preferences(req.user.id)))
router.patch('/', handle('Erro ao salvar avisos', req => pushService.setPreferences(req.user.id, req.body ?? {})))

router.put('/device', handle('Erro ao registrar aparelho', req => {
  if (!req.appClient) throw httpError('Disponível só no aplicativo.', STATUS.BAD_REQUEST, 'APP_ONLY')
  return pushService.registerDevice(req.user, req.appClient.platform, req.body ?? {})
}, STATUS.NO_CONTENT))

router.delete('/device', handle('Erro ao remover aparelho',
  req => pushService.removeDevice(req.user.id, req.body?.token), STATUS.NO_CONTENT))

export default router
