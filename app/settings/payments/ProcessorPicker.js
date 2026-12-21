'use client'

import { useState } from 'react'
import api from '@/lib/api'
import { useToast } from '@/components/ui/toast'
import { hasPermission } from '@/lib/permissions'
import { useCardProcessor, PROCESSOR_LABELS } from './useCardProcessor'

const ORDER = ['clover', 'stripe', 'square']

/**
 * Which processor takes this location's card payments, shown only when more than one is
 * ready. One control for all three, so the choice is never split across provider cards.
 */
export default function ProcessorPicker({ locationID, onChanged }) {
  const { provider, cloverReady, stripeReady, squareReady, refresh } = useCardProcessor(locationID)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const canWrite = hasPermission('settings', 'payments', 'write')

  const readyMap = { clover: cloverReady, stripe: stripeReady, square: squareReady }
  const options = ORDER.filter((p) => readyMap[p])
  if (options.length < 2) return null

  async function choose(p) {
    if (p === provider) return
    setBusy(true)
    // The endpoint lives under /stripe for history; it sets Location.paymentProvider for any processor.
    const res = await api.post('/api/payments/stripe/provider', { provider: p, locationID })
    setBusy(false)
    if (res.success) {
      await refresh()
      onChanged?.()
      toast.success({ title: 'Payment processor updated', message: `New card payments will use ${PROCESSOR_LABELS[p]}.` })
    } else {
      toast.error({ title: 'Update failed', message: res.error })
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="text-sm font-medium text-foreground">Active card processor</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        More than one processor is connected for this location. New card payments and payment links use:
      </p>
      <div className="mt-3 inline-flex rounded-lg border border-border bg-background p-0.5">
        {options.map((p) => (
          <button
            key={p}
            type="button"
            disabled={!canWrite || busy}
            onClick={() => choose(p)}
            className={[
              'h-8 px-4 rounded-md text-[13px] font-medium transition-colors',
              provider === p ? 'bg-brand text-brand-foreground' : 'text-muted-foreground hover:text-foreground',
            ].join(' ')}
          >
            {PROCESSOR_LABELS[p]}
          </button>
        ))}
      </div>
      {provider === 'square' && (
        <p className="mt-3 text-xs text-muted-foreground">
          Square takes card payments by payment link. Card readers, saved cards and ACH stay on Stripe or Clover for now.
        </p>
      )}
    </div>
  )
}
