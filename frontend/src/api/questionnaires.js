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
  responses: (id) => get(`/api/questionnaires/${id}/responses`).then((r) => r.responses),
  submitResponse: (id, answers) => post(`/api/questionnaires/${id}/responses`, { answers }),
  /** Turns collected responses into an analysable dataset. Returns the dataset detail. */
  toDataset: (id) => post(`/api/questionnaires/${id}/dataset`, {}).then((r) => r.dataset),
}
