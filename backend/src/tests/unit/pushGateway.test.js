import { apnsOutcome, apnsRequest, fcmMessage, fcmOutcome } from '../../services/pushGateway.js'

const message = { title: 'T', body: 'B', path: '/community', collapseId: 'request-7' }

describe('mensagens de push', () => {
  it('APNs: cabeçalhos obrigatórios e caminho do app no corpo', () => {
    const { headers, body } = apnsRequest('abc', message)
    expect(headers).toMatchObject({ ':path': '/3/device/abc', 'apns-topic': 'com.librishelf.app', 'apns-push-type': 'alert', 'apns-collapse-id': 'request-7' })
    expect(body).toEqual({ aps: { alert: { title: 'T', body: 'B' }, sound: 'default' }, path: '/community' })
  })

  it('FCM: canal, etiqueta e caminho', () => {
    expect(fcmMessage('abc', message).message).toMatchObject({
      token: 'abc', data: { path: '/community' }, android: { notification: { channel_id: 'avisos', tag: 'request-7' } }
    })
  })
})

describe('resultado da entrega', () => {
  it.each([[200, null, 'sent'], [410, 'Unregistered', 'dead'], [400, 'BadDeviceToken', 'dead'], [403, 'InvalidProviderToken', 'failed'], [429, 'TooManyRequests', 'retry'], [503, 'Shutdown', 'retry']])('APNs %s %s → %s', (status, reason, outcome) => {
    expect(apnsOutcome(status, reason)).toBe(outcome)
  })

  it.each([[200, undefined, 'sent'], [404, 'UNREGISTERED', 'dead'], [400, 'INVALID_ARGUMENT', 'failed'], [500, 'INTERNAL', 'retry']])('FCM %s %s → %s', (status, code, outcome) => {
    expect(fcmOutcome(status, code)).toBe(outcome)
  })
})
