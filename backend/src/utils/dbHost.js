import net from 'node:net'

const PRIVATE_IP = /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd]|fe80:)/i

/** Banco nesta máquina (inclui túnel SSH, que chega por localhost). */
export const isLoopback = host => host === 'localhost' || host === '::1' || /^127\./.test(host ?? '')

/**
 * Endereço que passa pela internet. Nome sem ponto (serviço do Docker), .local e
 * .internal (host.docker.internal) ficam na rede da máquina.
 */
export function isPublicHost(host) {
  if (!host || isLoopback(host)) return false
  if (net.isIP(host)) return !PRIVATE_IP.test(host)
  return host.includes('.') && !/\.(local|internal|localhost)$/i.test(host)
}
