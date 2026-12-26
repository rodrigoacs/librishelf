import { X509Certificate } from 'node:crypto'
import jwt from 'jsonwebtoken'

/**
 * Assinatura dos avisos da App Store: JWS com a cadeia de certificados no
 * cabeçalho (x5c: folha, intermediária, raiz). As conferências são as da
 * biblioteca oficial da Apple:
 *   https://github.com/apple/app-store-server-library-node/blob/main/jws_verification.ts
 *
 * Raiz: Apple Root CA - G3, pelo SHA-256 publicado em
 *   https://support.apple.com/en-us/121672
 */
const APPLE_ROOT_G3 = '63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79'

// Extensões que a Apple põe no certificado de assinar avisos e no que o emitiu,
// como aparecem no certificado (DER). O Node não expõe extensões por OID.
const LEAF_OID = Buffer.from('060a2a864886f76364060b01', 'hex') // 1.2.840.113635.100.6.11.1
const INTERMEDIATE_OID = Buffer.from('060a2a864886f76364060201', 'hex') // 1.2.840.113635.100.6.2.1

let trustedRoot = APPLE_ROOT_G3
/** Só para testes: raiz própria; sem valor, volta a da Apple. */
export function setTrustedRoot(fingerprint) { trustedRoot = fingerprint || APPLE_ROOT_G3 }

const issuedBy = (cert, issuer) => cert.checkIssued(issuer) && cert.verify(issuer.publicKey)
const validAt = (cert, time) => Date.parse(cert.validFrom) <= time && time <= Date.parse(cert.validTo)

/** Conteúdo do aviso, ou null se não veio mesmo da Apple. */
export function verifyAppleJws(jws) {
  try {
    const { x5c } = jwt.decode(jws, { complete: true }).header
    if (x5c.length !== 3) return null
    const chain = x5c.map(cert => new X509Certificate(Buffer.from(cert, 'base64')))
    const [leaf, intermediate, root] = chain

    const trusted = root.fingerprint256 === trustedRoot
      && intermediate.ca && issuedBy(intermediate, root) && issuedBy(leaf, intermediate)
      && leaf.raw.includes(LEAF_OID) && intermediate.raw.includes(INTERMEDIATE_OID)
    if (!trusted) return null

    const payload = jwt.verify(jws, leaf.publicKey, { algorithms: ['ES256'] })
    return chain.every(cert => validAt(cert, payload.signedDate)) ? payload : null
  } catch {
    return null
  }
}
