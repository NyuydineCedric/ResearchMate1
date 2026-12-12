import { get, post, put, del } from './client'

export const referencesApi = {
  list: (projectId = null) =>
    get(`/api/references${projectId ? `?projectId=${projectId}` : ''}`).then((r) => r.references),
  create: (reference) => post('/api/references', reference).then((r) => r.reference),
  update: (id, reference) => put(`/api/references/${id}`, reference).then((r) => r.reference),
  remove: (id) => del(`/api/references/${id}`),
  discover: (query, limit = 8) => post('/api/references/search', { query, limit }),
  lookupMetadata: (identifier) => post('/api/references/metadata', { identifier }).then((r) => r.publication),
  importFile: (format, content, projectId = null) =>
    post('/api/references/import', { format, content, projectId }).then((r) => r.references),
  previewImport: (format, content) =>
    post('/api/references/import/preview', { format, content }).then((r) => r.references),
  uploadPdf: (id, fileName, fileBase64) =>
    post(`/api/references/${id}/pdf`, { fileName, fileBase64 }).then((r) => r.pdf),
  pdfText: (id) => get(`/api/references/${id}/pdf/text`).then((r) => r.pages),
  annotations: (id) => get(`/api/references/${id}/annotations`).then((r) => r.annotations),
  addAnnotation: (id, annotation) =>
    post(`/api/references/${id}/annotations`, annotation).then((r) => r.annotation),
  removeAnnotation: (id, annotationId) => del(`/api/references/${id}/annotations/${annotationId}`),
  removePdf: (id) => del(`/api/references/${id}/pdf`),
  literatureReview: (referenceIds, question) =>
    post('/api/references/literature-review', { referenceIds, question }),
}
