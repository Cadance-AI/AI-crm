'use client'

import { getApiBaseUrl } from './api'
import { clearOwnerSession, getOwnerToken } from './ownerAuth'

/**
 * API client for Cadance owner admin.
 * Uses a separate token from studio auth so a 401 here never logs out the CRM.
 */
async function ownerRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const token = getOwnerToken()
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const res = await fetch(url, {
    method,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const data = await res.json().catch(() => null)

  if (res.status === 401) {
    const current = getOwnerToken()
    // A request sent before this device received a fresh token must not end the new session.
    if (token && current && current !== token) {
      return { success: false, error: 'Your session was refreshed. Please try again.', status: 409 }
    }
    clearOwnerSession()
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/owner/login')) {
      window.location.href = '/owner/login?expired=1'
    }
    return { success: false, error: data?.message || 'Session expired', status: 401 }
  }

  if (res.ok && data?.success) {
    return { success: true, data: data.data, message: data.message, pagination: data.pagination }
  }

  if (res.ok) {
    return { success: true, data, message: data?.message }
  }

  return {
    success: false,
    error: data?.message || `Request failed (${res.status})`,
    errorData: data?.error || null,
    status: res.status,
  }
}

export const ownerApi = {
  get: (path) => ownerRequest(path, { method: 'GET' }),
  post: (path, body) => ownerRequest(path, { method: 'POST', body }),
  patch: (path, body) => ownerRequest(path, { method: 'PATCH', body }),
}
