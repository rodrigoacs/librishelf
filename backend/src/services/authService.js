import * as authRepository from '../repositories/authRepository.js'
import * as vanguardaService from './vanguardaService.js'
import * as subscriptionService from './subscriptionService.js'
import { removeFiles as removeAvatarFiles } from './avatarService.js'
import STATUS from '../utils/statusCodes.js'
import { validatePassword } from '../utils/passwordPolicy.js'
import { deleteBookCover } from '../utils/imageProcessor.js'
import { removeUserPhotoFiles } from './collectionService.js'
import { removeUserFiles as removeBackupFiles } from './backupService.js'
import { removeUserFiles as removeProfileCoverFiles } from './personalizationService.js'
import logger from '../utils/logger.js'
import bcrypt from 'bcrypt'
import crypto from 'node:crypto'
import * as tokenRepository from '../repositories/tokenRepository.js'
import { sendMail } from './mailService.js'
import { resetPasswordEmail, verifyEmailEmail, emailChangedEmail, passwordChangedEmail } from './emailTemplates.js'
import { securityEvent } from './securityEvents.js'
import * as followEmailService from './followEmailService.js'
import { errorBody, httpError } from '../utils/httpError.js'
import { isReservedUsername } from '../utils/reservedNames.js'
import { isValidUsername } from '../utils/username.js'
import { isValidEmail, normalizeEmail } from '../utils/email.js'
import { issueMediaToken, issueSessionToken, renewAppToken } from '../utils/sessionToken.js'
import { TERMS_VERSION } from '../config/terms.js'
import { sanitizeUtm } from '../utils/utm.js'

// Mínimo da OWASP para o bcrypt. Subir só para contas novas entregaria, pelo
// tempo do login, quais são antigas e quais não existem (DUMMY_HASH).
//   https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
const BCRYPT_ROUNDS = 10
const UNIQUE_VIOLATION = '23505'
const MAX_USERNAME_LENGTH = 50

// Hash fixo usado quando o usuário não existe: o bcrypt.compare roda com o
// mesmo custo e a resposta leva o mesmo tempo, sem permitir enumerar usuários.
const DUMMY_HASH = bcrypt.hashSync('librishelf-dummy-password', BCRYPT_ROUNDS)

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

const RESET_TTL_MS = 60 * 60 * 1000             // 1 hora
const VERIFY_TTL_MS = 3 * 24 * 60 * 60 * 1000   // 3 dias
const INVALID_LINK = 'Este link é inválido ou expirou. Peça um novo.'

/** Endereço público do app, usado nos links dos e-mails. */
function appUrl() {
  return (process.env.APP_URL?.trim() || 'http://localhost:5173').replace(/\/$/, '')
}

const hashToken = raw => crypto.createHash('sha256').update(raw).digest('hex')

/** Gera um link de uso único; só o hash vai para o banco. */
async function createLinkToken(userId, purpose, ttlMs) {
  const raw = crypto.randomBytes(32).toString('base64url')
  await tokenRepository.replaceToken(userId, purpose, hashToken(raw), new Date(Date.now() + ttlMs))
  return raw
}

const looksLikeLinkToken = raw => typeof raw === 'string' && raw.length >= 20 && raw.length <= 200

/** Gasta o link e roda `apply(userId, client)` junto; null se ele não vale. */
async function consumeLinkToken(raw, purpose, apply) {
  return looksLikeLinkToken(raw) ? tokenRepository.consumeToken(hashToken(raw), purpose, apply) : null
}

/** Só para o app, no /auth/me: token das imagens e, uma vez por semana, o de sessão novo. */
function appSession(session, name) {
  return { token: renewAppToken(session, name), mediaToken: issueMediaToken(session) }
}

function toProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isPublic: Boolean(user.is_public),
    showInCommunity: Boolean(user.show_in_community),
    showActivity: Boolean(user.show_activity),
    allowIndexing: Boolean(user.allow_indexing),
    followApproval: Boolean(user.follow_approval),
    followEmails: Boolean(user.follow_emails),
    emailVerified: Boolean(user.email_verified_at),
    isAdmin: user.role === 'admin',
    // Foto de perfil (a própria pessoa sempre vê, mesmo ocultada por denúncia)
    avatarVersion: user.avatar_version ?? null,
    avatarVisibility: user.avatar_visibility || 'followers',
    avatarHidden: Boolean(user.avatar_hidden_at)
  }
}

