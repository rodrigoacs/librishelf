import { jest } from '@jest/globals'
import STATUS from '../../utils/statusCodes.js'

// O registro do erro grava no banco sem segurar a resposta. Aqui não há banco,
// e a tentativa terminava depois do Jest e derrubava a suíte no Node 22.
const recordServerError = jest.fn()
jest.unstable_mockModule('../../services/errorReportService.js', () => ({ recordServerError }))
const { default: sendError } = await import('../../utils/sendError.js')

function buildRes() {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

function lastLoggedEntry(spy) {
  const [line] = spy.mock.calls[spy.mock.calls.length - 1]
  return JSON.parse(line)
}

describe('sendError', () => {
  let consoleErrorSpy

  beforeEach(() => {
    recordServerError.mockClear()
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => { })
  })

  afterEach(() => {
    consoleErrorSpy.mockRestore()
  })

  it('erro controlado (com .status): usa o status e a mensagem originais, sem logar', () => {
    const res = buildRes()
    const error = new Error('Sem permissão.')
    error.status = STATUS.FORBIDDEN

    sendError(res, error, 'Erro ao deletar livro')

    expect(res.status).toHaveBeenCalledWith(STATUS.FORBIDDEN)
    expect(res.json).toHaveBeenCalledWith({ error: 'Sem permissão.' })
    expect(consoleErrorSpy).not.toHaveBeenCalled()
    expect(recordServerError).not.toHaveBeenCalled()
  })

  it('erro não controlado (sem .status, ex.: driver pg): esconde a mensagem original do cliente', () => {
    const res = buildRes()
    const error = new Error('column "autor" does not exist')
    error.code = '42703'

    sendError(res, error, 'Erro ao buscar livro')

    expect(res.status).toHaveBeenCalledWith(STATUS.INTERNAL_SERVER_ERROR)
    expect(res.json).toHaveBeenCalledWith({ error: 'Erro interno do servidor.' })
    expect(res.json).not.toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining('autor') })
    )
  })

  it('erro não controlado: loga o erro original completo no servidor, com o contexto', () => {
    const res = buildRes()
    const error = new Error('connect ECONNREFUSED 127.0.0.1:5432')

    sendError(res, error, 'Erro ao buscar livro')

    const logged = lastLoggedEntry(consoleErrorSpy)
    expect(logged.level).toBe('error')
    expect(logged.message).toBe('Erro ao buscar livro')
    expect(logged.meta.message).toBe(error.message)
    expect(recordServerError).toHaveBeenCalledWith(expect.objectContaining({ context: 'Erro ao buscar livro', error }))
  })

  it('erro não controlado sem contexto informado: ainda loga, com rótulo genérico', () => {
    const res = buildRes()
    const error = new Error('unexpected token')

    sendError(res, error)

    const logged = lastLoggedEntry(consoleErrorSpy)
    expect(logged.level).toBe('error')
    expect(logged.message).toBe('Erro não tratado')
    expect(res.status).toHaveBeenCalledWith(STATUS.INTERNAL_SERVER_ERROR)
  })
})