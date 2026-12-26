import STATUS from './statusCodes.js'
import logger from './logger.js'
import { errorBody } from './httpError.js'
import { asClientError } from './databaseError.js'
import { serverError } from './metrics.js'
import { recordServerError } from '../services/errorReportService.js'

const GENERIC_MESSAGE = 'Erro interno do servidor.'

function sendError(res, thrown, context) {
  const error = asClientError(thrown)
  const isControlled = Boolean(error.status)
  const status = error.status || STATUS.INTERNAL_SERVER_ERROR
  const message = isControlled ? error.message : GENERIC_MESSAGE

  if (!isControlled) {
    logger.error(context || 'Erro não tratado', { message: error.message, stack: error.stack })
    serverError({ method: res.req?.method, path: res.req?.originalUrl?.split('?')[0], context, message: error.message })
    void recordServerError({ method: res.req?.method, path: res.req?.originalUrl, context, error })
  }

  return res.status(status).json(isControlled
    ? errorBody(message, error.errorCode, error.params)
    : errorBody(message))
}

export default sendError