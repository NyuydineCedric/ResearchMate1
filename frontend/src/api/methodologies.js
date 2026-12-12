import { get, post, put } from './client'

export const methodologiesApi = {
  list: (projectId = null) =>
    get(`/api/methodologies${projectId ? `?projectId=${projectId}` : ''}`).then((r) => r.methodologies),
  get: (id) => get(`/api/methodologies/${id}`).then((r) => r.methodology),
  create: (draft) => post('/api/methodologies', draft).then((r) => r.methodology),
  update: (id, draft) => put(`/api/methodologies/${id}`, draft).then((r) => r.methodology),
  generate: (information) => post('/api/methodologies/generate', { information }),
  generateSection: (section, information, currentContent) =>
    post(`/api/methodologies/sections/${section}`, { information, currentContent }),
  chat: (question, information, sections, messages) =>
    post('/api/methodologies/chat', { question, information, sections, messages }),
}
