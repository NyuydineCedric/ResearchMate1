import { get, post, del, ApiError } from './client'

async function download(path, body) {
  let response
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Could not reach the ResearchMate server. Check that the backend is running.')
  }
  if (!response.ok) {
    let message = `Request failed (${response.status}).`
    try { message = (await response.json()).error ?? message } catch { /* use the HTTP status */ }
    throw new ApiError(message, response.status)
  }
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  return {
    filename: encodedName ? decodeURIComponent(encodedName) : 'researchmate-export',
    blob: await response.blob(),
  }
}

export const datasetsApi = {
  list: () => get('/api/datasets').then((r) => r.datasets),
  get: (id, options) => get(`/api/datasets/${id}`, options).then((r) => r.dataset),
  importFile: (payload) => post('/api/datasets', payload).then((r) => r.dataset),
  importCsv: ({ sourceName, csv, projectId }) =>
    post('/api/datasets', { sourceName, csv, projectId }).then((r) => r.dataset),
  importXlsx: ({ sourceName, workbookBase64, projectId }) =>
    post('/api/datasets', { sourceName, workbookBase64, projectId }).then((r) => r.dataset),
  analyze: (id, options) => post(`/api/datasets/${id}/analyze`, options).then((r) => r.analysis),
  exportPrepared: (id, options) => download(`/api/datasets/${id}/export`, options),
  exportReportPdf: (id) => download(`/api/datasets/${id}/report.pdf`),
  remove: (id) => del(`/api/datasets/${id}`),
}
