'use client'

import { useCloverConnection } from '@/app/settings/payments/clover/useCloverConnection'
import { useStripeConnection } from '@/app/settings/payments/stripe/useStripeConnection'
import { useSquareConnection } from '@/app/settings/payments/square/useSquareConnection'

export const PROCESSOR_LABELS = { clover: 'Clover', stripe: 'Stripe', square: 'Square' }

/**
 * Pure version of the backend's getLocationProvider precedence, so the UI always names
 * the processor the backend will actually route to:
 *   1. the location's explicit choice, if that processor is ready
 *   2. the only ready processor
 *   3. several ready, none chosen: Clover, then Stripe (Square only when chosen or alone)
 */
export function pickProvider({ chosen, cloverReady, stripeReady, squareReady }) {
  const ready = { clover: cloverReady, stripe: stripeReady, square: squareReady }
  if (chosen && ready[chosen]) return chosen
  const connected = Object.keys(ready).filter((p) => ready[p])
  if (connected.length === 1) return connected[0]
  if (cloverReady) return 'clover'
  if (stripeReady) return 'stripe'
  return null
}

/**
 * Whether this location can take a card payment through any processor, and which one
 * the backend will route to. Payment forms should gate the "card" option on `ready`.
 *
 * Square takes card payments by payment link only (no readers, saved cards or ACH yet),
 * so forms that gate those on `provider === 'stripe'` already exclude it.
 */
export function useCardProcessor(locationID) {
  const clover = useCloverConnection(locationID)
  const stripe = useStripeConnection(locationID)
  const square = useSquareConnection(locationID)

  const cloverReady = clover.cloverReady
  const stripeReady = stripe.status === 'connected' && stripe.chargesEnabled
  const squareReady = square.status === 'connected' && Boolean(square.squareLocationId)

  // Every status endpoint reports the same Location.paymentProvider.
  const chosen = square.paymentProvider ?? stripe.paymentProvider ?? null
  const provider = pickProvider({ chosen, cloverReady, stripeReady, squareReady })

  const loading = clover.status === 'loading' || stripe.status === 'loading' || square.status === 'loading'

  const refresh = () => Promise.all([clover.refresh?.(), stripe.refresh?.(), square.refresh?.()])

  return {
    refresh,
    ready: cloverReady || stripeReady || squareReady,
    provider,
    cloverReady,
    stripeReady,
    squareReady,
    chosen,
    loading,
  }
}
