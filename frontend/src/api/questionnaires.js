import { get, post, put, del } from './client'

export const questionnairesApi = {
  list: () => get('/api/questionnaires').then((r) => r.questionnaires),
  create: (q) => post('/api/questionnaires', q).then((r) => r.questionnaire),
  update: (id, q) => put(`/api/questionnaires/${id}`, q).then((r) => r.questionnaire),
  remove: (id) => del(`/api/questionnaires/${id}`),
  generate: ({ topic, questionCount, questionStyle, projectId }) =>
    post('/api/questionnaires/generate', { topic, questionCount, questionStyle, projectId }).then(
      (r) => r.draft,
    ),
  validate: (questionnaire) =>
    post('/api/questionnaires/validate', questionnaire).then((r) => r.review),
  responses: (id) => get(`/api/questionnaires/${id}/responses`).then((r) => r.responses),
  submitResponse: (id, payload) => post(`/api/questionnaires/${id}/responses`, payload),
  shareInfo: (id) => get(`/api/questionnaires/${id}/share`).then((r) => r.share),
  createShare: (id, options) => post(`/api/questionnaires/${id}/share`, options).then((r) => r.share),
  revokeShare: (id) => del(`/api/questionnaires/${id}/share`),
  /** Turns collected responses into an analysable dataset. Returns the dataset detail. */
  toDataset: (id) => post(`/api/questionnaires/${id}/dataset`, {}).then((r) => r.dataset),
}

export const publicQuestionnairesApi = {
  get: (token) => get(`/api/public-questionnaires/${encodeURIComponent(token)}`),
  unlock: (token, password) =>
    post(`/api/public-questionnaires/${encodeURIComponent(token)}/access`, { password }),
  submit: (token, payload) =>
    post(`/api/public-questionnaires/${encodeURIComponent(token)}/responses`, payload),
}
