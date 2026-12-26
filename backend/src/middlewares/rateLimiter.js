import crypto from 'node:crypto'
import rateLimit, { ipKeyGenerator } from 'express-rate-limit'
import STATUS from '../utils/statusCodes.js'
import { errorBody } from '../utils/httpError.js'
import logger from '../utils/logger.js'
import { rateLimited } from '../utils/metrics.js'
import { originTag } from '../utils/originTag.js'

const keyByIp = req => ipKeyGenerator(req.ip)
// Rotas autenticadas contam por usuário (vários usuários atrás do mesmo IP não
// se bloqueiam); as abertas, por IP.
const keyByUser = req => (req.user?.id ? `user:${req.user.id}` : keyByIp(req))

/** Pela conta informada no corpo (com hash: o campo pode ser enorme). */
const keyByField = field => (req) => {
  const value = req.body?.[field]
  if (typeof value !== 'string' || !value.trim()) return keyByIp(req)
  const account = value.trim().replace(/^@/, '').toLowerCase()
  return `${field}:${crypto.createHash('sha256').update(account).digest('base64url')}`
}

function buildLimiter({ windowMs, max, message, code, perUser = false, key = perUser ? keyByUser : keyByIp, failuresOnly = false }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    // Testes (integração e ponta a ponta) fazem dezenas de cadastros e logins
    // do mesmo IP em poucos minutos
    skip: () => ['test', 'e2e'].includes(process.env.NODE_ENV),
    keyGenerator: key,
    skipSuccessfulRequests: failuresOnly,
    handler: (req, res) => {
      rateLimited(code, req.ip)
      // Só o primeiro da janela: quem insiste não enche o log
      if (req.rateLimit.used === req.rateLimit.limit + 1) {
        logger.warn('Limite de requisições atingido', { code, userId: req.user?.id, origin: originTag(req.ip) })
      }
      res.status(STATUS.TOO_MANY_REQUESTS).json(errorBody(message, code))
    }
  })
}

const loginLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Muitas tentativas de login. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_LOGIN'
})

// Por conta, para quem troca de IP a cada tentativa. Só senha errada conta, e a
// espera é curta: bloquear de vez deixaria qualquer um trancar a conta alheia.
const loginAccountLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  key: keyByField('username'),
  failuresOnly: true,
  message: 'Muitas tentativas de login. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_LOGIN'
})

const registerLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: 'Muitas tentativas de cadastro. Tente novamente mais tarde.',
  code: 'RATE_LIMIT_REGISTER'
})

// "Este nome está livre?" enquanto a pessoa digita no cadastro: folga para
// quem experimenta nomes, pouco para quem quer levantar quem tem conta.
const usernameLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Muitas consultas em pouco tempo. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_ATTEMPTS'
})

// Troca de senha e exclusão de conta pedem a senha atual: mesmo cuidado do login.
const sensitiveLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  perUser: true,
  message: 'Muitas tentativas. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_ATTEMPTS'
})

// Upload converte para AVIF (pesado em CPU).
const uploadLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  perUser: true,
  message: 'Muitos envios em pouco tempo. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_UPLOAD'
})

// Prévia da importação: relê o CSV inteiro a cada coluna escolhida.
const importPreviewLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 30,
  perUser: true,
  message: 'Muitas requisições. Tente novamente em instantes.',
  code: 'RATE_LIMIT'
})

// Toda rota com login (middlewares/auth.js). Bem acima do uso normal: segura
// script em repetição, inclusive nas rotas sem limite próprio.
const userLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 300,
  perUser: true,
  message: 'Muitas requisições. Tente novamente em instantes.',
  code: 'RATE_LIMIT'
})

// Avisos do Mercado Pago, por IP. Folgado: recusado aqui, ele só reenvia em 15 min.
const webhookLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 300,
  message: 'Muitas requisições. Tente novamente em instantes.',
  code: 'RATE_LIMIT'
})

// Rotas públicas (biblioteca compartilhada, mosaico): sem login, por IP.
const publicLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Muitas requisições. Tente novamente em instantes.',
  code: 'RATE_LIMIT'
})

// Busca por título no Novo livro: o frontend já espera a pessoa parar de
// digitar, mas cada busca nova é uma chamada ao Open Library.
const bookSearchLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 20,
  perUser: true,
  message: 'Muitas buscas em pouco tempo. Aguarde um minuto.',
  code: 'RATE_LIMIT_SEARCH'
})

// Capas do Open Library pelo proxy (miniaturas da busca e a capa do ISBN).
// Capa por ID não tem limite lá; aqui é só contra abuso.
const coverProxyLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 150,
  perUser: true,
  message: 'Muitas requisições. Tente novamente em instantes.',
  code: 'RATE_LIMIT'
})

// Denúncias de resenha: poucas por pessoa (cada uma pode virar e-mail)
const reportLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  perUser: true,
  message: 'Muitas denúncias em pouco tempo. Tente novamente mais tarde.',
  code: 'RATE_LIMIT_REPORTS'
})

// Trecho de <head> das bibliotecas públicas, pedido pelo nginx a cada
// abertura de /u/<usuário>. Generoso: em 429 o nginx cai no noindex padrão.
const metaLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 300,
  message: 'Muitas requisições. Tente novamente em instantes.',
  code: 'RATE_LIMIT'
})

// Busca por ISBN: cada consulta vira chamadas ao Open Library.
const isbnLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 30,
  perUser: true,
  message: 'Muitas buscas por ISBN em pouco tempo. Aguarde um minuto.',
  code: 'RATE_LIMIT_ISBN'
})

// Seguir/aceitar/remover: evita spam de pedidos.
const socialLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  perUser: true,
  message: 'Muitas ações em pouco tempo. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_ACTIONS'
})

// Comentários: o bastante para uma conversa, pouco para propaganda em massa
const commentLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  perUser: true,
  message: 'Muitos comentários em pouco tempo. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_ACTIONS'
})

// E-mails (esqueci minha senha, reenviar confirmação): poucos por hora.
const mailLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Muitos pedidos de e-mail. Tente novamente mais tarde.',
  code: 'RATE_LIMIT_EMAIL'
})

// Por endereço: ninguém enche a caixa de outra pessoa trocando de IP. Conta
// igual para e-mail sem conta, então o limite também não revela nada.
const mailAccountLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  key: keyByField('email'),
  message: 'Muitos pedidos de e-mail. Tente novamente mais tarde.',
  code: 'RATE_LIMIT_EMAIL'
})

// Links recebidos por e-mail (redefinir senha, confirmar e-mail): sem chute em massa.
const tokenLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Muitas tentativas. Tente novamente em alguns minutos.',
  code: 'RATE_LIMIT_ATTEMPTS'
})

// Relatórios de CSP mandados pelo navegador: uma página com problema pode
// gerar dezenas de uma vez. Acima do limite, o resto é descartado.
const cspReportLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Muitos relatórios.',
  code: 'RATE_LIMIT'
})

// Erros mandados pelo navegador: uma tela quebrada pode disparar vários
const clientErrorLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Muitos relatórios.',
  code: 'RATE_LIMIT'
})

export { clientErrorLimiter, cspReportLimiter, mailLimiter, mailAccountLimiter, tokenLimiter, loginLimiter, loginAccountLimiter, registerLimiter, usernameLimiter, sensitiveLimiter, uploadLimiter, importPreviewLimiter, userLimiter, webhookLimiter, publicLimiter, metaLimiter, isbnLimiter, bookSearchLimiter, coverProxyLimiter, reportLimiter, socialLimiter, commentLimiter }
