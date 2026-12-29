'use client'

import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { getCurrentUserId, getEffectiveBranch } from '@/lib/auth'

const EMPTY = []

// One fetch shared by every filter row, keyed by user and studio.
let cache = { key: null, value: null, inflight: null }

const cacheKey = () => `${getCurrentUserId()}|${getEffectiveBranch() || ''}`

function load() {
  const key = cacheKey()
  if (cache.key !== key) cache = { key, value: null, inflight: null }
  if (cache.value) return Promise.resolve(cache.value)
  if (!cache.inflight) {
    const mine = cache
    mine.inflight = api
      .get('/api/customer/session-services')
      .then((res) => {
        if (!res?.success || !Array.isArray(res.data)) {
          mine.inflight = null
          return EMPTY
        }
        mine.value = res.data
        return mine.value
      })
      .catch(() => {
        mine.inflight = null
        return EMPTY
      })
  }
  return cache.inflight
}

/** Calendar services at the active studio for the Sessions / Bookings service filter. */
export function useSessionServiceOptions(enabled = true) {
  const [services, setServices] = useState(() => (cache.key === cacheKey() && cache.value) || EMPTY)

  useEffect(() => {
    if (!enabled) return undefined
    let live = true
    load().then((value) => {
      if (live) setServices(value)
    })
    return () => {
      live = false
    }
  }, [enabled])

  return services
}
