import { computed, ref, watch } from 'vue'
import { currentUser } from '../services/session.js'
import api from '../services/api.js'
import { normalizeThemeChoice, resolveTheme, THEME_CHOICES } from '../utils/theme.js'

/**
 * Tema e cor de destaque. O valor inicial é aplicado também por um script
 * inline no index.html (antes do CSS carregar), para não piscar o tema errado.
 *
 * Grátis, no aparelho: Automático (segue o sistema, padrão), claro ou escuro
 * e as 6 cores de destaque.
 * Pro (pacote 29), na conta: paletas extras, cores extras e ícone do app.
 * O que vem da conta vale por cima do aparelho e continua valendo sem Pro
 * (só não dá para trocar). Escolher uma opção grátis tira a do Pro da conta.
 */
export const ACCENT_COLORS = ['blue', 'green', 'purple', 'red', 'orange', 'yellow']
export const PRO_ACCENTS = ['teal', 'pink', 'indigo']
// Paleta → tema de base (os tokens da paleta valem por cima dele)
export const PRO_PALETTES = { paper: 'light', amoled: 'dark', slate: 'dark', forest: 'dark' }
export const APP_ICONS = ['night', 'paper', 'mono']

const BROWSER_BAR = { dark: '#000000', light: '#f2f2f7', paper: '#f3ecdf', amoled: '#000000', slate: '#0f172a', forest: '#0f1a14' }

const THEME_KEY = 'user-theme'
const ACCENT_KEY = 'user-accent'
// Cópia do que vem da conta, só para o index.html aplicar antes do Vue
const ACCOUNT_KEY = 'user-personalization'

// Escolha do aparelho ('auto' | 'light' | 'dark') e o tema do sistema
const themeChoice = ref('auto')
const systemDark = ref(true)
const currentTheme = computed(() => resolveTheme(themeChoice.value, systemDark.value))
const accentColor = ref('blue')
const account = ref({ palette: null, accent: null, appIcon: null })
// Tema de uma página (pacote 33): na biblioteca pública de quem tem Pro, a
// paleta e a cor do dono valem enquanto a página está aberta. Não é salvo.
const pageTheme = ref(null)
const themeVersion = ref(0)
const shownTheme = computed(() => effectiveTheme())
const shownAccent = computed(() => effectiveAccent())

function readStorage(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // modo privado / storage cheio: segue só na memória
  }
}

function activePalette() {
  const page = pageTheme.value?.palette
  if (page && PRO_PALETTES[page]) return page
  return PRO_PALETTES[account.value.palette] ? account.value.palette : null
}

function effectiveTheme() {
  return PRO_PALETTES[activePalette()] || currentTheme.value
}

function effectiveAccent() {
  const page = pageTheme.value?.accent
  if (PRO_ACCENTS.includes(page) || ACCENT_COLORS.includes(page)) return page
  return PRO_ACCENTS.includes(account.value.accent) ? account.value.accent : accentColor.value
}

function setLink(selector, href) {
  document.querySelectorAll(selector).forEach(link => {
    if (link.getAttribute('href') !== href) link.setAttribute('href', href)
  })
}

// Ícone do app: favicon da aba na hora; o manifesto vale para a próxima instalação
function applyIcon() {
  const icon = APP_ICONS.includes(account.value.appIcon) ? account.value.appIcon : null
  setLink('link[rel="icon"][type="image/svg+xml"]', icon ? `/icons/alt/${icon}.svg` : '/favicon.svg')
  setLink('link[rel="apple-touch-icon"]', icon ? `/icons/alt/${icon}-apple.png` : '/icons/apple-touch-icon.png')
  setLink('link[rel="manifest"]', icon ? `/manifest-${icon}.webmanifest` : '/manifest.webmanifest')
}

function applyTheme() {
  const root = document.documentElement
  const theme = effectiveTheme()
  const accent = effectiveAccent()
  const palette = activePalette()
  root.setAttribute('data-theme', theme)
  if (palette) root.setAttribute('data-palette', palette)
  else root.removeAttribute('data-palette')
  root.style.setProperty('--main-color-rgb', `var(--${accent}-rgb)`)
  root.style.setProperty('--main-solid-rgb', `var(--${accent}-solid-rgb)`)
  const bar = BROWSER_BAR[palette] || BROWSER_BAR[theme]
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', bar))
  applyIcon()
  themeVersion.value++
}

