'use client'

import { useCallback, useEffect, useState } from 'react'
import api from '@/lib/api'
import { resolveLocationID } from '@/app/settings/payments/clover/useCloverConnection'

export const DEFAULT_PAYMENT_METHOD = 'terminal'
export const FALLBACK_PAYMENT_METHOD = 'cash'

// Matches TerminalDeviceField: a list that cannot be loaded offers no reader.
async function countDevices(url) {
  try {
    const res = await api.get(url)
    return res?.success && Array.isArray(res.data) ? res.data.length : 0
  } catch {
    return 0
  }
}

async function hasTerminal(locationID, stripeOnly) {
  const query = `locationID=${encodeURIComponent(locationID)}`
  if (!stripeOnly && (await countDevices(`/api/payments/clover/devices?${query}`)) > 0) return true
  return (await countDevices(`/api/payments/stripe/readers?${query}`)) > 0
}

/**
 * Whether this location has a paired card reader: true, false, or null while unknown.
 * A missing location counts as no reader, since a terminal payment needs one.
 */
export function useHasTerminal(locationID, { enabled = true, stripeOnly = false } = {}) {
  const resolved = resolveLocationID(locationID)
  const key = `${resolved || ''}:${stripeOnly ? 's' : 'a'}`
  const [result, setResult] = useState({ key: '', value: null })

  useEffect(() => {
    if (!enabled || !resolved) return undefined
    let stale = false
    hasTerminal(resolved, stripeOnly).then((value) => {
      if (!stale) setResult({ key, value })
    })
    return () => { stale = true }
  }, [enabled, resolved, stripeOnly, key])

  if (!resolved) return false
  return result.key === key ? result.value : null
}

/**
 * A payment method that starts on Terminal where the studio has a reader and on Cash
 * where it has none. Staff's own pick always wins, unless that method is not offered
 * by `methods`. Returns [method, pick, reset].
 */
export function useDefaultPaymentMethod(terminalAvailable, methods) {
  const [picked, setPicked] = useState(null)
  const method = resolvePaymentMethod(picked, terminalAvailable, methods)
  const reset = useCallback(() => setPicked(null), [])
  return [method, setPicked, reset]
}

/** The same rule for forms that keep the picked method in their own state. */
export function resolvePaymentMethod(picked, terminalAvailable, methods) {
  const offered = (value) => !methods || methods.some((m) => m.value === value && !m.disabled)
  if (picked && offered(picked)) return picked
  return terminalAvailable !== false && offered(DEFAULT_PAYMENT_METHOD)
    ? DEFAULT_PAYMENT_METHOD
    : FALLBACK_PAYMENT_METHOD
}

/**
 * The method to record when no money moves now. Terminal and saved card need a reader
 * or card, which is only attached to a real charge.
 */
export function methodWithoutCharge(method) {
  return method === 'terminal' || method === 'saved_card' ? FALLBACK_PAYMENT_METHOD : method
}
