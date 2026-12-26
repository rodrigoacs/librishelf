import express from 'express'
import * as authService from '../services/authService.js'
import * as dataService from '../services/dataService.js'
import * as entitlementService from '../services/entitlementService.js'
import * as personalizationService from '../services/personalizationService.js'
import * as termsService from '../services/termsService.js'
import * as publicMetricsService from '../services/publicMetricsService.js'
import * as onboardingService from '../services/onboardingService.js'
import STATUS from '../utils/statusCodes.js'
import sendError from '../utils/sendError.js'
import { loginLimiter, loginAccountLimiter, registerLimiter, usernameLimiter, sensitiveLimiter, mailLimiter, mailAccountLimiter, tokenLimiter } from '../middlewares/rateLimiter.js'
import { authenticateToken, revokeSession } from '../middlewares/auth.js'
import { AUTH_COOKIE_NAME, authCookieOptions } from '../config/cookieOptions.js'
import { clearUnlockCookie } from '../middlewares/admin.js'
import { track } from '../utils/metrics.js'
import logger from '../utils/logger.js'
import { errorBody, httpError } from '../utils/httpError.js'
import multer from 'multer'
import * as avatarService from '../services/avatarService.js'
import { uploadLimiter } from '../middlewares/rateLimiter.js'

// Foto de perfil: chega já recortada pelo app (quadrada); até 10 MB
const MAX_AVATAR_MB = 10
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 * MAX_AVATAR_MB, files: 1, fields: 5, fieldSize: 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Apenas arquivos de imagem são permitidos.'))
    cb(null, true)
  }
})

function receiveAvatar(req, res, next) {
  avatarUpload.single('avatar')(req, res, (err) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(STATUS.BAD_REQUEST).json(errorBody(`A imagem pode ter no máximo ${MAX_AVATAR_MB} MB.`, 'IMAGE_TOO_LARGE', { max: MAX_AVATAR_MB }))
    }
    if (err instanceof multer.MulterError) return res.status(STATUS.BAD_REQUEST).json(errorBody('Envio inválido.', 'UPLOAD_INVALID'))
    return res.status(STATUS.BAD_REQUEST).json(errorBody(err.message, 'IMAGE_ONLY'))
  })
}

const router = express.Router()

/** Sessão aberta: o site recebe o cookie; o app, o token no corpo. */
function sendSession(req, res, { token, user }) {
  if (req.appClient) return res.status(STATUS.OK).json({ user, token })
  res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions)
  res.status(STATUS.OK).json({ user })
}

const clientOf = req => ({ app: Boolean(req.appClient), ip: req.ip })

router.post('/login', loginLimiter, loginAccountLimiter, async (req, res) => {
  try {
    const { username, password } = req.body ?? {}

    sendSession(req, res, await authService.loginUser(username, password, clientOf(req)))
  } catch (error) {
    sendError(res, error, 'Erro no login')
  }
})

// Encerra a sessão no servidor (o token deixa de valer mesmo se alguém tiver
// copiado o cookie) e apaga os cookies. Sem sessão válida, só apaga.
router.post('/logout', async (req, res) => {
  try {
    await revokeSession(req)
  } catch (error) {
    // Sem o banco a sessão não foi encerrada: o cookie fica para o app tentar
    // de novo (ele guarda o pedido de saída e repete quando puder).
    logger.error('Falha ao encerrar sessão no logout', { message: error.message })
    return res.status(STATUS.SERVICE_UNAVAILABLE).json(errorBody('Não foi possível sair agora. Tente de novo.', 'LOGOUT_FAILED'))
  }
  res.clearCookie(AUTH_COOKIE_NAME, { ...authCookieOptions, maxAge: undefined })
  clearUnlockCookie(res)
  res.status(STATUS.OK).json({ message: 'Logout realizado com sucesso' })
})

