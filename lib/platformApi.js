import { getApiBaseUrl } from './api'

const PLATFORM_SESSION_KEY = 'cadance_platform_session'

export function getPlatformSession() {
  if (typeof window === 'undefined') return null
  try {
    return JSON.parse(localStorage.getItem(PLATFORM_SESSION_KEY) || 'null')
  } catch {
    return null
  }
}

export function setPlatformSession(session) {
  localStorage.setItem(PLATFORM_SESSION_KEY, JSON.stringify(session))
}

export function clearPlatformSession() {
  localStorage.removeItem(PLATFORM_SESSION_KEY)
}

export function getPlatformUser() {
  return getPlatformSession()?.user || null
}

async function request(path, options = {}) {
  const session = getPlatformSession()
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }
  if (session?.token) headers.Authorization = `Bearer ${session.token}`

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      cache: 'no-store',
      ...options,
      headers,
    })
    const data = await response.json().catch(() => null)
    if (response.status === 401) {
      clearPlatformSession()
      if (typeof window !== 'undefined' && window.location.pathname !== '/platform/login') {
        window.location.href = '/platform/login'
      }
      return {
        success: false,
        error: data?.message || 'Platform sign-in is required.',
        requestId: data?.requestId || null,
        status: 401,
      }
    }
    if (response.ok && data?.success) {
      return { success: true, data: data.data, message: data.message }
    }
    return {
      success: false,
      error: data?.message || `Request failed with status ${response.status}`,
      requestId: data?.requestId || null,
      code: data?.code || null,
      status: response.status,
    }
  } catch (error) {
    return { success: false, error: error.message || 'Network error. Please try again.' }
  }
}

export function platformGet(path) {
  return request(path, { method: 'GET' })
}

export function platformPost(path, body) {
  return request(path, { method: 'POST', body: JSON.stringify(body || {}) })
}

export function platformPatch(path, body) {
  return request(path, { method: 'PATCH', body: JSON.stringify(body || {}) })
}

export async function platformLogin(email, password) {
  const result = await platformPost('/api/platform/login', { email, password })
  if (result.success) {
    setPlatformSession({ token: result.data.token, user: result.data.user })
  }
  return result
}
