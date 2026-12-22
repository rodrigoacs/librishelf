import { APP_HEADER, isOutdated, parseAppHeader } from '../config/appClient.js'
import { errorBody } from '../utils/httpError.js'
import STATUS from '../utils/statusCodes.js'

/**
 * req.appClient = { platform, version } quando o pedido vem do app da loja.
 * App abaixo de APP_MIN_VERSION recebe 426 e mostra a tela de atualizar: quem
 * instala pela loja pode ficar meses numa versão antiga.
 */
export default function appClient(req, res, next) {
  req.appClient = parseAppHeader(req.get(APP_HEADER))
  if (req.appClient && isOutdated(req.appClient.version)) {
    return res.status(STATUS.UPGRADE_REQUIRED).json(errorBody('Atualize o aplicativo para continuar.', 'APP_UPDATE_REQUIRED'))
  }
  next()
}
