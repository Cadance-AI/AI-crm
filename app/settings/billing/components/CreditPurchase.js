'use client'

import { useEffect, useMemo, useState } from 'react'
import api from '@/lib/api'
import { displayName } from '@/lib/displayName'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CREDIT_PURCHASE_MAX, CREDIT_PURCHASE_MIN, creditQuote, formatMoney } from './billingData'

export default function CreditPurchase({ kind, account, locationID, locations = [], onLocationChange, onPurchased }) {
  const meter = kind === 'minutes' ? 'calls' : 'sms'
  const bucket = account?.[meter]
  const allStudios = account?.locations || locations
  const choices = allStudios.filter((row) => row.subscribed !== false && row[meter]?.canBuy !== false)
  const viewed = allStudios.find((row) => String(row.locationID) === String(locationID || ''))
  const studio = choices.find((row) => String(row.locationID) === String(locationID || '')) ||
    (!locationID && choices.length === 1 ? choices[0] : null)
  const targetID = studio ? String(studio.locationID) : ''
  const [typedAmount, setAmount] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const minimum = Number(account?.prices?.minimum ?? CREDIT_PURCHASE_MIN)
  const maximum = Number(account?.prices?.maximum ?? CREDIT_PURCHASE_MAX)
  const amount = typedAmount ?? String(minimum)
  const quote = useMemo(() => creditQuote(kind, amount, account?.prices || {}), [kind, amount, account?.prices])
  const label = kind === 'minutes' ? 'call minutes' : 'SMS segments'
  const cardCheckout = Boolean(account?.payment?.cardCheckout)

  useEffect(() => {
    setError('')
    setDone('')
  }, [locationID])

  const unsubscribed = viewed?.subscribed === false && account?.private
  if (!bucket?.canBuy || !choices.length) {
    if (!unsubscribed) return null
    return (
      <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#33475b]">Buy more {label}</h2>
        <p className="mt-1 text-sm text-[#516f90]">
          {displayName(viewed.name) || 'This studio'} has no active subscription. Credits can be bought only for a studio with an active subscription.
        </p>
      </section>
    )
  }

  const requestPurchase = () => {
    setError('')
    setDone('')
    if (!targetID) {
      setError('Choose the studio these credits belong to.')
      return
    }
    const value = Number(amount)
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      setError(`Enter an amount from $${minimum} to $${maximum.toLocaleString()}.`)
      return
    }
    if (!quote || quote.quantity < 1) {
      setError('That amount does not buy any credits.')
      return
    }
    if (quote.charge < minimum) {
      setError('No whole number of credits fits between the minimum and maximum purchase. Please contact the Cadance team.')
      return
    }
    setConfirm(true)
  }

  return (
    <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-[#33475b]">Buy more {label}</h2>
      <p className="mt-1 text-sm text-[#516f90]">
        Add {label} for one studio before or after its limit is reached. These credits stay with that studio and expire when the cycle ends.
      </p>
      {unsubscribed ? (
        <p className="mt-3 rounded-md bg-[#f5f8fa] px-3 py-2 text-sm text-[#33475b]">
          {displayName(viewed.name) || 'This studio'} has no active subscription, so credits cannot be bought for it. Choose a subscribed studio instead.
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-end gap-3">
        {choices.length > 1 || (!studio && onLocationChange) ? (
          <label className="text-sm text-[#33475b]">
            Studio
            <select
              aria-label="Buy credits for studio"
              value={targetID}
              onChange={(event) => onLocationChange?.(event.target.value)}
              className="mt-1 block rounded-md border border-[#cbd6e2] bg-white px-3 py-2 text-sm"
            >
              <option value="">Choose a studio</option>
              {choices.map((location) => (
                <option key={String(location.locationID)} value={String(location.locationID)}>{displayName(location.name)}</option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm text-[#33475b]">{displayName(studio?.name) || 'This studio'}</p>
        )}
        <label className="text-sm text-[#33475b]">
          Amount
          <input
            type="number"
            min={minimum}
            max={maximum}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="mt-1 block w-36 rounded-md border border-[#cbd6e2] px-3 py-2 text-sm"
          />
        </label>
        <p className="pb-2 text-sm text-[#516f90]">
          {quote
            ? `${quote.quantity.toLocaleString()} ${quote.unit} for ${formatMoney(quote.charge, { cents: true })} at ${formatMoney(quote.rate, { cents: true })} each`
            : 'Enter an amount'}
        </p>
        <button
          type="button"
          onClick={requestPurchase}
          className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          Buy credits
        </button>
      </div>
      {quote && quote.charge > Number(amount) ? (
        <p className="mt-2 text-xs leading-5 text-[#516f90]">
          Rounded up to the next whole credit so the charge meets the ${minimum} minimum.
        </p>
      ) : null}
      <p className="mt-3 text-xs leading-5 text-[#516f90]">
        {cardCheckout
          ? `Minimum $${minimum}. Card checkout opens next. Credits are added to this studio only after the Cadance invoice is paid.`
          : `Minimum $${minimum}. Card checkout is off, so this adds an unpaid Cadance invoice. Other studios cannot use these credits.`}
      </p>
      {studio ? (
        <p className="mt-2 text-sm text-[#516f90]">
          {displayName(studio.name)}: {kind === 'minutes'
            ? `${Number(studio.calls?.used || 0).toLocaleString()} of ${Number(studio.calls?.limit || 0).toLocaleString()} minutes used`
            : `${Number(studio.sms?.used || 0).toLocaleString()} of ${Number(studio.sms?.limit || 0).toLocaleString()} segments used`}
        </p>
      ) : null}
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
      {done ? <p className="mt-2 text-sm text-emerald-700">{done}</p> : null}

      <ConfirmDialog
        open={confirm}
        title={`Buy ${label}?`}
        description={
          quote
            ? `Add ${quote.quantity.toLocaleString()} ${quote.unit} to ${displayName(studio?.name) || 'this studio'} for ${formatMoney(quote.charge, { cents: true })}. They expire at the end of this usage cycle.`
            : ''
        }
        warnings={cardCheckout
          ? ['An unpaid Cadance invoice will be issued, then sandbox card checkout will open. Credits are added only after payment succeeds.']
          : ['An unpaid Cadance invoice will be issued. Card checkout is not on yet.']}
        confirmLabel={cardCheckout ? 'Continue to payment' : 'Buy credits'}
        busyLabel={cardCheckout ? 'Opening checkout…' : 'Adding credits…'}
        busy={busy}
        onConfirm={async () => {
          if (busy) return
          setBusy(true)
          setError('')
          const res = await api.post('/api/organisation/cadance-credits/purchase', {
            kind,
            amount: Number(amount),
            requestID: crypto.randomUUID(),
            locationID: targetID,
          })
          if (!res.success) {
            setBusy(false)
            setConfirm(false)
            setError(res.error || res.message || 'Could not buy credits')
            return
          }
          if (res.data?.checkoutUrl) {
            window.location.assign(res.data.checkoutUrl)
            return
          }
          setBusy(false)
          setConfirm(false)
          setDone(`${quote.quantity.toLocaleString()} ${quote.unit} were added to ${displayName(studio?.name) || 'this studio'} for this cycle.`)
          onPurchased?.()
        }}
        onCancel={() => {
          if (!busy) setConfirm(false)
        }}
      />
    </section>
  )
}
