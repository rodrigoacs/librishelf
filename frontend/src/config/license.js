/**
 * Autoria e licença do código, mostradas na tela /license.
 *
 * Fez a sua versão? Mantenha o PROJECT, que é o crédito que a licença pede
 * (NOTICE.md), e troque só o SOURCE_URL pelo endereço do seu código: a tela
 * passa a dizer que ela é baseada no Librishelf. Quem oferece o serviço, o
 * contato e o Instagram ficam em site.js.
 */
export const PROJECT = Object.freeze({
  author: 'Rodrigo Soares',
  years: '2024–2026',
  url: 'https://github.com/rodrigoacs/librishelf'
})

export const SOURCE_URL = PROJECT.url

export const isModified = (source = SOURCE_URL) => source !== PROJECT.url

const address = url => url.replace(/^https?:\/\//, '')

/** Links para fora usados nos textos legais ({source}, {agpl}…; LegalText.vue). */
export const LICENSE_LINKS = Object.freeze({
  source: { url: SOURCE_URL, label: address(SOURCE_URL) },
  project: { url: PROJECT.url, label: address(PROJECT.url) },
  notice: { url: `${SOURCE_URL}/blob/main/NOTICE.md`, label: 'NOTICE.md' },
  agpl: { url: 'https://www.gnu.org/licenses/agpl-3.0.html', label: 'GNU Affero General Public License' },
  openLibrary: { url: 'https://openlibrary.org', label: 'Open Library' }
})
