import { afterEach, describe, expect, it, vi } from 'vitest'
import { shareLink } from './share.js'

const invite = { title: 'Librishelf', text: 'Dá uma olhada:', url: 'https://librishelf.com/' }

function device({ touch, share, writeText = vi.fn(async () => {}) }) {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: touch }) })
  vi.stubGlobal('navigator', { share, clipboard: { writeText } })
  return writeText
}

afterEach(() => vi.unstubAllGlobals())

describe('shareLink', () => {
  it('no toque abre a folha do sistema, sem o texto de copiar', async () => {
    const share = vi.fn(async () => {})
    const writeText = device({ touch: true, share })
    expect(await shareLink({ ...invite, copy: 'outro' })).toBe('shared')
    expect(share).toHaveBeenCalledWith(invite)
    expect(writeText).not.toHaveBeenCalled()
  })

  it('fechar a folha não copia nada', async () => {
    const writeText = device({ touch: true, share: async () => { throw Object.assign(new Error(), { name: 'AbortError' }) } })
    expect(await shareLink(invite)).toBe('cancelled')
    expect(writeText).not.toHaveBeenCalled()
  })

  it('no computador copia o link, o texto sem link ou o que vier em copy', async () => {
    const writeText = device({ touch: false, share: vi.fn() })
    expect(await shareLink(invite)).toBe('copied')
    await shareLink({ text: 'Só texto' })
    await shareLink({ ...invite, copy: 'Dá uma olhada:\nhttps://librishelf.com/' })
    expect(writeText.mock.calls.flat()).toEqual([invite.url, 'Só texto', 'Dá uma olhada:\nhttps://librishelf.com/'])
  })

  it('sem área de transferência avisa que falhou', async () => {
    device({ touch: false, writeText: async () => { throw new Error('negado') } })
    expect(await shareLink(invite)).toBe('failed')
  })
})
