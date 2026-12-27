/**
 * licenses.txt, que o Vite gera no build (vite.config.js → build.license):
 * um "## nome - versão (licença)" por biblioteca, seguido do texto dela.
 */
const HEADING = /^## (\S+) - (\S+) \((.+)\)$/

export function parseLicenses(text) {
  const libraries = []
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const heading = line.match(HEADING)
    if (heading) {
      const [, name, version, license] = heading
      libraries.push({ name, version, license, text: '' })
    } else if (libraries.length) {
      libraries.at(-1).text += `${line}\n`
    }
  }
  return libraries.map(library => ({ ...library, text: library.text.trim() }))
}
