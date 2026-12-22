// Ícones e telas de abertura dos apps (frontend/android e frontend/ios), a
// partir do frontend/public/favicon.svg, com o Chromium do Playwright.
// Rodar de e2e/: npm run brand:apps
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { frontend, sealSvg } from './seal.mjs'

const DARK = '#121212'
const ANDROID = 'android/app/src/main/res'
const IOS = 'ios/App/App/Assets.xcassets'

// scale: largura do selo em relação ao quadro. No Android só os 66 dp do meio
// (de 108) aparecem sempre; a máscara do aparelho corta o resto.
//   https://developer.android.com/develop/ui/views/launch/icon_design_adaptive
const IMAGES = [
  { out: `${ANDROID}/mipmap-xxxhdpi/ic_launcher_foreground.png`, size: 432, scale: 0.54 },
  { out: `${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, size: 1024, scale: 0.75, background: DARK },
  { out: `${IOS}/Splash.imageset/splash.png`, size: 2732, scale: 0.14 },
  // Ficha do Google Play
  { out: 'store/play-icon.png', size: 512, scale: 0.75, background: DARK }
]

const browser = await chromium.launch()
try {
  const seal = await sealSvg()
  for (const { out, size, scale, background } of IMAGES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } })
    await page.setContent(`<style>
      body { margin: 0; height: 100vh; display: grid; place-items: center; background: ${background ?? 'transparent'} }
      svg { width: ${scale * 100}vw; height: ${scale * 100}vw }
    </style>${seal}`)
    const file = frontend(out)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, await page.screenshot({ omitBackground: !background }))
    await page.close()
    console.log(out)
  }
} finally {
  await browser.close()
}
