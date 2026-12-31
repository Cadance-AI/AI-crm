'use client'

import { useState } from 'react'
import { CreditCard } from 'lucide-react'
import api from '@/lib/api'
import { displayName, nameCaseClass } from '@/lib/displayName'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { formatMoney } from './billingData'
import { CardSkeleton } from './BillingSkeletons'

const BASE = '/api/organisation/cadance-payment-methods'
const primaryButton = 'h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60'
const outlineButton = 'h-9 rounded-full border border-[#cbd6e2] bg-white px-4 text-sm font-medium text-[#33475b] hover:bg-[#f5f8fa] disabled:opacity-60'

export function cardLabel(card) {
  if (!card) return ''
  const brand = card.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : 'Card'
  return `${brand} •••• ${card.last4}`
}

function expiry(card) {
  if (!card?.expMonth || !card?.expYear) return ''
  return `Expires ${String(card.expMonth).padStart(2, '0')}/${card.expYear}`
}

function shortDate(value) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

function dialogFor(action) {
  const { type, target } = action
  const name = target.name
  if (type === 'setup') {
    const replacing = Boolean(target.profile)
    return {
      title: replacing ? `Replace the card for ${name}?` : `Add a card for ${name}?`,
      description: 'Stripe opens next so you can enter the card. Cadance stores only the card brand and last four digits.',
      warnings: replacing
        ? ['Any failed automatic payments on this card will be retried with the new card.']
        : [`Automatic payments turn on for ${name}. New ${target.locationID ? 'Core and Kira' : 'Core, Kira, and SMS usage'} invoices will be charged to this card.`],
      confirmLabel: 'Continue to Stripe',
      busyLabel: 'Opening Stripe…',
    }
  }
  if (type === 'enable') {
    return {
      title: `Turn on automatic payments for ${name}?`,
      description: `New invoices will be charged to ${cardLabel(target.profile.card)}.`,
      warnings: ['Invoices issued before now stay unpaid until you pay them.'],
      confirmLabel: 'Turn on',
    }
  }
  if (type === 'disable') {
    return {
      title: `Turn off automatic payments for ${name}?`,
      description: 'New invoices will need to be paid manually. The card stays saved.',
      confirmLabel: 'Turn off',
    }
  }
  return {
    title: `Remove the card for ${name}?`,
    description: `${cardLabel(target.profile.card)} will no longer be charged.`,
    warnings: [target.fallback
      ? 'Future invoices for this studio will be charged to the organisation card.'
      : 'Future invoices will need to be paid manually.'],
    confirmLabel: 'Remove card',
    tone: 'destructive',
  }
}

function MethodRow({ target, detail, onAction }) {
  const { profile, eligible } = target
  return (
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className={`font-medium text-[#33475b] ${nameCaseClass(target.name)}`}>{target.name}</p>
        {profile ? (
          <p className="mt-0.5 text-sm text-[#33475b]">
            {cardLabel(profile.card)}
            {expiry(profile.card) ? <span className="text-[#516f90]"> · {expiry(profile.card)}</span> : null}
          </p>
        ) : null}
        <p className="mt-0.5 text-sm text-[#516f90]">{detail}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {profile ? (
          <>
            <button
              type="button"
              role="switch"
              aria-checked={profile.autopay}
              aria-label={`Automatic payments for ${target.name}`}
              disabled={!profile.autopay && !eligible}
              onClick={() => onAction({ type: profile.autopay ? 'disable' : 'enable', target })}
              className="inline-flex h-9 items-center gap-2 px-2 text-sm font-medium text-[#33475b] disabled:opacity-60"
            >
              <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${profile.autopay ? 'bg-primary' : 'bg-[#cbd6e2]'}`} aria-hidden>
                <span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${profile.autopay ? 'translate-x-4' : ''}`} />
              </span>
              Auto-pay {profile.autopay ? 'on' : 'off'}
            </button>
            {eligible ? (
              <button type="button" onClick={() => onAction({ type: 'setup', target })} className={outlineButton}>Replace card</button>
            ) : null}
            <button type="button" onClick={() => onAction({ type: 'remove', target })} className="h-9 px-2 text-sm font-medium text-red-700 hover:underline">
              Remove
            </button>
          </>
        ) : eligible ? (
          <button type="button" onClick={() => onAction({ type: 'setup', target })} className={primaryButton}>Add card</button>
        ) : null}
      </div>
    </li>
  )
}

function studioDetail(studio) {
  if (studio.profile) return studio.profile.autopay ? 'Paid automatically with this studio’s card' : 'Paid manually'
  if (!studio.eligible) return 'Needs an active subscription'
  return studio.paidBy === 'organisation' ? 'Paid automatically with the organisation card' : 'Paid manually'
}

