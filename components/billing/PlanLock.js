'use client'

import Link from 'next/link'
import { useBilling } from './BillingProvider'
import { capabilityLocked } from '@/lib/billing'

export default function PlanLock({
  capability,
  title,
  requiredPlan,
  keepVisible = false,
  note = null,
  children,
}) {
  const { entitlements, loading } = useBilling()
  const locked = capabilityLocked(entitlements, capability)

  if (loading || !locked) return children

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {requiredPlan} includes this. Your CRM, inbox, and payments are still fully on.
        </p>
        {note ? <p className="mt-2 text-sm text-muted-foreground">{note}</p> : null}
        <Link
          href="/settings/billing"
          className="mt-4 inline-flex h-9 items-center rounded-full bg-[var(--studio-primary)] px-4 text-sm font-semibold text-white"
        >
          See {requiredPlan} plan
        </Link>
      </section>
      {keepVisible ? children : null}
    </div>
  )
}
