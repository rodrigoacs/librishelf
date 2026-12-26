/**
 * CSV (RFC 4180) sem dependência: aspas, aspas duplicadas, quebras de linha
 * e separadores dentro de campos entre aspas, CRLF e BOM do Excel.
 *   https://www.rfc-editor.org/rfc/rfc4180
 *
 * O separador padrão é a vírgula (Goodreads, Librishelf). CSV genérico pode
 * vir com ponto e vírgula (Excel em português) ou tab: sniffDelimiter() olha
 * a primeira linha, fora das aspas.
 */
export const DELIMITERS = [',', ';', '\t']

/**
 * Percorre o CSV chamando onRow(campos) em cada linha com algum conteúdo
 * (linhas em branco e o fim do arquivo não contam). `false` encerra a leitura.
 */
function eachRow(text, { delimiter = ',' }, onRow) {
  const input = String(text).replace(/^﻿/, '')
  let row = []
  let field = ''
  let inQuotes = false
  const endRow = () => {
    row.push(field)
    const cells = row
    row = []
    field = ''
    return cells.some(cell => cell.trim() !== '') ? onRow(cells) : undefined
  }

  for (let i = 0; i < input.length; i++) {
    const char = input[i]

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      inQuotes = true
    } else if (char === delimiter) {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++
      if (endRow() === false) return
    } else {
      field += char
    }
  }

  if (field !== '' || row.length > 0) endRow()
}

/** Texto CSV → lista de linhas (cada linha é uma lista de campos). */
export function parseCsv(text, options = {}) {
  const rows = []
  eachRow(text, options, (cells) => { rows.push(cells) })
  return rows
}

const trimAll = cells => cells.map(name => name.trim())

/** Nomes das colunas (a primeira linha), sem ler o resto do arquivo. */
export function readHeader(text, options = {}) {
  let headers = []
  eachRow(text, options, (cells) => {
    headers = trimAll(cells)
    return false
  })
  return headers
}

/** Separador mais frequente na primeira linha (fora das aspas); vírgula no empate. */
export function sniffDelimiter(text) {
  const input = String(text).replace(/^﻿/, '')
  const counts = Object.fromEntries(DELIMITERS.map(d => [d, 0]))
  let inQuotes = false
  for (const char of input) {
    if (char === '"') inQuotes = !inQuotes
    else if (!inQuotes && (char === '\n' || char === '\r')) break
    else if (!inQuotes && char in counts) counts[char]++
  }
  return DELIMITERS.reduce((best, d) => (counts[d] > counts[best] ? d : best), ',')
}

/**
 * Linhas → objetos usando a primeira linha como cabeçalho. O custo é linhas ×
 * colunas: em arquivo de usuário, confira as colunas antes (readHeader) e passe
 * maxRows. As linhas além dele entram só na contagem (`total`).
 */
export function csvToObjects(text, { maxRows = Infinity, ...options } = {}) {
  let headers = null
  let total = 0
  const records = []
  eachRow(text, options, (cells) => {
    if (!headers) {
      headers = trimAll(cells)
      return
    }
    total++
    if (total <= maxRows) records.push(Object.fromEntries(headers.map((name, i) => [name, cells[i] ?? ''])))
  })
  return { headers: headers ?? [], records, total }
}

function escapeCell(value) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  // Fórmula em planilha (=, +, -, @ no começo) vira texto: evita "CSV injection".
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Lista de linhas → texto CSV (com BOM para o Excel abrir acentos certo). */
export function toCsv(rows) {
  return '﻿' + rows.map(cells => cells.map(escapeCell).join(',')).join('\r\n') + '\r\n'
}
