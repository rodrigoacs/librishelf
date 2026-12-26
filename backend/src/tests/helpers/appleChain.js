import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import jwt from 'jsonwebtoken'

/**
 * Cadeia de certificados como a da App Store (raiz → intermediária → folha),
 * gerada na hora com o openssl. → { rootFingerprint, sign(payload, options) }
 */
export function appleChain({ leafOid = '1.2.840.113635.100.6.11.1', days = 30 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'librishelf-apple-'))
  const at = name => path.join(dir, name)
  const openssl = (...args) => execFileSync('openssl', args, { stdio: 'pipe' })
  try {
    for (const name of ['root', 'intermediate', 'leaf']) openssl('ecparam', '-name', 'prime256v1', '-genkey', '-noout', '-out', at(`${name}.key`))
    openssl('req', '-x509', '-new', '-key', at('root.key'), '-subj', '/CN=Raiz de teste', '-days', String(days), '-out', at('root.pem'))
    fs.writeFileSync(at('intermediate.ext'), 'basicConstraints=critical,CA:TRUE\n1.2.840.113635.100.6.2.1=ASN1:NULL\n')
    fs.writeFileSync(at('leaf.ext'), `basicConstraints=critical,CA:FALSE\n${leafOid}=ASN1:NULL\n`)
    for (const [name, issuer] of [['intermediate', 'root'], ['leaf', 'intermediate']]) {
      openssl('req', '-new', '-key', at(`${name}.key`), '-subj', `/CN=${name}`, '-out', at(`${name}.csr`))
      openssl('x509', '-req', '-in', at(`${name}.csr`), '-CA', at(`${issuer}.pem`), '-CAkey', at(`${issuer}.key`), '-CAcreateserial', '-days', String(days), '-extfile', at(`${name}.ext`), '-out', at(`${name}.pem`))
    }
    const certs = ['leaf', 'intermediate', 'root'].map(name => new crypto.X509Certificate(fs.readFileSync(at(`${name}.pem`))))
    const key = fs.readFileSync(at('leaf.key'), 'utf8')
    const x5c = certs.map(cert => cert.raw.toString('base64'))
    return {
      rootFingerprint: certs[2].fingerprint256,
      x5c,
      sign: (payload, { chain = x5c, signingKey = key } = {}) => jwt.sign(
        { signedDate: Date.now(), ...payload }, signingKey, { algorithm: 'ES256', noTimestamp: true, header: { alg: 'ES256', x5c: chain } }
      )
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
