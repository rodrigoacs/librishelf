import { describe, it, expect } from 'vitest'
import postcss from 'postcss'
import hoverMedia from './hoverMedia.js'

const run = css => postcss([hoverMedia()]).process(css, { from: undefined }).css.replace(/\s*([{}])\s*/g, ' $1 ').replace(/\s+/g, ' ').trim()

describe('hoverMedia (PostCSS)', () => {
  it('põe a regra de hover dentro de @media (hover: hover)', () => {
    expect(run('.a:hover { color: red }')).toBe('@media (hover: hover) { .a:hover { color: red } }')
  })

  it('separa o hover dos outros seletores da mesma regra, na mesma posição', () => {
    expect(run('.a:hover, .a:focus-visible { color: red } .b { color: blue }'))
      .toBe('.a:focus-visible { color: red } @media (hover: hover) { .a:hover { color: red } } .b { color: blue }')
  })

  it('funciona dentro de outro @media', () => {
    expect(run('@media (max-width: 600px) { .a:hover { color: red } }'))
      .toBe('@media (max-width: 600px) { @media (hover: hover) { .a:hover { color: red } } }')
  })

  it('não mexe no que já está num @media de hover nem em regra sem hover', () => {
    const css = '@media (hover: hover) { .a:hover { color: red } } .b:focus { color: blue }'
    expect(run(css)).toBe(css)
  })
})
