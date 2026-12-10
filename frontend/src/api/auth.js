import { get, post } from './client'

export const authApi = {
  me: () => get('/api/auth/me'),
  register: (credentials) => post('/api/auth/register', credentials),
  login: (credentials) => post('/api/auth/login', credentials),
  logout: () => post('/api/auth/logout', {}),
}
