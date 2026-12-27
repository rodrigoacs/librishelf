import { describe, expect, it } from 'vitest'
import { parseLicenses } from './licenses.js'

describe('licenças das bibliotecas (licenses.txt do Vite)', () => {
  it('separa nome, versão, licença e texto de cada biblioteca', () => {
    const text = [
      '# Licenses', '', 'The app bundles dependencies which contain the following licenses:', '',
      '## @vue/shared - 3.5.43 (MIT)', '', 'The MIT License (MIT)', '', 'Copyright (c) 2018', '',
      '## tipos - 1.0.0-beta.2 (MIT OR CC0-1.0)', '', 'Outro texto', ''
    ].join('\n')
    expect(parseLicenses(text)).toEqual([
      { name: '@vue/shared', version: '3.5.43', license: 'MIT', text: 'The MIT License (MIT)\n\nCopyright (c) 2018' },
      { name: 'tipos', version: '1.0.0-beta.2', license: 'MIT OR CC0-1.0', text: 'Outro texto' }
    ])
  })

  it('biblioteca sem texto de licença entra só com o nome', () => {
    expect(parseLicenses('## solta - 1.0.0 (ISC)\n')).toEqual([{ name: 'solta', version: '1.0.0', license: 'ISC', text: '' }])
  })

  // No servidor de desenvolvimento o arquivo não existe e vem o index.html
  it('outro conteúdo ou vazio não gera bibliotecas', () => {
    expect(parseLicenses('<!doctype html>\n<html></html>')).toEqual([])
    expect(parseLicenses(null)).toEqual([])
  })
})