/** Tema do dono da página aberta ({ palette, accent }) ou null ao sair dela. */
export function setPageTheme(theme) {
  const next = theme && (theme.palette || theme.accent) ? { palette: theme.palette ?? null, accent: theme.accent ?? null } : null
  if (JSON.stringify(next) === JSON.stringify(pageTheme.value)) return
  pageTheme.value = next
  applyTheme()
}

/** Personalização da conta (do /auth/me); null ao sair. */
export function applyAccount(personalization) {
  const next = {
    palette: personalization?.palette ?? null,
    accent: personalization?.accent ?? null,
    appIcon: personalization?.appIcon ?? null
  }
  account.value = next
  const any = next.palette || next.accent || next.appIcon
  writeStorage(ACCOUNT_KEY, any ? JSON.stringify(next) : null)
  applyTheme()
}

export function initTheme() {
  const savedTheme = readStorage(THEME_KEY)
  const savedAccent = readStorage(ACCENT_KEY)

  themeChoice.value = normalizeThemeChoice(savedTheme)
  // Automático acompanha a troca do sistema ao vivo (ex.: modo escuro à noite)
  // https://developer.mozilla.org/en-US/docs/Web/API/MediaQueryList/change_event
  const scheme = window.matchMedia?.('(prefers-color-scheme: dark)')
  systemDark.value = scheme ? scheme.matches : true
  scheme?.addEventListener?.('change', event => {
    systemDark.value = event.matches
    if (themeChoice.value === 'auto') applyTheme()
  })

  if (ACCENT_COLORS.includes(savedAccent)) accentColor.value = savedAccent

  try {
    const saved = JSON.parse(readStorage(ACCOUNT_KEY) || 'null')
    if (saved) account.value = { palette: saved.palette ?? null, accent: saved.accent ?? null, appIcon: saved.appIcon ?? null }
  } catch {
    // cópia estragada: espera o /auth/me
  }

  applyTheme()

  // A conta manda: aplica quando o /auth/me chega e limpa ao sair
  watch(() => currentUser.value?.personalization, value => {
    if (currentUser.value === null) applyAccount(null)
    else if (value) applyAccount(value)
  }, { deep: true })
}

// Escolha grátis no lugar de uma do Pro: tira a do Pro da conta (sempre
// permitido, mesmo sem Pro). Falha de rede não impede a troca neste aparelho.
async function dropAccount(item) {
  if (!account.value[item]) return
  account.value = { ...account.value, [item]: null }
  writeStorage(ACCOUNT_KEY, JSON.stringify(account.value))
  if (!currentUser.value) return
  try {
    const fresh = await api.resetPersonalization(item)
    if (currentUser.value) currentUser.value.personalization = fresh
  } catch {
    // fica para a próxima vez que o /auth/me chegar
  }
}

export function useTheme() {
  /** Automático, Claro ou Escuro (tira a paleta do Pro, como as outras escolhas grátis) */
  function setTheme(choice) {
    if (!THEME_CHOICES.includes(choice)) return
    themeChoice.value = choice
    writeStorage(THEME_KEY, choice)
    dropAccount('palette')
    applyTheme()
  }

  // Menu lateral: alterna entre claro e escuro (sai do Automático)
  function toggleTheme() {
    setTheme(effectiveTheme() === 'dark' ? 'light' : 'dark')
  }

  function setAccent(colorName) {
    if (!ACCENT_COLORS.includes(colorName)) return
    accentColor.value = colorName
    writeStorage(ACCENT_KEY, colorName)
    dropAccount('accent')
    applyTheme()
  }

  return {
    // O que está valendo (conta por cima do aparelho): 'dark' | 'light' e a cor
    currentTheme: shownTheme,
    themeChoice,
    accentColor: shownAccent,
    account,
    themeVersion,
    toggleTheme,
    setTheme,
    setAccent,
    availableColors: ACCENT_COLORS
  }
}

/** Lê uma variável CSS já resolvida (para bibliotecas que não entendem var()). */
export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}