/** event e ip: como a recusa entra no log de segurança (securityEvents.js). */
async function verifyCurrentPassword(userId, password, { event = 'password.failed', ip } = {}) {
  if (typeof password !== 'string' || password.length === 0) {
    throw httpError('Informe a senha atual.', STATUS.BAD_REQUEST, 'CURRENT_PASSWORD_REQUIRED')
  }

  const user = await authRepository.getPasswordHashById(userId)
  const isValid = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH)

  if (!user || !isValid) {
    securityEvent(event, { userId, ip })
    throw httpError('Senha atual incorreta.', STATUS.UNAUTHORIZED, 'CURRENT_PASSWORD_WRONG')
  }

  return user.password_hash
}

/** app: sessão longa, para o token guardado no aparelho (utils/sessionToken.js). */
async function loginUser(username, password, { app = false, ip } = {}) {
  if (!isNonEmptyString(username) || typeof password !== 'string' || password.length === 0) {
    throw httpError('Informe usuário e senha.', STATUS.BAD_REQUEST, 'CREDENTIALS_REQUIRED')
  }

  // Usuário ou e-mail, sem diferenciar maiúsculas (como o cadastro)
  // "@maria" é a maria: é assim que o nome aparece no app. Nome não aceita "@"
  // e e-mail não começa com ele, então tirar o da frente não confunde os dois.
  const user = await authRepository.getUserByLogin(username.trim().replace(/^@/, ''))

  const isPasswordValid = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH)

  if (!user || !isPasswordValid) {
    securityEvent('login.failed', { userId: user?.id, ip })
    throw httpError('Usuário ou senha inválidos.', STATUS.UNAUTHORIZED, 'INVALID_CREDENTIALS')
  }

  // Só depois da senha certa: não revela a suspensão a quem não é o dono.
  if (user.is_active === false) {
    throw httpError('Esta conta está suspensa. Fale com a administração do Librishelf.', STATUS.FORBIDDEN, 'ACCOUNT_SUSPENDED')
  }

  await authRepository.markLogin(user.id)

  return {
    token: issueSessionToken(user, { app }),
    user: { id: user.id, name: user.name, email: user.email }
  }
}

async function getUserProfile(id) {
  const user = await authRepository.getUserById(id)
  return user ? toProfile(user) : null
}

/** Formato do nome de usuário (sem conferir se está livre). */
function assertUsername(name) {
  if (name.length > MAX_USERNAME_LENGTH) {
    throw httpError(`O usuário pode ter no máximo ${MAX_USERNAME_LENGTH} caracteres.`, STATUS.BAD_REQUEST, 'USERNAME_TOO_LONG', { max: MAX_USERNAME_LENGTH })
  }

  // Isso também impede "@" (o login aceita usuário OU e-mail no mesmo campo) e
  // barras no link público.
  if (!isValidUsername(name)) {
    throw httpError('O usuário só pode ter letras de A a Z (com ou sem acento), números, ponto, hífen e sublinhado.', STATUS.BAD_REQUEST, 'USERNAME_INVALID')
  }

  if (isReservedUsername(name)) {
    throw httpError('Este nome de usuário é reservado. Escolha outro.', STATUS.BAD_REQUEST, 'USERNAME_RESERVED')
  }
}

/** "Demo" e "demo" são o mesmo nome (índice único em lower(name), migration 015). */
async function assertNameFree(name, exceptId = 0) {
  if (await authRepository.isNameTaken(name, exceptId)) {
    throw httpError('Este nome de usuário já está em uso.', STATUS.CONFLICT, 'USERNAME_TAKEN')
  }
}

/**
 * Cadastro, enquanto a pessoa digita: { available: true } ou o motivo, com o
 * mesmo código do cadastro. Só fala de nomes, nunca de e-mails.
 */
