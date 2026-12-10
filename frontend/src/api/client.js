/** Error thrown for any failed API call. `message` is always safe to show to the user. */
export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Minimal fetch wrapper for the ResearchMate JSON API.
 * - Sends/receives JSON.
 * - Turns `{ "error": "..." }` bodies into ApiError messages.
 * - Explains when the backend is simply not running.
 */
export async function request(path, { method = 'GET', body, signal } = {}) {
  let response
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ApiError('Could not reach the ResearchMate server. Check that the backend is running.')
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    // Non-JSON responses fall through to the generic message below.
  }

  if (!response.ok) {
    throw new ApiError(data?.error ?? `Request failed (${response.status}).`, response.status)
  }
  return data
}

export const get = (path, options) => request(path, { ...options, method: 'GET' })
export const post = (path, body, options) => request(path, { ...options, method: 'POST', body })
export const put = (path, body, options) => request(path, { ...options, method: 'PUT', body })
export const patch = (path, body, options) => request(path, { ...options, method: 'PATCH', body })
export const del = (path, options) => request(path, { ...options, method: 'DELETE' })
