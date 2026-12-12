import { get, post, del } from './client'

export const assistantApi = {
  conversations: (projectId = null) =>
    get(`/api/assistant/conversations${projectId ? `?projectId=${projectId}` : ''}`).then((r) => r.conversations),
  /** Returns { conversation, messages }. */
  conversation: (id) => get(`/api/assistant/conversations/${id}`),
  create: ({ title, projectId } = {}) =>
    post('/api/assistant/conversations', { title, projectId: projectId ?? null }),
  send: (id, question) => post(`/api/assistant/conversations/${id}/messages`, { question }),
  remove: (id) => del(`/api/assistant/conversations/${id}`),
}