async function usernameAvailability(rawName) {
  try {
    const name = typeof rawName === 'string' ? rawName.trim() : ''
    assertUsername(name)
    await assertNameFree(name)
    return { available: true }
  } catch (error) {
    if (!error.status) throw error
    return { available: false, ...errorBody(error.message, error.errorCode, error.params) }
  }
}

/** utm: o que o navegador guardou do link de divulgação; inválido vira null (utils/utm.js). */
async function registerUser(username, password, email, locale, acceptTerms, utm) {
  if (!isNonEmptyString(username) || !isNonEmptyString(email)) {
    throw httpError('Informe usuário, senha e e-mail.', STATUS.BAD_REQUEST, 'REGISTER_FIELDS_REQUIRED')
  }

  // A caixa do cadastro: idade mínima, Termos de Uso e Política de Privacidade
  if (acceptTerms !== true) {
    throw httpError('Aceite os Termos de Uso e a Política de Privacidade para criar a conta.', STATUS.BAD_REQUEST, 'TERMS_REQUIRED')
  }

  const cleanUsername = username.trim()
  const cleanEmail = normalizeEmail(email)
  assertUsername(cleanUsername)

  if (!isValidEmail(cleanEmail)) {
    throw httpError('E-mail inválido.', STATUS.BAD_REQUEST, 'EMAIL_INVALID')
  }

  const passwordCheck = validatePassword(password)
  if (!passwordCheck.valid) {
    throw httpError(passwordCheck.reason, STATUS.BAD_REQUEST, passwordCheck.code, passwordCheck.params)
  }

  await assertNameFree(cleanUsername)

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS)

  let created
  try {
    created = await authRepository.createUser(cleanUsername, hashedPassword, cleanEmail, TERMS_VERSION, sanitizeUtm(utm))
  } catch (err) {
    // Duas requisições simultâneas passam pela checagem acima; os índices
    // únicos do banco (lower(name), lower(email)) decidem, e a violação vira
    // 409 em vez de 500. E-mail repetido também chega aqui.
    if (err.code === UNIQUE_VIOLATION) {
      throw httpError('Usuário ou e-mail já em uso.', STATUS.CONFLICT, 'USERNAME_OR_EMAIL_TAKEN')
    }
    throw err
  }

  // A conta existe mesmo se o e-mail falhar: dá para reenviar depois.
  try {
    await deliverVerification(created, locale)
  } catch (err) {
    logger.error('Falha ao enviar confirmação de e-mail no cadastro', { userId: created.id, message: err.message })
  }

  return toProfile(created)
}

async function deliverVerification(user, locale) {
  const raw = await createLinkToken(user.id, 'verify_email', VERIFY_TTL_MS)
  const mail = verifyEmailEmail({
    name: user.name,
    link: `${appUrl()}/verify-email#token=${raw}`,
    locale
  })
  await sendMail({ to: user.email, ...mail })
}

/** Reenvia a confirmação para quem está logado. */
async function resendVerification(userId, locale) {
  const user = await authRepository.getUserById(userId)
  if (!user) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')
  if (user.email_verified_at) return { alreadyVerified: true }

  try {
    await deliverVerification(user, locale)
  } catch (err) {
    logger.error('Falha ao reenviar confirmação de e-mail', { userId, message: err.message })
    throw httpError('Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.', STATUS.BAD_GATEWAY, 'EMAIL_SEND_FAILED')
  }
  return { alreadyVerified: false }
}

async function verifyEmail(token) {
  const userId = await consumeLinkToken(token, 'verify_email', authRepository.markEmailVerified)
  if (!userId) throw httpError(INVALID_LINK, STATUS.BAD_REQUEST, 'LINK_INVALID')
  logger.info('E-mail confirmado', { userId })
  // Registro efetivo = e-mail confirmado + 10 livros: pode ter virado agora
  await vanguardaService.checkSafely(userId)
}

/**
 * "Esqueci minha senha". A resposta é sempre a mesma, exista ou não a conta,
 * para não revelar quais e-mails estão cadastrados. O envio segue por trás: só
 * existe quando há conta, e esperar por ele a entregaria pelo tempo.
 */
