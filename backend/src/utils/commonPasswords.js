/**
 * Palavras que abrem as listas de senhas mais usadas (as gerais e as do Brasil).
 * A regra de senha exige um número, então a senha comum é a palavra com algarismos
 * em volta ("senha12345", "Brasil2026"): compara só as letras.
 */
const WORDS = new Set([
  'abc', 'abcd', 'abcde', 'abcdef', 'abcdefg', 'abcdefgh', 'asd', 'asdf', 'asdfgh', 'asdfghjkl', 'qwe', 'qwer', 'qwerty', 'qwertyuiop', 'zxc', 'zxcvbn', 'zxcvbnm', 'qaz', 'qazwsx',
  'senha', 'minhasenha', 'senhaforte', 'senhasegura', 'mudar', 'mudeagora', 'trocar', 'teste', 'acesso', 'entrar', 'usuario', 'administrador',
  'password', 'passwd', 'passw', 'pass', 'admin', 'root', 'user', 'login', 'welcome', 'letmein', 'changeme', 'default', 'test', 'guest', 'master', 'secret', 'access', 'hello', 'iloveyou', 'loveyou', 'monkey', 'dragon', 'sunshine', 'princess', 'football', 'baseball', 'superman', 'batman', 'pokemon', 'naruto', 'shadow', 'freedom', 'whatever', 'trustno', 'google', 'facebook', 'instagram', 'samsung', 'iphone', 'computer', 'internet',
  'brasil', 'brazil', 'flamengo', 'corinthians', 'palmeiras', 'saopaulo', 'santos', 'vasco', 'gremio', 'internacional', 'cruzeiro', 'botafogo', 'fluminense', 'atletico', 'bahia', 'futebol',
  'amor', 'teamo', 'euteamo', 'meuamor', 'familia', 'minhavida', 'princesa', 'gostosa', 'deus', 'jesus', 'jesuscristo', 'deusefiel', 'deusmeama', 'felicidade', 'estrela', 'sucesso',
  'librishelf'
])

export function isCommonPassword(password) {
  const letters = password.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '')
  return WORDS.has(letters) || /^(.)\1*$/.test(letters)
}
