import { get, post, put, patch, del } from './client'

export const dashboardApi = {
  get: () => get('/api/dashboard'),
}

export const projectsApi = {
  list: () => get('/api/projects').then((r) => r.projects),
  create: (project) => post('/api/projects', project).then((r) => r.project),
  update: (id, project) => put(`/api/projects/${id}`, project).then((r) => r.project),
  setProgress: (id, progress) => patch(`/api/projects/${id}`, { progress }).then((r) => r.project),
  remove: (id) => del(`/api/projects/${id}`),
}
