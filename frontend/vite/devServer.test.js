import { describe, expect, it } from 'vitest'
import pkg from '../package.json' with { type: 'json' }

// O servidor do Vite lê arquivos do computador: exposto na rede, uma falha dele
// vira acesso à máquina (GHSA-p4f5-76q4-ffq7). Só o dev:lan abre, de propósito.
describe('servidor de desenvolvimento', () => {
  it('npm run dev atende só este computador', () => {
    expect(pkg.scripts.dev).not.toMatch(/--host/)
    expect(pkg.scripts['dev:lan']).toMatch(/--host/)
  })
})
