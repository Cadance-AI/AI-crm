'use client'

import { useEffect, useState } from 'react'

const API = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

export default function PaymentCompletePage() {
  const [state, setState] = useState('checking') // checking | done | pending

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)

    // Square: the payment link sends the buyer here once the card is approved. Ask the
    // backend to confirm with Square (the webhook may land a moment later) and retry a
    // few times, since Square can take a few seconds to attach the payment to the order.
    if (params.get('provider') === 'square') {
      const ref = params.get('ref')
      if (!ref) { setState('done'); return }
      let cancelled = false
      const check = async (attempt) => {
        try {
          const r = await fetch(`${API}/api/payments/square/verify?ref=${encodeURIComponent(ref)}`)
          const data = await r.json()
          if (cancelled) return
          if (data?.data?.status === 'pending' && attempt < 4) { setTimeout(() => check(attempt + 1), 2000); return }
          setState(data?.data?.status === 'pending' ? 'confirming' : 'done')
        } catch {
          if (!cancelled) setState('done')
        }
      }
      check(0)
      return () => { cancelled = true }
    }

    const sessionId = params.get('session_id')
    if (!sessionId || params.get('provider') !== 'stripe') { setState('done'); return }
    // Backstop in case the webhook was missed — settles the payment server-side.
    // An ACH debit can stay "pending" for several business days after this page
    // loads, so a still-pending result must not claim the payment is in hand.
    fetch(`${API}/api/payments/stripe/verify?session_id=${encodeURIComponent(sessionId)}`)
      .then((r) => r.json())
      .then((data) => setState(data?.data?.status === 'pending' ? 'pending' : 'done'))
      .catch(() => setState('done'))
  }, [])

  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 text-2xl">
          ✓
        </div>
        <h1 className="text-lg font-semibold text-foreground">
          {state === 'pending' ? 'Payment submitted' : 'Payment received'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {state === 'checking'
            ? 'Confirming your payment…'
            : state === 'confirming'
              ? "Thanks — your payment went through and the studio's records will update in a minute or two. You can close this window."
              : state === 'pending'
              ? "Thanks — your bank payment is processing and can take a few business days to clear. You'll be notified once it's confirmed. You can close this window."
              : 'Thank you. Your payment has been recorded. You can close this window.'}
        </p>
      </div>
    </main>
  )
}
