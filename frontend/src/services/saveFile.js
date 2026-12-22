/**
 * Entrega um arquivo para a pessoa: no navegador, baixa; no app, abre a folha
 * do sistema (salvar em Arquivos, mandar por mensagem…).
 */
export async function saveFile(blob, filename) {
  if (import.meta.env.MODE === 'app') return (await import('./native/files.js')).shareFile(blob, filename)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
