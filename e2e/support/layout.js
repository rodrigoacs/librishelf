import { expect } from '@playwright/test'

/** Larguras de celular comuns: Android de entrada e iPhone 16e */
export const PHONE_WIDTHS = [360, 390]

/**
 * Botões lado a lado, cada um com o texto numa linha só (44 px de altura; com o
 * texto quebrado passam de 50).
 */
export async function expectSameRow(...buttons) {
  const boxes = []
  for (const button of buttons) {
    await expect(button).toBeVisible()
    boxes.push(await button.boundingBox())
  }
  for (const box of boxes) {
    expect(box.y).toBe(boxes[0].y)
    expect(box.height).toBeLessThan(50)
  }
}

/** Texto numa linha só (rótulos e títulos fixos do app, não o que a pessoa escreve) */
export async function expectOneLine(locator) {
  await expect(locator).toBeVisible()
  const lines = await locator.evaluate(element => {
    const range = document.createRange()
    range.selectNodeContents(element)
    return new Set([...range.getClientRects()].filter(rect => rect.width > 1).map(rect => Math.round(rect.top))).size
  })
  expect(lines).toBe(1)
}
