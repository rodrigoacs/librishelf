/**
 * Roda `work` guardando o que o logger escreveu (uma linha JSON por evento).
 * → [{ level, message, meta }]
 */
export async function captureLogs(work) {
  const original = { log: console.log, error: console.error }
  const lines = []
  console.log = console.error = line => { lines.push(String(line)) }
  try {
    await work()
  } finally {
    Object.assign(console, original)
  }
  return lines.map((line) => {
    try { return JSON.parse(line) } catch { return { message: line } }
  })
}
