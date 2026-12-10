/**
 * Quotes a value for CSV. Also neutralises spreadsheet formula injection: free-text survey
 * answers such as "=HYPERLINK(...)" would otherwise execute when the file is opened in Excel.
 */
export function csvCell(value) {
  let text = value === undefined || value === null ? '' : String(value)
  if (/^[=+@\t\r]/.test(text) || /^-(?![\d.])/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Builds CSV text (CRLF rows, UTF-8 BOM so Excel detects the encoding). */
export function toCsv(rows) {
  return `\ufeff${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}
