// Imagens das lojas: prints reais com uma frase em cima, em pt e en.
//
//   npm run store:shots        (no e2e/) grava em e2e/.tmp/store/<loja>/<idioma>/
//
// O app sobe como no landing/shots.mjs. Tamanhos:
//   App Store 1320 × 2868  https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
//   Play      1080 × 1920  https://support.google.com/googleplay/android-developer/answer/9866151
//   Play      1024 × 500   (imagem de destaque, obrigatória)
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { fontFaces } from '../brand/fonts.mjs'
import { sealSvg } from '../brand/seal.mjs'
import { BASE, BROWSER, SHOTS, signIn } from '../landing/screens.mjs'

const OUT = new URL('../.tmp/store/', import.meta.url)

const STORES = {
  appstore: { width: 440, height: 956, scale: 3, phone: { width: 440, height: 880 } },
  play: { width: 360, height: 640, scale: 3, phone: { width: 412, height: 700 } }
}

const SCREENS = ['library', 'reading', 'add', 'dashboard', 'public', 'year']

const TEXTS = {
  pt: {
    locale: 'pt-BR',
    tagline: 'Sua biblioteca pessoal, em todo lugar.',
    library: 'Todos os seus livros num lugar só',
    reading: 'Marque a página e veja o que falta',
    add: 'Adicione pelo ISBN ou pelo título',
    dashboard: 'Veja seu ritmo mês a mês',
    public: 'Mostre sua estante para quem quiser',
    year: 'Reveja o seu ano em livros'
  },
  en: {
    locale: 'en-US',
    tagline: 'Your personal library, everywhere.',
    library: 'All your books in one place',
    reading: 'Save your page and see what is left',
    add: 'Add by ISBN or by title',
    dashboard: 'See your pace month by month',
    public: 'Share your shelf with anyone you like',
    year: 'Look back at your year in books'
  }
}

const dataUrl = png => `data:image/png;base64,${png.toString('base64')}`

const page = (fonts, css, body) => `<!doctype html><meta charset="utf-8"><style>${fonts}
  * { box-sizing: border-box; margin: 0; }
  body { display: flex; background: #18181b; color: #fafafa; font-family: 'Source Serif 4'; overflow: hidden; }
  img { display: block; border: 1px solid rgba(84, 84, 88, .6); }
  ${css}</style>${body}`

const screenHtml = (fonts, text, shot) => page(fonts, `
  body { flex-direction: column; align-items: center; height: 100vh; }
  h1 { display: grid; flex: none; place-items: center; height: 19vh; padding: 0 7vw; font-size: min(8.4vw, 4.6vh); line-height: 1.12; font-weight: 700; text-align: center; text-wrap: balance; }
  img { width: 82vw; border-radius: 7vw; }`, `<h1>${text}</h1><img src="${shot}" alt="">`)

const bannerHtml = (fonts, icon, text, shots) => page(fonts, `
  body { width: 1024px; height: 500px; gap: 48px; padding: 0 56px 0 64px; }
  div { flex: 1; align-self: center; }
  svg { width: 104px; height: 104px; }
  h1 { margin-top: 24px; font-size: 46px; line-height: 1.12; text-wrap: balance; }
  img { width: 208px; margin-top: 56px; border-radius: 18px; align-self: flex-start; }
  img + img { margin: 104px 0 0 -24px; }`, `<div><span>${icon}</span><h1>${text}</h1></div>${shots.map(src => `<img src="${src}" alt="">`).join('')}`)

async function render(browser, html, { width, height, scale }, file) {
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
  await tab.setContent(html)
  await tab.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(img => img.decode())]))
  await writeFile(file, await tab.screenshot())
  await tab.close()
}

async function capture(browser, language, viewport) {
  const context = await browser.newContext({
    baseURL: BASE, viewport, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    locale: TEXTS[language].locale, colorScheme: 'dark', reducedMotion: 'reduce'
  })
  await context.addInitScript(value => localStorage.setItem('user-locale', value), language)
  await signIn(context)
  const shots = Object.fromEntries(await Promise.all(SCREENS.map(async name => {
    const tab = await context.newPage()
    await SHOTS[name](tab)
    return [name, dataUrl(await tab.screenshot())]
  })))
  await context.close()
  return shots
}

const browser = await chromium.launch(BROWSER)
try {
  const fonts = await fontFaces()
  const icon = await sealSvg()
  for (const [store, size] of Object.entries(STORES)) {
    for (const [language, texts] of Object.entries(TEXTS)) {
      const folder = new URL(`${store}/${language}/`, OUT)
      await mkdir(folder, { recursive: true })
      const shots = await capture(browser, language, size.phone)
      await Promise.all(SCREENS.map((name, index) =>
        render(browser, screenHtml(fonts, texts[name], shots[name]), size, new URL(`${index + 1}-${name}.png`, folder))))
      if (store === 'play') {
        await render(browser, bannerHtml(fonts, icon, texts.tagline, [shots.library, shots.dashboard]),
          { width: 1024, height: 500, scale: 1 }, new URL('destaque.png', folder))
      }
      console.log(`ok ${store}/${language}`)
    }
  }
} finally {
  await browser.close()
}