async function requestPasswordReset(email, locale) {
  if (!isNonEmptyString(email) || !isValidEmail(normalizeEmail(email))) {
    throw httpError('E-mail inválido.', STATUS.BAD_REQUEST, 'EMAIL_INVALID')
  }

  const user = await authRepository.getUserByEmail(normalizeEmail(email))
  if (!user) {
    logger.info('Recuperação de senha para e-mail sem conta')
    return
  }

  void deliverReset(user, locale)
}

async function deliverReset(user, locale) {
  try {
    const raw = await createLinkToken(user.id, 'reset_password', RESET_TTL_MS)
    const mail = resetPasswordEmail({
      name: user.name,
      link: `${appUrl()}/reset-password#token=${raw}`,
      locale
    })
    await sendMail({ to: user.email, ...mail })
  } catch (err) {
    // A resposta já saiu igual para todos: o erro fica no log para quem administra.
    logger.error('Falha ao enviar e-mail de recuperação de senha', { userId: user.id, message: err.message })
  }
}

/** Aviso ao dono da conta, sem segurar a resposta. */
async function notifyPasswordChanged(userId) {
  try {
    const user = await authRepository.getMailTarget(userId)
    if (!user) return
    const mail = passwordChangedEmail({ name: user.name, link: `${appUrl()}/forgot-password`, locale: user.email_locale })
    await sendMail({ to: user.email, ...mail })
  } catch (err) {
    logger.error('Falha ao avisar a troca de senha', { userId, message: err.message })
  }
}

/** Troca a senha pelo link do e-mail. Derruba todas as sessões abertas. */
async function resetPassword(token, newPassword) {
  const passwordCheck = validatePassword(newPassword)
  if (!passwordCheck.valid) {
    throw httpError(passwordCheck.reason, STATUS.BAD_REQUEST, passwordCheck.code, passwordCheck.params)
  }

  // Confere antes: link inválido não paga o bcrypt, que fica fora da transação
  const pending = looksLikeLinkToken(token) && await tokenRepository.findTokenOwner(hashToken(token), 'reset_password')
  if (!pending) throw httpError(INVALID_LINK, STATUS.BAD_REQUEST, 'LINK_INVALID')

  const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)
  const userId = await consumeLinkToken(token, 'reset_password', async (id, client) => {
    await authRepository.updatePassword(id, hashedPassword, { client })
    // Quem recebeu o link provou que o e-mail é dele: a troca de e-mail apaga
    // os links antigos, então o da conta ainda é o que recebeu este.
    await authRepository.markEmailVerified(id, client)
  })
  if (!userId) throw httpError(INVALID_LINK, STATUS.BAD_REQUEST, 'LINK_INVALID')
  logger.info('Senha redefinida pelo e-mail', { userId })
  void notifyPasswordChanged(userId)
}

/**
 * Troca a senha e devolve um token novo para a sessão atual. O
 * password_changed_at faz o middleware recusar todos os tokens anteriores,
 * derrubando as outras sessões.
 */
async function changePassword(userId, currentPassword, newPassword, { app = false, ip } = {}) {
  const currentHash = await verifyCurrentPassword(userId, currentPassword, { ip })

  const passwordCheck = validatePassword(newPassword)
  if (!passwordCheck.valid) {
    throw httpError(passwordCheck.reason, STATUS.BAD_REQUEST, passwordCheck.code, passwordCheck.params)
  }

  if (await bcrypt.compare(newPassword, currentHash)) {
    throw httpError('A nova senha precisa ser diferente da atual.', STATUS.BAD_REQUEST, 'PASSWORD_SAME')
  }

  const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)
  await authRepository.updatePassword(userId, hashedPassword)
  logger.info('Senha trocada na Conta', { userId })
  void notifyPasswordChanged(userId)

  const user = await authRepository.getUserById(userId)

  return { token: issueSessionToken(user, { app }), user: toProfile(user) }
}

/**
 * Opções de privacidade. Só altera o que vier no corpo:
 *   isPublic         → biblioteca visível em /u/<usuário>
 *   showInCommunity  → aparecer em "quem mais tem", "em comum" e recomendações
 *                      (só vale com a biblioteca pública)
 *   showActivity     → aceitar seguidores e mostrar atividade a quem foi aprovado
 *   allowIndexing    → biblioteca pública pode aparecer em buscadores
 *                      (só vale com a biblioteca pública; padrão: noindex)
 *   followApproval   → seguir espera a aprovação (com a biblioteca privada, sempre espera)
 */
