import { NativePurchases } from '@capgo/native-purchases'
import { watch } from 'vue'
import api from '../api.js'
import { refresh } from '../plan.js'
import { isAuthenticated } from '../session.js'

/**
 * Pro pela App Store (só iPhone). A compra só é dada por encerrada
 * (finishTransaction) depois que o servidor a confirma: se o app fechar no
 * meio, a App Store a entrega de novo na próxima abertura.
 *   https://developer.apple.com/documentation/storekit/transaction/finish()
 */
// Os mesmos ids do backend (services/appleStore.js)
const PRODUCTS = { monthly: 'com.librishelf.app.pro.monthly', annual: 'com.librishelf.app.pro.annual' }

/** → [{ code, id, price }], com o preço já no formato da loja da pessoa */
export async function storeOffers() {
  const { products } = await NativePurchases.getProducts({ productIdentifiers: Object.values(PRODUCTS) })
  return Object.entries(PRODUCTS).flatMap(([code, id]) => {
    const product = products.find(item => item.identifier === id)
    return product ? [{ code, id, price: product.priceString }] : []
  })
}

async function confirm({ transactionId }) {
  try {
    await api.confirmApplePurchase(transactionId)
  } catch (error) {
    // De outra conta: não adianta a App Store entregar de novo nesta
    if (error.code !== 'APPLE_OTHER_ACCOUNT') throw error
    await NativePurchases.finishTransaction({ transactionId })
    throw error
  }
  await NativePurchases.finishTransaction({ transactionId })
  await refresh()
}

/** → 'done' | 'canceled' (fechou a tela da Apple) | 'pending' (espera aprovação dos pais) */
export async function purchase(offer) {
  const { accountToken } = await api.startApplePurchase()
  let transaction
  try {
    transaction = await NativePurchases.purchaseProduct({ productIdentifier: offer.id, appAccountToken: accountToken })
  } catch (error) {
    // O plugin só diferencia pelo texto do erro
    if (/cancel/i.test(error.message)) return 'canceled'
    if (/pending/i.test(error.message)) return 'pending'
    throw error
  }
  await confirm(transaction)
  return 'done'
}

/** Compra feita em outro aparelho, ou antes de reinstalar. → 'restored' | 'nothing' */
export async function restore() {
  await NativePurchases.restorePurchases()
  const { purchases } = await NativePurchases.getPurchases({ onlyCurrentEntitlements: true })
  const latest = purchases.filter(item => Object.values(PRODUCTS).includes(item.productIdentifier))
    .sort((a, b) => new Date(b.purchaseDate) - new Date(a.purchaseDate))[0]
  if (!latest) return 'nothing'
  await confirm(latest)
  return 'restored'
}

/** Tela de assinaturas da App Store (trocar de plano, cancelar). */
export const manage = () => NativePurchases.manageSubscriptions()

/** Compras que ficaram sem confirmar e as que chegam depois (aprovação dos pais). */
export async function startPurchases() {
  const later = transaction => confirm(transaction).catch(() => { /* a App Store entrega de novo na próxima abertura */ })
  await NativePurchases.addListener('transactionUpdated', later)
  watch(isAuthenticated, async signedIn => {
    if (!signedIn) return
    const { transactions } = await NativePurchases.getUnfinishedTransactions()
    for (const transaction of transactions) await later(transaction)
  }, { immediate: true })
}
