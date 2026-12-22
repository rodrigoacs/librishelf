import { beforeEach, expect, it, vi } from 'vitest'

const store = vi.hoisted(() => ({
  purchaseProduct: vi.fn(), finishTransaction: vi.fn(), restorePurchases: vi.fn(), getPurchases: vi.fn(), getProducts: vi.fn()
}))
const api = vi.hoisted(() => ({ startApplePurchase: vi.fn(), confirmApplePurchase: vi.fn() }))

vi.mock('@capgo/native-purchases', () => ({ NativePurchases: store }))
vi.mock('../api.js', () => ({ default: api }))
vi.mock('../plan.js', () => ({ refresh: vi.fn() }))
vi.mock('../session.js', () => ({ isAuthenticated: { value: false } }))

const { purchase, restore, storeOffers } = await import('./purchases.js')
const annual = { code: 'annual', id: 'com.librishelf.app.pro.annual' }

beforeEach(() => {
  vi.resetAllMocks()
  api.startApplePurchase.mockResolvedValue({ accountToken: 'conta' })
  store.purchaseProduct.mockResolvedValue({ transactionId: '7' })
})

it('compra: leva o código da conta e só encerra depois da confirmação do servidor', async () => {
  expect(await purchase(annual)).toBe('done')
  expect(store.purchaseProduct).toHaveBeenCalledWith({ productIdentifier: annual.id, appAccountToken: 'conta' })
  expect(api.confirmApplePurchase.mock.invocationCallOrder[0]).toBeLessThan(store.finishTransaction.mock.invocationCallOrder[0])
})

it('servidor recusa ou cai: a compra fica aberta para a App Store entregar de novo', async () => {
  api.confirmApplePurchase.mockRejectedValue(Object.assign(new Error('fora do ar'), { code: 'APPLE_UNAVAILABLE' }))
  await expect(purchase(annual)).rejects.toThrow('fora do ar')
  expect(store.finishTransaction).not.toHaveBeenCalled()
})

it('não pode comprar agora: nem abre a tela da Apple', async () => {
  api.startApplePurchase.mockRejectedValue(new Error('já tem Pro'))
  await expect(purchase(annual)).rejects.toThrow('já tem Pro')
  expect(store.purchaseProduct).not.toHaveBeenCalled()
})

it.each([['User cancelled', 'canceled'], ['Transaction pending', 'pending']])('%s → %s', async (message, result) => {
  store.purchaseProduct.mockRejectedValue(new Error(message))
  expect(await purchase(annual)).toBe(result)
})

it('restaurar: a mais recente do Librishelf, ou nada', async () => {
  store.getPurchases.mockResolvedValue({ purchases: [] })
  expect(await restore()).toBe('nothing')
  store.getPurchases.mockResolvedValue({ purchases: [
    { transactionId: '1', productIdentifier: annual.id, purchaseDate: '2026-01-01' },
    { transactionId: '2', productIdentifier: annual.id, purchaseDate: '2027-01-01' }
  ] })
  expect(await restore()).toBe('restored')
  expect(api.confirmApplePurchase).toHaveBeenCalledWith('2')
})

it('ofertas: mensal e anual com o preço da loja; produto ausente fica de fora', async () => {
  store.getProducts.mockResolvedValue({ products: [{ identifier: annual.id, priceString: 'R$ 49,90' }] })
  expect(await storeOffers()).toEqual([{ ...annual, price: 'R$ 49,90' }])
})
