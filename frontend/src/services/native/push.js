import { PushNotifications } from '@capacitor/push-notifications'
import { watch } from 'vue'
import api from '../api.js'
import i18n from '../../i18n.js'
import { isAuthenticated } from '../session.js'
import { PLATFORM } from '../../config/app.js'

/**
 * Avisos no celular. O sistema só pergunta uma vez, então o pedido sai quando
 * a pessoa toca em "Ativar" na Conta, nunca ao abrir o app.
 *   https://capacitorjs.com/docs/apis/push-notifications
 */
// Mesmo canal de services/pushGateway.js no backend
const CHANNEL = 'avisos'

const locale = () => (i18n.global.locale.value === 'en' ? 'en' : 'pt')

/** → 'granted' | 'denied' | 'prompt' */
export async function pushStatus() {
  const { receive } = await PushNotifications.checkPermissions()
  return receive.startsWith('prompt') ? 'prompt' : receive
}

async function register() {
  if (PLATFORM === 'android') {
    await PushNotifications.createChannel({ id: CHANNEL, name: i18n.global.t('settings.push.title'), importance: 4 })
  }
  await PushNotifications.register()
}

export async function enablePush() {
  const { receive } = await PushNotifications.requestPermissions()
  if (receive === 'granted') await register()
  return receive
}

/** Ouve os avisos e registra o aparelho a cada entrada (o token pode mudar). */
export async function startPush(router) {
  await PushNotifications.addListener('registration', ({ value }) => {
    api.registerPushDevice(value, locale()).catch(() => { /* tenta de novo na próxima abertura */ })
  })
  await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
    const path = notification.data?.path
    if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')) router.push(path)
  })
  watch(isAuthenticated, async signedIn => {
    if (signedIn && await pushStatus() === 'granted') await register()
  }, { immediate: true })
}
