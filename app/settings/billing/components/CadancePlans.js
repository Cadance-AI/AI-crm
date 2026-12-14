'use client'

import { useBilling } from '@/components/billing/BillingProvider'
import { priceLabel } from '@/lib/billing'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function CadancePlans() {
  const { entitlements, plans, loading, error } = useBilling()

  if (loading) {
    return (
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <LoadingSpinner />
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cadance plan</p>
        <h2 className="text-sm font-semibold text-foreground">What the studio pays Cadance</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Family payments are a different bill. These cards show the studio software plan. Card checkout stays off until prices are approved.
        </p>
      </div>
      {error ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {error.message}
          {error.requestId ? <span className="ml-2 text-xs">Request {error.requestId}</span> : null}
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        {(plans || []).map((plan) => {
          const current = entitlements?.planCode === plan.code
          return (
            <div
              key={plan.code}
              className={`rounded-xl border bg-background p-3 ${current ? 'border-[var(--studio-primary)]' : 'border-border'}`}
            >
              <p className="text-sm font-semibold text-foreground">{plan.name}</p>
              <p className="mt-1 text-lg font-semibold text-[var(--studio-primary)]">
                {priceLabel(plan)}
                {plan.pricesApproved ? <span className="text-xs font-normal text-muted-foreground"> / month</span> : null}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {plan.seats} seats • {plan.locations} location{plan.locations === 1 ? '' : 's'}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{plan.summary}</p>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {(plan.adds || []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              {current ? (
                <p className="mt-3 text-xs font-semibold text-[var(--studio-primary)]">Your plan</p>
              ) : (
                <button
                  type="button"
                  disabled
                  className="mt-3 inline-flex h-8 items-center rounded-full border border-border px-3 text-xs text-muted-foreground"
                >
                  Contact Cadance to change plan
                </button>
              )}
            </div>
          )
        })}
      </div>
      {entitlements?.usage ? (
        <div className="mt-3 space-y-1 text-xs text-muted-foreground">
          <p>
            Replies used this period: {entitlements.usage.aiRepliesUsed || 0}
            {entitlements.limits?.repliesPerMonth ? ` of ${entitlements.limits.repliesPerMonth}` : ''}
            {entitlements.trialActive ? ` • Trial replies ${entitlements.trialRepliesUsed || 0} of ${entitlements.trialReplyCap || 300}` : ''}
          </p>
          <p>
            Phone minutes used this period: {entitlements.usage.aiMinutesUsed || 0}
            {entitlements.limits?.minutesPerMonth ? ` of ${entitlements.limits.minutesPerMonth}` : ''}
          </p>
          <p>
            Seats used: {entitlements.seatsUsed ?? '—'}
            {entitlements.limits?.seats != null ? ` of ${entitlements.limits.seats}` : ''}
            {' • '}
            Active locations: {entitlements.locationsUsed ?? '—'}
            {entitlements.limits?.locations != null ? ` of ${entitlements.limits.locations}` : ''}
          </p>
          {entitlements.warning === 'eighty' ? (
            <p>Usage is at 80 percent of the included amount. AI stays on.</p>
          ) : null}
          {entitlements.warning === 'hundred' || entitlements.warning === 'overage' ? (
            <p>Included usage is used up. AI stays on, and the extra usage is recorded.</p>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
