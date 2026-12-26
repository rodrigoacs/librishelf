import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { setTrustedRoot, verifyAppleJws } from '../../services/appleSignature.js'
import { appleChain } from '../helpers/appleChain.js'

const DAY = 24 * 60 * 60 * 1000
const chain = appleChain()
const payload = { notificationUUID: 'aviso-1' }

beforeEach(() => setTrustedRoot(chain.rootFingerprint))
afterAll(() => setTrustedRoot(null))

describe('assinatura dos avisos da App Store', () => {
  it('cadeia até a raiz confiada: devolve o conteúdo', () => {
    expect(verifyAppleJws(chain.sign(payload))).toMatchObject(payload)
  })

  it('por padrão só vale a raiz da Apple', () => {
    setTrustedRoot(null)
    expect(verifyAppleJws(chain.sign(payload))).toBeNull()
  })

  it('outra raiz, mesmo com a cadeia certa entre si', () => {
    expect(verifyAppleJws(appleChain().sign(payload))).toBeNull()
  })

  it('cadeia verdadeira copiada, assinada com outra chave', () => {
    const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' })
    expect(verifyAppleJws(chain.sign(payload, { signingKey: privateKey.export({ type: 'pkcs8', format: 'pem' }) }))).toBeNull()
  })

  it('folha própria com a intermediária e a raiz verdadeiras', () => {
    const own = appleChain()
    expect(verifyAppleJws(own.sign(payload, { chain: [own.x5c[0], chain.x5c[1], chain.x5c[2]] }))).toBeNull()
  })

  it('certificado que não é de assinar avisos (sem a extensão da Apple)', () => {
    const other = appleChain({ leafOid: '1.2.840.113635.100.6.11.2' })
    setTrustedRoot(other.rootFingerprint)
    expect(verifyAppleJws(other.sign(payload))).toBeNull()
  })

  it('assinado fora da validade do certificado', () => {
    expect(verifyAppleJws(chain.sign({ ...payload, signedDate: Date.now() + 60 * DAY }))).toBeNull()
    expect(verifyAppleJws(chain.sign({ ...payload, signedDate: 'ontem' }))).toBeNull()
  })

  it('sem cadeia, cadeia curta, HS256, sem assinatura e lixo', () => {
    const none = `${Buffer.from(JSON.stringify({ alg: 'none', x5c: chain.x5c })).toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.`
    for (const bad of [
      jwt.sign(payload, 'segredo'),
      jwt.sign(payload, 'segredo', { header: { alg: 'HS256', x5c: chain.x5c } }),
      chain.sign(payload, { chain: chain.x5c.slice(0, 2) }),
      chain.sign(payload, { chain: ['lixo', 'lixo', 'lixo'] }),
      none, 'a.b.c', '', null, undefined, { x: 1 }
    ]) expect(verifyAppleJws(bad)).toBeNull()
  })
})
