/**
 * Seções da Conta: a lista (à esquerda no largo, a primeira tela no celular),
 * o endereço de cada uma (?section=) e a busca. `terms` são chaves dos
 * locales com o que existe dentro da seção; `anchors`, os ids antigos (links
 * de e-mail como #settings-backup) que abrem nela.
 */
import { normalizeText } from './normalizeText.js'

export const SETTINGS_SECTIONS = [
  {
    id: 'profile', group: 0, icon: 'pi pi-user', tone: 'indigo', anchors: [],
    terms: ['avatar.title', 'settings.account.username', 'settings.account.email']
  },
  {
    id: 'public', group: 0, icon: 'pi pi-globe', tone: 'teal', anchors: ['settings-profile-page', 'settings-privacy'],
    terms: ['profilePage.bio', 'profilePage.favorites', 'profilePage.visits.title', 'settings.public.toggle', 'settings.indexing.toggle', 'settings.community.toggle', 'settings.activity.toggle', 'block.listTitle', 'settings.groups.privacy']
  },
  {
    id: 'appearance', group: 1, icon: 'pi pi-palette', tone: 'orange', anchors: ['settings-personalization'],
    terms: ['theme.title', 'theme.accentGroup', 'personalization.palette.title', 'personalization.accent.title', 'personalization.icon.title', 'personalization.cover.title']
  },
  {
    id: 'notifications', group: 1, icon: 'pi pi-bell', tone: 'red', anchors: ['settings-notifications', 'settings-push'],
    terms: ['settings.notifications.title', 'settings.notifications.follow']
  },
  {
    id: 'plan', group: 1, icon: 'pi pi-star', tone: 'purple', anchors: ['settings-plan'],
    terms: ['settings.plan.current', 'settings.plan.history', 'settings.plan.withdraw', 'settings.plan.cancel']
  },
  {
    id: 'security', group: 2, icon: 'pi pi-shield', tone: 'green', anchors: [],
    terms: ['settings.password.title']
  },
  {
    id: 'data', group: 2, icon: 'pi pi-database', tone: 'gray', anchors: ['settings-backup'],
    terms: ['settings.data.exportJson', 'settings.data.exportCsv', 'settings.data.importTitle', 'backup.title', 'settings.delete.button']
  }
]

/** Seção pedida pelo endereço (?section= ou uma âncora antiga), ou null. */
export function sectionFromRoute({ query = {}, hash = '' } = {}) {
  const anchor = hash.slice(1)
  return SETTINGS_SECTIONS.find(section => section.id === query.section)?.id
    ?? SETTINGS_SECTIONS.find(section => anchor && section.anchors.includes(anchor))?.id
    ?? null
}

/**
 * Busca em Conta, sem acento nem maiúscula: [{ section, label }]. O nome da
 * seção acha tudo o que há nela; `t` traduz as chaves.
 */
export function searchSettings(text, t) {
  const wanted = normalizeText(text.trim())
  if (!wanted) return []
  return SETTINGS_SECTIONS.flatMap(section => {
    const whole = normalizeText(t(`settings.sections.${section.id}`)).includes(wanted)
    return section.terms
      .map(key => ({ section, label: t(key) }))
      .filter(item => whole || normalizeText(item.label).includes(wanted))
  })
}