async function setPrivacy(userId, body = {}) {
  const publicFields = ['isPublic', 'showInCommunity', 'showActivity', 'allowIndexing']
  const fields = [...publicFields, 'followApproval']
  const provided = fields.filter(field => body[field] !== undefined)

  if (provided.length === 0) {
    throw httpError('Nada para alterar.', STATUS.BAD_REQUEST, 'NOTHING_TO_UPDATE')
  }

  const invalid = provided.find(field => typeof body[field] !== 'boolean')
  if (invalid) {
    throw httpError(`Campo '${invalid}' precisa ser true ou false.`, STATUS.BAD_REQUEST, 'FIELD_INVALID', { field: invalid })
  }

  // Ligar qualquer opção pública exige e-mail confirmado; desligar, sempre pode.
  if (publicFields.some(field => body[field] === true)) {
    const user = await authRepository.getUserById(userId)
    if (!user) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')
    if (!user.email_verified_at) {
      throw httpError('Confirme seu e-mail para deixar a biblioteca pública ou participar da comunidade.', STATUS.FORBIDDEN, 'EMAIL_NOT_VERIFIED_PUBLIC')
    }
  }

  const result = await authRepository.setPrivacy(userId, {
    isPublic: body.isPublic ?? null,
    showInCommunity: body.showInCommunity ?? null,
    showActivity: body.showActivity ?? null,
    allowIndexing: body.allowIndexing ?? null,
    followApproval: body.followApproval ?? null
  })
  if (!result) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')

  return {
    isPublic: result.is_public,
    showInCommunity: result.show_in_community,
    showActivity: result.show_activity,
    allowIndexing: result.allow_indexing,
    followApproval: result.follow_approval
  }
}

/**
 * Avisos por e-mail (opt-in): followEmails liga/desliga os avisos de
 * seguidores; locale é o idioma dos e-mails (o do app quando ligou).
 * Ligar exige e-mail confirmado.
 */
async function setNotifications(userId, body = {}) {
  const { followEmails, locale } = body
  if (followEmails === undefined && locale === undefined) {
    throw httpError('Nada para alterar.', STATUS.BAD_REQUEST, 'NOTHING_TO_UPDATE')
  }
  if (followEmails !== undefined && typeof followEmails !== 'boolean') {
    throw httpError("Campo 'followEmails' precisa ser true ou false.", STATUS.BAD_REQUEST, 'FIELD_INVALID', { field: 'followEmails' })
  }
  if (locale !== undefined && !['pt', 'en'].includes(locale)) {
    throw httpError("Campo 'locale' inválido.", STATUS.BAD_REQUEST, 'FIELD_INVALID', { field: 'locale' })
  }
  if (followEmails === true) {
    const user = await authRepository.getUserById(userId)
    if (!user) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')
    if (!user.email_verified_at) {
      throw httpError('Confirme seu e-mail para receber avisos.', STATUS.FORBIDDEN, 'EMAIL_NOT_VERIFIED_NOTIFY')
    }
  }
  const result = await followEmailService.setPreferences(userId, { followEmails, locale })
  if (!result) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')
  return result
}

/** ro•••@gmail.com: o aviso ao e-mail antigo não entrega o endereço novo inteiro. */
function maskEmail(email) {
  const [local, domain] = String(email).split('@')
  return `${local.slice(0, 2)}•••@${domain}`
}

/**
 * Trocar o e-mail: pede a senha, o novo começa sem confirmação (recebe o link)
 * e o endereço antigo recebe um aviso. Opções públicas já ligadas continuam;
 * ligar de novo exige confirmar o e-mail novo.
 */