router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await authService.getUserProfile(req.user.id)

    if (!user) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')

    // Plano, recursos liberados e selos: o servidor decide, o app só mostra
    const [plan, badges, personalization, terms, onboarding] = await Promise.all([
      entitlementService.planOf(req.user.id),
      entitlementService.badgesOf(req.user.id),
      personalizationService.get(req.user.id),
      termsService.statusOf(req.user.id),
      onboardingService.statusOf(req.user.id)
    ])

    res.status(STATUS.OK).json({
      user: { ...user, plan, badges, personalization, terms, onboarding },
      ...(req.appClient && { session: authService.appSession(req.user, user.name) })
    })
  } catch (error) {
    sendError(res, error, 'Erro ao buscar usuário')
  }
})

// ?name=maria → { available } (e o motivo, quando não dá)
router.get('/username-available', usernameLimiter, async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store').status(STATUS.OK).json(await authService.usernameAvailability(req.query.name))
  } catch (error) {
    sendError(res, error, 'Erro ao conferir nome de usuário')
  }
})

router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { username, password, email, locale, acceptTerms, redirect, utm } = req.body ?? {}

    if (!username || !password || !email) {
      throw httpError('Informe usuário, senha e e-mail.', STATUS.BAD_REQUEST, 'REGISTER_FIELDS_REQUIRED')
    }

    const user = await authService.registerUser(username, password, email, locale, acceptTerms, utm)
    // Veio de uma página pública (/u/...): conta para a conversão daquela página
    if (redirect) await publicMetricsService.recordSignup(redirect)

    res.status(STATUS.CREATED).json({ message: 'User registered successfully', user })
  } catch (error) {
    sendError(res, error, 'Erro no registro')
  }
})

router.put('/password', authenticateToken, sensitiveLimiter, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {}

    // Sessão atual continua com um token novo; as demais caem no middleware.
    sendSession(req, res, await authService.changePassword(req.user.id, currentPassword, newPassword, clientOf(req)))
  } catch (error) {
    sendError(res, error, 'Erro ao trocar senha')
  }
})

// --- Esqueci minha senha -----------------------------------------------------

// Sempre 200 com a mesma mensagem: não revela se o e-mail tem conta.
router.post('/password/forgot', mailLimiter, mailAccountLimiter, async (req, res) => {
  try {
    const { email, locale } = req.body ?? {}
    await authService.requestPasswordReset(email, locale)
    res.status(STATUS.OK).json({ message: 'Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha.' })
  } catch (error) {
    sendError(res, error, 'Erro ao pedir recuperação de senha')
  }
})

router.post('/password/reset', tokenLimiter, async (req, res) => {
  try {
    const { token, newPassword } = req.body ?? {}
    await authService.resetPassword(token, newPassword)
    // Todas as sessões caem (password_changed_at); esta também, por garantia.
    res.clearCookie(AUTH_COOKIE_NAME, { ...authCookieOptions, maxAge: undefined })
    res.status(STATUS.OK).json({ message: 'Senha redefinida. Entre com a senha nova.' })
  } catch (error) {
    sendError(res, error, 'Erro ao redefinir senha')
  }
})

// --- Confirmação de e-mail ----------------------------------------------------

router.post('/email/verify', tokenLimiter, async (req, res) => {
  try {
    await authService.verifyEmail(req.body?.token)
    res.status(STATUS.OK).json({ message: 'E-mail confirmado.' })
  } catch (error) {
    sendError(res, error, 'Erro ao confirmar e-mail')
  }
})

router.post('/email/verify/resend', authenticateToken, mailLimiter, async (req, res) => {
  try {
    const result = await authService.resendVerification(req.user.id, req.body?.locale)
    res.status(STATUS.OK).json(result)
  } catch (error) {
    sendError(res, error, 'Erro ao reenviar confirmação')
  }
})

// Trocar e-mail: { email, password, locale } → o novo precisa ser confirmado.
router.patch('/me/email', authenticateToken, sensitiveLimiter, async (req, res) => {
  try {
    const { email, password, locale } = req.body ?? {}
    const user = await authService.changeEmail(req.user.id, password, email, locale)
    res.status(STATUS.OK).json({ user })
  } catch (error) {
    sendError(res, error, 'Erro ao trocar e-mail')
  }
})

