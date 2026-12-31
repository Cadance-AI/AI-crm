'use client'

import { useEffect, useSyncExternalStore } from 'react'
import api from '@/lib/api'
import { getCurrentUserId } from '@/lib/auth'
import { TRIAL_LOCKED_EVENT, isTrialLocked, trialErrorMessage } from '@/lib/trial'

const FRESH_MS = 30_000
const TICK_MS = 30_000
const RETRY_MS = 15_000
const ENDS_KEY = 'cadance_trial_ends'
const INITIAL = { status: null, loaded: false, error: '', now: 0 }

let state = INITIAL
let fetchedAt = 0
let session = null
let inFlight = null
let timer = null
let endTimer = null
const listeners = new Set()

const currentKey = () => {
  const id = getCurrentUserId()
  return id ? String(id) : null
}

function notify() {
  listeners.forEach((listener) => listener())
}

function publish(patch) {
  state = { ...state, ...patch, now: Date.now() }
  notify()
}

function rememberEnd(userID, status) {
  try {
    if (status?.trial && status.trialEndsAt) localStorage.setItem(ENDS_KEY, JSON.stringify({ userID, endsAt: status.trialEndsAt }))
    else localStorage.removeItem(ENDS_KEY)
  } catch {}
}

/** True when this user's trial was known to be over, so the app waits for the server before painting. */
function knownOver(key) {
  if (!key) return false
  try {
    const saved = JSON.parse(localStorage.getItem(ENDS_KEY) || 'null')
    return Boolean(saved && saved.userID === key && new Date(saved.endsAt).getTime() <= Date.now())
  } catch {
    return false
  }
}

function scheduleEnd(status) {
  clearTimeout(endTimer)
  endTimer = null
  if (!status?.trial || status.expired || !status.trialEndsAt) return
  const wait = new Date(status.trialEndsAt).getTime() - Date.now() + 500
  if (wait > 0 && wait < 24 * 60 * 60 * 1000) endTimer = setTimeout(() => refreshTrial({ force: true }), wait)
}

/** Reloads the trial status. `force` always starts a new request so it sees the latest change. */
export function refreshTrial({ force = false } = {}) {
  const key = currentKey()
  if (key !== session) {
    session = key
    fetchedAt = 0
    inFlight = null
    if (state !== INITIAL) {
      state = INITIAL
      notify()
    }
  }
  if (!key) return Promise.resolve(null)
  if (!force && inFlight) return inFlight
  if (!force && state.loaded && Date.now() - fetchedAt < (state.error ? RETRY_MS : FRESH_MS)) return Promise.resolve(state.status)

  const request = Promise.resolve(api.get('/api/trial/status')).then((res) => {
    if (inFlight !== request) return inFlight ? inFlight : null
    inFlight = null
    fetchedAt = Date.now()
    if (res?.success) {
      const status = res.data || { trial: false }
      rememberEnd(key, status)
      scheduleEnd(status)
      publish({ status, loaded: true, error: '' })
    } else {
      // Keep what we knew. A failed check must never lock or unlock anyone.
      publish({ loaded: true, error: trialErrorMessage(res, 'We could not load your trial details. Please try again.') })
    }
    return state.status
  })
  inFlight = request
  return request
}

function onLocked() {
  if (state.status?.trial && !state.status.expired) {
    publish({ status: { ...state.status, expired: true, daysRemaining: 0 } })
  } else if (!state.status?.trial && !inFlight) {
    refreshTrial({ force: true })
  }
}

function onFocus() {
  if (state.status?.trial || state.error) refreshTrial()
}

function tick() {
  if (state.error && !inFlight) refreshTrial()
  const status = state.status
  if (!status?.trial) return
  publish({})
  const due = status.expired || (status.trialEndsAt && new Date(status.trialEndsAt).getTime() <= Date.now())
  if (due && !inFlight) refreshTrial({ force: true })
}

function subscribe(listener) {
  listeners.add(listener)
  if (listeners.size === 1) {
    window.addEventListener(TRIAL_LOCKED_EVENT, onLocked)
    window.addEventListener('focus', onFocus)
    timer = setInterval(tick, TICK_MS)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.removeEventListener(TRIAL_LOCKED_EVENT, onLocked)
      window.removeEventListener('focus', onFocus)
      clearInterval(timer)
      timer = null
    }
  }
}

const forceRefresh = () => refreshTrial({ force: true })

export function useTrial(enabled = true) {
  const current = useSyncExternalStore(subscribe, () => state, () => INITIAL)
  const key = typeof window !== 'undefined' ? currentKey() : null
  const snapshot = typeof window !== 'undefined' && session !== key ? INITIAL : current

  useEffect(() => {
    if (enabled) refreshTrial()
  }, [enabled])

  const status = enabled ? snapshot.status : null
  const loaded = Boolean(enabled && snapshot.loaded)
  return {
    status,
    // Without a usable user id there is nothing to wait for.
    loaded: loaded || Boolean(enabled && typeof window !== 'undefined' && !key),
    checking: Boolean(enabled && !loaded && knownOver(key)),
    error: snapshot.error,
    onTrial: Boolean(status?.trial),
    locked: isTrialLocked(status),
    now: snapshot.now,
    refresh: forceRefresh,
  }
}