async function changeEmail(userId, password, newEmail, locale) {
  await verifyCurrentPassword(userId, password)

  const email = normalizeEmail(newEmail)
  if (!isValidEmail(email)) {
    throw httpError('E-mail inválido.', STATUS.BAD_REQUEST, 'EMAIL_INVALID')
  }

  const current = await authRepository.getUserById(userId)
  if (!current) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')
  if (current.email.toLowerCase() === email) {
    throw httpError('Este já é o seu e-mail.', STATUS.BAD_REQUEST, 'EMAIL_SAME')
  }
  if (await authRepository.isEmailTaken(email, userId)) {
    throw httpError('Este e-mail já está em uso em outra conta.', STATUS.CONFLICT, 'EMAIL_TAKEN')
  }

  let updated
  try {
    updated = await authRepository.updateEmail(userId, email)
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw httpError('Este e-mail já está em uso em outra conta.', STATUS.CONFLICT, 'EMAIL_TAKEN')
    throw err
  }

  try {
    await deliverVerification(updated, locale)
  } catch (err) {
    logger.error('Falha ao enviar confirmação do e-mail novo', { userId, message: err.message })
  }
  try {
    const notice = emailChangedEmail({ name: updated.name, link: `${appUrl()}/forgot-password`, locale, newEmail: maskEmail(email) })
    await sendMail({ to: current.email, ...notice })
  } catch (err) {
    logger.error('Falha ao avisar o e-mail antigo', { userId, message: err.message })
  }

  logger.info('E-mail da conta trocado', { userId })
  return toProfile(updated)
}

/**
 * Trocar o nome de usuário (também muda o link /u/<nome>). Mesmas regras do
 * cadastro; não pode repetir o de outra pessoa nem com outras maiúsculas.
 * O token novo é a mesma sessão (mesmo jti): "Sair" encerra também o de antes.
 */
async function changeUsername({ id: userId, jti }, password, newName, { app = false, ip } = {}) {
  await verifyCurrentPassword(userId, password, { ip })

  const name = typeof newName === 'string' ? newName.trim() : ''
  if (!name) throw httpError('Informe o novo nome de usuário.', STATUS.BAD_REQUEST, 'USERNAME_REQUIRED')
  assertUsername(name)
  await assertNameFree(name, userId)

  let updated
  try {
    updated = await authRepository.updateName(userId, name)
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw httpError('Este nome de usuário já está em uso.', STATUS.CONFLICT, 'USERNAME_TAKEN')
    throw err
  }
  if (!updated) throw httpError('Usuário não encontrado.', STATUS.NOT_FOUND, 'USER_NOT_FOUND')

  logger.info('Nome de usuário trocado', { userId })
  return { token: issueSessionToken(updated, { app, jti }), user: toProfile(updated) }
}

async function deleteAccount(userId, password) {
  await verifyCurrentPassword(userId, password)

  // Antes de tudo: sem isso, o cartão seguiria sendo cobrado todo mês
  await subscriptionService.stopForAccountDeletion(userId)

  const bookIds = await authRepository.deleteUser(userId)

  // As capas ficam fora do banco. Falha ao apagar um arquivo não desfaz a
  // exclusão da conta; só é registrada.
  const results = await Promise.allSettled(bookIds.map(id => deleteBookCover(id)))
  const failed = results.filter(r => r.status === 'rejected').length
  if (failed > 0) {
    logger.warn('Algumas capas não foram removidas na exclusão de conta', { userId, failed })
  }

  await removeAvatarFiles(userId).catch(err => logger.warn('Foto de perfil não removida na exclusão de conta', { userId, message: err.message }))
  await removeUserPhotoFiles(userId).catch(err => logger.warn('Fotos de exemplar não removidas na exclusão de conta', { userId, message: err.message }))
  await removeBackupFiles(userId).catch(err => logger.warn('Backups não removidos na exclusão de conta', { userId, message: err.message }))
  await removeProfileCoverFiles(userId).catch(err => logger.warn('Capa de perfil não removida na exclusão de conta', { userId, message: err.message }))

  logger.info('Conta excluída', { userId, books: bookIds.length })
}

export {
  appSession,
  verifyCurrentPassword,
  loginUser,
  usernameAvailability,
  registerUser,
  resendVerification,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
  getUserProfile,
  changePassword,
  changeEmail,
  changeUsername,
  setPrivacy,
  setNotifications,
  deleteAccount
}