// Trocar nome de usuário: { username, password }. Devolve sessão nova (o token leva o nome).
router.patch('/me/username', authenticateToken, sensitiveLimiter, async (req, res) => {
  try {
    const { username, password } = req.body ?? {}
    sendSession(req, res, await authService.changeUsername(req.user, password, username, clientOf(req)))
  } catch (error) {
    sendError(res, error, 'Erro ao trocar nome de usuário')
  }
})

// Exportar todos os dados: ?format=json (padrão) ou csv (só os livros).
router.get('/me/export', authenticateToken, sensitiveLimiter, track(req => (req.query.format === 'csv' ? 'export.csv' : 'export.json')), async (req, res) => {
  try {
    const stamp = new Date().toISOString().slice(0, 10)
    if (req.query.format === 'csv') {
      const csv = await dataService.exportCsv(req.user.id)
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="librishelf-${stamp}.csv"`)
      return res.status(STATUS.OK).send(csv)
    }
    const data = await dataService.exportJson(req.user.id)
    res.setHeader('Content-Disposition', `attachment; filename="librishelf-${stamp}.json"`)
    res.status(STATUS.OK).json(data)
  } catch (error) {
    sendError(res, error, 'Erro ao exportar dados')
  }
})

// Aceite de uma versão nova dos termos: { version } (a que o app mostrou)
router.post('/me/terms', authenticateToken, async (req, res) => {
  try {
    res.status(STATUS.OK).json(await termsService.accept(req.user.id, req.body?.version))
  } catch (error) {
    sendError(res, error, 'Erro ao registrar o aceite dos termos')
  }
})

router.patch('/me/visibility', authenticateToken, async (req, res) => {
  try {
    const result = await authService.setPrivacy(req.user.id, req.body ?? {})
    res.status(STATUS.OK).json(result)
  } catch (error) {
    sendError(res, error, 'Erro ao alterar privacidade')
  }
})

// Avisos por e-mail: { followEmails?: boolean, locale?: 'pt' | 'en' }
router.patch('/me/notifications', authenticateToken, async (req, res) => {
  try {
    res.status(STATUS.OK).json(await authService.setNotifications(req.user.id, req.body ?? {}))
  } catch (error) {
    sendError(res, error, 'Erro ao alterar avisos por e-mail')
  }
})

// Foto de perfil: enviar/trocar (multipart "avatar" + "visibility" opcional),
// tirar e mudar quem vê ({ visibility: everyone | followers | nobody })
router.put('/me/avatar', authenticateToken, uploadLimiter, receiveAvatar, track('avatar.upload'), async (req, res) => {
  try {
    res.status(STATUS.OK).json(await avatarService.upload(req.user.id, req.file?.buffer, req.body?.visibility))
  } catch (error) {
    sendError(res, error, 'Erro ao salvar foto')
  }
})

router.delete('/me/avatar', authenticateToken, async (req, res) => {
  try {
    res.status(STATUS.OK).json(await avatarService.remove(req.user.id))
  } catch (error) {
    sendError(res, error, 'Erro ao tirar foto')
  }
})

router.patch('/me/avatar', authenticateToken, async (req, res) => {
  try {
    res.status(STATUS.OK).json(await avatarService.setVisibility(req.user.id, req.body?.visibility))
  } catch (error) {
    sendError(res, error, 'Erro ao mudar quem vê a foto')
  }
})

router.delete('/me', authenticateToken, sensitiveLimiter, async (req, res) => {
  try {
    const { password } = req.body ?? {}

    await authService.deleteAccount(req.user.id, password)

    res.clearCookie(AUTH_COOKIE_NAME, { ...authCookieOptions, maxAge: undefined })
    res.status(STATUS.NO_CONTENT).send()
  } catch (error) {
    sendError(res, error, 'Erro ao excluir conta')
  }
})

export default router