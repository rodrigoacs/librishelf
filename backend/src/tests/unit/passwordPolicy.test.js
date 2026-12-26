import { validatePassword } from '../../utils/passwordPolicy.js'

describe('senhas fáceis de adivinhar', () => {
  it.each(['senha12345', 'Senha2026!', 'password1', 'qwerty123', '123abc123', 'aaaaaaa1', 'Librishelf1', 'flamengo2026', 'teamo123', 'Família-2024'])('recusa %s', password => {
    expect(validatePassword(password)).toMatchObject({ valid: false, code: 'PASSWORD_TOO_COMMON' })
  })

  it.each(['estante-7391', 'novaSenha2026', 'livros26', 'Estante2026e2e', 'abcdefg1x', 'minha senha 1 do café'])('aceita %s', password => {
    expect(validatePassword(password).valid).toBe(true)
  })
})
