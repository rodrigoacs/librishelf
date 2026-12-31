import { OFFER_ORDER } from '../config/plan.js'

/**
 * Ofertas do Pro vindas de GET /plan/offers (preço, vagas, janela), usadas pela
 * tela de Preços e pela landing. Os valores ficam só no banco (tabela offers).
 */
export const FOUNDER_OFFERS = Object.freeze(['founder_annual', 'founder_lifetime'])

/** Com limite de vagas, esgotada e ainda dentro da janela: aparece como "Esgotado". */
export function isSoldOutInWindow(offer, now = Date.now()) {
  const inWindow = (!offer.startsAt || new Date(offer.startsAt).getTime() <= now) && (!offer.endsAt || new Date(offer.endsAt).getTime() > now)
  return offer.slotsTotal !== null && offer.slotsLeft === 0 && inWindow
}

/**
 * As que aparecem, na ordem de OFFER_ORDER: à venda, esgotadas na janela e o
 * fundador anual para quem já tem um ativo (pode renovar com a janela fechada).
 */
export function visibleOffers(offers = [], { founderRenewal = false, now = Date.now() } = {}) {
  return OFFER_ORDER
    .map(code => offers.find(offer => offer.code === code))
    .filter(offer => offer && (offer.available || (offer.code === 'founder_annual' && founderRenewal) || isSoldOutInWindow(offer, now)))
}

/** Quanto o anual custa a menos que 12 meses do mensal, em centavos (0 = nada a dizer). */
export function annualSaving(offers = []) {
  const price = code => offers.find(offer => offer.code === code && offer.available)?.priceCents
  const [monthly, annual] = [price('monthly'), price('annual')]
  return monthly && annual ? Math.max(monthly * 12 - annual, 0) : 0
}

/** Só as que dá para comprar agora (a landing não mostra esgotadas). */
export const offersForSale = offers => visibleOffers(offers).filter(offer => offer.available)
