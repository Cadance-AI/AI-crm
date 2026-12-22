'use client'

import { useEffect, useRef, useState } from 'react'
import api from '@/lib/api'
import { getStripeInstance } from '@/lib/stripeJs'
import { getSquarePayments, tokenOrThrow } from '@/lib/squareJs'

/**
 * Manual card entry — for a card the customer reads out over the phone.
 *
 * Staff type it into the processor's own card field (an iframe served by Stripe or Square,
 * whichever the studio uses), so the card number never touches our page's code, our server
 * or our database. On "Save card" their script turns it into a token on the studio's account
 * and we send only that to the backend, which checks it with the bank and saves it to the
 * customer. `onSaved(card)` then receives it shaped like a saved-card entry, so the
 * form charges it through the existing saved-card path.
 */
export default function ManualCardEntry({ locationID, customerID, onSaved, onCancel }) {
  const mountRef = useRef(null)
  const cardRef = useRef(null)
  const tokenizeRef = useRef(null) // () => the card's token, or throws
  const [status, setStatus] = useState('loading') // loading | ready | saving | unavailable
  const [complete, setComplete] = useState(false)
  const [error, setError] = useState(null)
  const [processor, setProcessor] = useState('your card processor')

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)
    ;(async () => {
      const res = await api.get(`/api/payments/stripe/card-entry/config?locationID=${encodeURIComponent(locationID)}`)
      if (cancelled) return
      if (!res.success || !(res.data?.publishableKey || res.data?.applicationId)) {
        setStatus('unavailable')
        setError(res.error || 'Manual card entry is not available for this location.')
        return
      }
      try {
        if (res.data.provider === 'square') {
          const payments = await getSquarePayments(res.data)
          const card = await payments.card()
          if (cancelled || !mountRef.current) { card.destroy(); return }
          cardRef.current = card
          await card.attach(mountRef.current)
          if (cancelled) return
          tokenizeRef.current = async () =>
            tokenOrThrow(await card.tokenize({ intent: 'STORE', customerInitiated: false, sellerKeyedIn: true, billingContact: {} }))
          setProcessor('Square')
          // Square's form checks itself when it is submitted, so Save is available at once.
          setComplete(true)
          setStatus('ready')
          return
        }
        const stripe = await getStripeInstance(res.data.publishableKey, res.data.stripeAccountId)
        if (cancelled || !mountRef.current) return
        const card = stripe.elements().create('card', {
          // ZIP is kept: it is the one check (AVS) that still helps catch a mistyped or
          // stolen card when there is no chip and no 3D Secure.
          hidePostalCode: false,
          style: { base: { fontSize: '14px' } },
        })
        card.on('change', (e) => {
          setComplete(e.complete)
          setError(e.error ? e.error.message : null)
        })
        card.mount(mountRef.current)
        cardRef.current = card
        tokenizeRef.current = async () => {
          const { paymentMethod, error: stripeError } = await stripe.createPaymentMethod({ type: 'card', card })
          if (stripeError || !paymentMethod) throw new Error(stripeError?.message || 'Check the card details and try again.')
          return paymentMethod.id
        }
        setProcessor('Stripe')
        setStatus('ready')
      } catch (e) {
        if (!cancelled) {
          setStatus('unavailable')
          setError(e.message)
        }
      }
    })()
    return () => {
      cancelled = true
      cardRef.current?.destroy()
      cardRef.current = null
      tokenizeRef.current = null
    }
  }, [locationID])

  async function save() {
    if (!tokenizeRef.current || status === 'saving') return
    setStatus('saving')
    setError(null)
    let cardToken
    try {
      cardToken = await tokenizeRef.current()
    } catch (e) {
      setError(e.message)
      setStatus('ready')
      return
    }
    const res = await api.post(`/api/payments/stripe/customers/${encodeURIComponent(customerID)}/cards`, {
      locationID,
      paymentMethodId: cardToken,
    })
    if (!res.success || !res.data?.id) {
      setError(res.error || 'The card could not be saved.')
      setStatus('ready')
      return
    }
    cardRef.current?.clear?.()
    setStatus('ready')
    onSaved(res.data)
  }

  return (
    <div className="space-y-2 rounded-md border border-border bg-muted/30 p-2.5" data-testid="manual-card-entry">
      <p className="text-[11px] font-medium text-foreground">Enter card manually</p>
      <p className="text-[10.5px] text-muted-foreground">
        Type the card the customer reads out over the phone. It goes straight to {processor} and is
        saved to this customer, then charged below.
      </p>
      {status === 'unavailable' ? null : (
        <div
          ref={mountRef}
          className={processor === 'Square' ? undefined : 'rounded-md border border-border bg-background px-2.5 py-2'}
          aria-busy={status === 'loading'}
        />
      )}
      {status === 'loading' && <p className="text-[11px] text-muted-foreground">Loading secure card form…</p>}
      {error && (
        <p className="text-[11px] text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        {status !== 'unavailable' && (
          <button
            type="button"
            onClick={save}
            disabled={status !== 'ready' || !complete}
            className="h-7 rounded-md bg-[var(--studio-primary)] px-3 text-[11.5px] font-medium text-white disabled:opacity-50"
          >
            {status === 'saving' ? 'Saving card…' : 'Save card'}
          </button>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={status === 'saving'}
            className="h-7 rounded-md border border-border px-3 text-[11.5px] text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
