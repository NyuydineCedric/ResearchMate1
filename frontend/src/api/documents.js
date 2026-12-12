import { get, post, put, del } from './client'

export const documentsApi = {
  list: () => get('/api/documents').then((r) => r.documents),
  create: (doc) => post('/api/documents', doc).then((r) => r.document),
  update: (id, doc) => put(`/api/documents/${id}`, doc).then((r) => r.document),
  remove: (id) => del(`/api/documents/${id}`),
  shareInfo: (id) => get(`/api/documents/${id}/share`),
  createShare: (id, permission) => post(`/api/documents/${id}/share`, { permission }),
  updateShare: (id, permission) => put(`/api/documents/${id}/share`, { permission }),
  revokeShare: (id) => del(`/api/documents/${id}/share`),
  comments: (id) => get(`/api/documents/${id}/comments`).then((r) => r.comments),
  changes: (id) => get(`/api/documents/${id}/changes`).then((r) => r.changes),
  change: (id, changeId) => get(`/api/documents/${id}/changes/${changeId}`).then((r) => r.change),
  reviewChange: (id, changeId, decision) =>
    post(`/api/documents/${id}/changes/${changeId}`, { decision }),
  getShared: (token) => get(`/api/shared-documents/${token}`),
  saveShared: (token, document) => put(`/api/shared-documents/${token}`, document),
  addSharedComment: (token, comment) => post(`/api/shared-documents/${token}/comments`, comment)
}

export const writingApi = {
  /** action: draft | edit | continue | improve | proofread | academic-tone | outline | brainstorm | summarize */
  suggest: ({ action, prompt, sourceText, sourceHtml, referenceText }) =>
    post('/api/writing-assistant', { action, prompt, sourceText, sourceHtml, referenceText }).then((r) => r.text),
  uploadReferenceFile: ({ fileName, fileBase64 }) =>
    post('/api/writing-assistant/reference', { fileName, fileBase64 }).then((r) => r.reference),
  generateImage: (prompt) =>
    post('/api/generated-images', { prompt }).then((r) => r.image),
}