export default function PaymentMethods({ state, onReload, onNavigate }) {
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (state.loading) return <CardSkeleton label="Loading payment methods" className="h-56" />
  if (state.error || !state.data) {
    return (
      <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error || 'Unable to load payment methods'}</p>
        <button type="button" onClick={onReload} className="mt-3 text-sm font-medium text-[#0091ae] hover:underline">Try again</button>
      </section>
    )
  }

  const data = state.data
  const organisationCovered = data.scope === 'location' ? data.organisation.covered : Boolean(data.organisation.profile?.autopay)
  const dialog = action ? dialogFor(action) : null

  async function run() {
    if (!action || busy) return
    setBusy(true)
    setError('')
    const locationID = action.target.locationID || undefined
    let res
    if (action.type === 'setup') res = await api.post(`${BASE}/setup`, { locationID })
    else if (action.type === 'remove') res = await api.delete(locationID ? `${BASE}?locationID=${encodeURIComponent(locationID)}` : BASE)
    else res = await api.patch(`${BASE}/autopay`, { locationID, enabled: action.type === 'enable' })
    if (res.success && res.data?.checkoutUrl) {
      window.location.assign(res.data.checkoutUrl)
      return
    }
    if (!res.success) setError(res.error || res.message || 'Could not update payment methods')
    await onReload()
    setBusy(false)
    setAction(null)
  }

  return (
    <div className="space-y-4">
      {data.failures?.length ? (
        <section className="rounded-lg border border-red-200 bg-red-50 p-5">
          <h2 className="text-base font-semibold text-red-900">Automatic payments that failed</h2>
          <ul className="mt-2 space-y-2 text-sm text-red-900">
            {data.failures.map((row) => (
              <li key={row.invoiceID}>
                <span className="font-medium">{row.invoiceNumber}</span>
                {row.locationName ? ` · ${displayName(row.locationName)}` : ''} · {formatMoney(row.amount, { cents: true })}. {row.message}{' '}
                {row.nextAttemptAt ? `Next try ${shortDate(row.nextAttemptAt)}.` : 'Pay it manually or add a new card.'}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => onNavigate?.('transactions')} className="mt-3 text-sm font-medium text-red-900 underline">
            View invoices
          </button>
        </section>
      ) : null}

      <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-[#516f90]" />
          <h2 className="text-lg font-semibold text-[#33475b]">Payment methods</h2>
        </div>
        <p className="mt-1 text-sm text-[#516f90]">
          Save a card to pay new {data.scope === 'location' ? 'Core and Kira' : 'Core, Kira, and SMS usage'} invoices automatically. Credit purchases are always paid at checkout.
          A failed payment is tried up to three times. Card payments run in the Stripe sandbox.
        </p>
        {error ? <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        {data.scope === 'organisation' ? (
          <ul className="mt-2 divide-y divide-[#eaf0f6] border-b border-[#eaf0f6]">
            <MethodRow
              target={{ name: 'Organisation', locationID: null, eligible: data.organisation.eligible, profile: data.organisation.profile }}
              detail={data.organisation.profile
                ? data.organisation.profile.autopay
                  ? 'Pays for every studio without its own card, and for SMS usage'
                  : 'Automatic payments are off'
                : data.organisation.eligible ? 'Add one card to pay for all studios' : 'Needs an active subscription'}
              onAction={setAction}
            />
          </ul>
        ) : null}

        {data.scope === 'organisation' && data.studios.length ? (
          <h3 className="mt-5 text-sm font-semibold text-[#33475b]">Studio cards</h3>
        ) : null}
        <ul className="divide-y divide-[#eaf0f6]">
          {data.studios.map((studio) => (
            <MethodRow
              key={studio.locationID}
              target={{ ...studio, fallback: organisationCovered }}
              detail={studioDetail(studio)}
              onAction={setAction}
            />
          ))}
        </ul>
        <p className="mt-3 text-xs leading-5 text-[#516f90]">
          Invoices issued before automatic payments were turned on stay manual. Family card charges stay on the student payment screens.
        </p>
      </section>

      <ConfirmDialog
        open={Boolean(action)}
        title={dialog?.title || ''}
        description={dialog?.description || ''}
        warnings={dialog?.warnings || []}
        confirmLabel={dialog?.confirmLabel}
        busyLabel={dialog?.busyLabel || 'Saving…'}
        tone={dialog?.tone}
        busy={busy}
        onConfirm={run}
        onCancel={() => { if (!busy) setAction(null) }}
      />
    </div>
  )
}
