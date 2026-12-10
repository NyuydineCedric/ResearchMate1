/** Triggers a browser download for in-memory text content. */
export function downloadFile(filename, content, contentType = 'text/plain') {
  const blob = new Blob([content], { type: `${contentType};charset=utf-8` })
  downloadBlob(filename, blob)
}

/** Triggers a browser download for an existing Blob. */
export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Strips characters that are illegal in file names on Windows/macOS/Linux. */
export function safeFileName(name, fallback = 'research-draft') {
  // eslint-disable-next-line no-control-regex
  const cleaned = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim().slice(0, 100)
  return cleaned || fallback
}
