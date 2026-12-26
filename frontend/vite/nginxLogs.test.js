import fs from 'node:fs'
import { describe, expect, it } from 'vitest'

const conf = fs.readFileSync(new URL('../nginx.conf', import.meta.url), 'utf8')

describe('registro de acesso do nginx', () => {
  // Links antigos de e-mail (?token=) e imagens do app (?media=) levam credencial
  it('não grava a query nem o Referer', () => {
    const format = conf.match(/log_format (\S+)([^;]+);/)
    expect(format).not.toBeNull()
    expect(conf).toMatch(new RegExp(`access_log \\S+ ${format[1]};`))
    expect(format[2]).toContain('$path_only')
    expect(format[2]).not.toMatch(/\$(request|request_uri|args|query_string|http_referer)\b/)
  })
})
