import { get, post, put, del } from './client'

export const referencesApi = {
  list: () => get('/api/references').then((r) => r.references),
  create: (reference) => post('/api/references', reference).then((r) => r.reference),
  update: (id, reference) => put(`/api/references/${id}`, reference).then((r) => r.reference),
  remove: (id) => del(`/api/references/${id}`),
}
