'use client'

const TOKEN_KEY = 'cadance_owner_token'
const OWNER_KEY = 'cadance_owner_user'

export function getOwnerToken() {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(TOKEN_KEY)
}

export function getOwnerUser() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(OWNER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function setOwnerSession({ token, owner }) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(OWNER_KEY, JSON.stringify(owner))
}

export function clearOwnerSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(OWNER_KEY)
}

export function isOwnerSignedIn() {
  return Boolean(getOwnerToken())
}
