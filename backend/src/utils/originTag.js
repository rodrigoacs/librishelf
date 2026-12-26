import crypto from 'node:crypto'
import { purposeKey } from './keys.js'

/**
 * Marca do IP para o log: junta os pedidos da mesma origem no mesmo dia sem
 * guardar o endereço (a política de privacidade diz que o IP é usado por pouco
 * tempo). Muda a cada dia e só se refaz com a SECRET_KEY.
 */
export function originTag(ip, now = new Date()) {
  if (!ip) return null
  const day = now.toISOString().slice(0, 10)
  return crypto.createHmac('sha256', purposeKey('origin-tag')).update(`${day}|${ip}`).digest('hex').slice(0, 12)
}
