/**
 * CSP do app das lojas. No site ela vem do nginx (nginx-security.conf); dentro
 * do app não há servidor, então a política vai numa <meta>. Mesmas regras, mais
 * o endereço da API. frame-ancestors e report-uri não valem em <meta>.
 *   https://developer.mozilla.org/docs/Web/HTTP/Guides/CSP
 */
export function appPolicy(apiUrl) {
  const api = new URL(apiUrl).origin
  // iOS: a página é capacitor://localhost, declarado além do 'self'
  const self = "'self' capacitor://localhost"
  return [
    `default-src ${self}`,
    `script-src ${self} 'wasm-unsafe-eval'`,
    `style-src ${self}`,
    `img-src ${self} data: blob: ${api}`,
    `font-src ${self}`,
    `connect-src ${self} ${api}`,
    `media-src ${self} blob:`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ')
}

export default function appCsp(apiUrl) {
  return {
    name: 'librishelf:app-csp',
    transformIndexHtml: () => [{
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: appPolicy(apiUrl) },
      injectTo: 'head-prepend'
    }]
  }
}
