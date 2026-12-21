'use client'

import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { resolveLocationID } from '@/app/settings/payments/clover/useCloverConnection'
import { getStudioTimezone } from '@/lib/studioTimezone'
import ManualCardEntry from '@/components/payments/ManualCardEntry'

// The picker's "type a new card" entry. Never a card id, so it is never sent anywhere.
const ENTER_MANUALLY = '__manual__'

/**
 * Card picker shown when `method === "saved_card"`. Lists the cards this customer
 * saved by tapping on a Stripe reader; the parent reads the chosen one back out via
 * `onCardChange` and sends it as `cardToken` to POST /api/payment.
 *
 * A card gets here either by being used on the reader once, or by staff typing it in
 * while on the phone with the customer ("Enter card manually" → ManualCardEntry, which
 * saves it to the customer through Stripe). A manually entered card is picked as soon as
 * it is saved and is charged exactly like any other saved card.
 */
/**
 * "VISA •••• 4242 — exp 04/29 · saved 12 Sep". The saved date is what separates two
 * cards that would otherwise read identically, and tells staff which one the customer
 * used most recently.
 */
function describeCard(card) {
  const brand = card.brand ? card.brand.toUpperCase() : 'Card'
  const exp = `${String(card.expMonth).padStart(2, '0')}/${String(card.expYear).slice(-2)}`
  const base = `${brand} •••• ${card.last4} — exp ${exp}`
  if (!card.savedAt) return base
  const saved = new Date(card.savedAt)
  if (Number.isNaN(saved.getTime())) return base
  return `${base} · saved ${saved.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: getStudioTimezone() || undefined })}`
}

export default function SavedCardField({
  method,
  locationID,
  customerID,
  cardToken,
  onCardChange,
  className,
}) {
  const resolved = resolveLocationID(locationID)
  const [cards, setCards] = useState(null)
  const [enteringCard, setEnteringCard] = useState(false)

  useEffect(() => {
    setEnteringCard(false)
    if (method !== 'saved_card' || !resolved || !customerID) { setCards(null); return }
    let cancelled = false
    api
      .get(`/api/payments/stripe/customers/${encodeURIComponent(customerID)}/cards?locationID=${encodeURIComponent(resolved)}`)
      .then((res) => {
        if (!cancelled) setCards(res.success && Array.isArray(res.data) ? res.data : [])
      })
    return () => { cancelled = true }
  }, [method, resolved, customerID])

  // Nothing to choose from when exactly one card exists — pick it so staff cannot
  // submit a saved-card charge with no card attached.
  useEffect(() => {
    if (cards?.length === 1 && !cardToken) onCardChange(cards[0].id)
  }, [cards, cardToken, onCardChange])

  if (method !== 'saved_card') return null

  // A newly saved card goes to the top (Stripe lists newest first) and is selected, so the
  // form charges the card staff just typed rather than an older one.
  const handleSaved = (card) => {
    setCards((prev) => [card, ...(prev || []).filter((c) => c.id !== card.id)])
    onCardChange(card.id)
    setEnteringCard(false)
  }

  const note = className ?? 'text-[11px] text-muted-foreground'

  if (!resolved) return <p className={note}>No location on this customer — a saved-card charge needs one.</p>
  if (!customerID) return <p className={note}>Choose a customer first — a card is saved to a customer.</p>
  if (cards === null) return <p className={note}>Loading saved cards…</p>

  // No saved cards: the only way forward is typing one in, so show the form straight away.
  if (cards.length === 0) {
    return (
      <div className="space-y-1.5">
        <p className={note}>
          No saved cards for this customer yet. Enter the card they give you over the phone,
          or take one payment on a Stripe reader to save it.
        </p>
        <ManualCardEntry locationID={resolved} customerID={customerID} onSaved={handleSaved} />
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <select
        value={enteringCard ? ENTER_MANUALLY : cardToken || ''}
        onChange={(e) => {
          if (e.target.value === ENTER_MANUALLY) {
            setEnteringCard(true)
            // Nothing is selected while a new card is being typed, so the form cannot
            // quietly charge the previously picked card instead.
            onCardChange('')
          } else {
            setEnteringCard(false)
            onCardChange(e.target.value)
          }
        }}
        className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-[12px] outline-none focus:border-primary"
      >
        <option value="" disabled>Select saved card…</option>
        {cards.map((c) => (
          <option key={c.id} value={c.id}>
            {describeCard(c)}
          </option>
        ))}
        <option value={ENTER_MANUALLY}>+ Enter card manually (over the phone)</option>
      </select>
      {enteringCard && (
        <ManualCardEntry
          locationID={resolved}
          customerID={customerID}
          onSaved={handleSaved}
          onCancel={() => setEnteringCard(false)}
        />
      )}
    </div>
  )
}
