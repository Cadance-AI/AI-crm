'use client'

import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import api from '@/lib/api'
import { displayName } from '@/lib/displayName'
import { cn, formatCurrency } from '@/lib/utils'
import { trialDaysLeft, trialErrorCode, trialErrorMessage } from '@/lib/trial'
import { TrialNotice } from './TrialFeedback'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import FirstStudioForm from './FirstStudioForm'

function features(plan) {
  return [
    'Full Cadance CRM for leads, customers and calendar',
    `${Number(plan.smsPerStudio || 0).toLocaleString()} SMS per studio each month`,
    `${Number(plan.callMinutesPerStudio || 0).toLocaleString()} call minutes per studio each month`,
    ...(plan.kira ? ['Kira AI texting and AI calling on your studio number'] : []),
  ]
}

export default function PlanPicker({ status, onRefresh, onUpgraded }) {
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState('')

  // Coming back from Stripe with the browser's back button can restore this page mid-redirect.
  useEffect(() => {
    const reset = (event) => {
      if (!event.persisted) return
      setBusy(false)
      setPending(null)
    }
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  if (!status.canUpgrade) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
        Ask your organisation&apos;s super admin to choose a Cadance plan.
      </div>
    )
  }

  if (!status.studios?.length) {
    if (!status.firstStudio) {
      return <TrialNotice title="No active studio">This account has no studio that can be billed. Please contact the Cadance team.</TrialNotice>
    }
    return <FirstStudioForm initial={status.firstStudio} onCreated={async (name) => { setAdded(name); await onRefresh() }} />
  }

  async function confirm() {
    if (busy || !pending) return
    setBusy(true)
    setError('')
    setAdded('')
    const res = await api.post('/api/trial/upgrade', { plan: pending.plan })
    if (res.success && res.data?.checkoutUrl) {
      window.location.assign(res.data.checkoutUrl)
      return
    }
    setBusy(false)
    setPending(null)
    if (res.success && res.data?.upgraded) return onUpgraded(res.data)
    setError(res.success ? 'Checkout could not be opened. Please try again.' : trialErrorMessage(res, 'We could not open checkout. You were not charged. Please try again.'))
    if (['NOT_ON_TRIAL', 'STUDIO_REQUIRED'].includes(trialErrorCode(res)) || res.data?.refunded) onRefresh()
  }

  const days = trialDaysLeft(status.trialEndsAt)
  const studioLabel = `${status.studios.length} ${status.studios.length === 1 ? 'studio' : 'studios'}`

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <p className="text-center text-sm text-muted-foreground">
        Pricing for {studioLabel}: <span>{status.studios.map(displayName).join(', ')}</span>
      </p>
      {added ? <TrialNotice tone="success" title="Studio added" onDismiss={() => setAdded('')}>{added} is set up. Now choose a plan.</TrialNotice> : null}
      {!status.checkoutAvailable ? (
        <TrialNotice title="Online checkout is unavailable">Please contact the Cadance team to choose a plan.</TrialNotice>
      ) : null}
      {error ? <TrialNotice tone="error" title="Upgrade could not start" onDismiss={() => setError('')}>{error}</TrialNotice> : null}
      <div className="grid gap-4 md:grid-cols-2">
        {(status.plans || []).map((plan) => (
          <section
            key={plan.plan}
            aria-label={plan.name}
            className={cn('flex flex-col rounded-2xl border bg-card p-6', plan.kira ? 'border-primary shadow-md' : 'border-border')}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-foreground">{plan.name}</h2>
              {plan.kira ? <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">With AI</span> : null}
            </div>
            <p className="mt-3 text-3xl font-bold text-foreground">
              {formatCurrency(plan.total)}
              <span className="ml-1 text-sm font-normal text-muted-foreground">/ month</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {status.studios.length > 1 ? `${formatCurrency(plan.perStudio)} per studio` : 'Billed monthly'}
              {plan.listTotal > plan.total ? <> · <s>{formatCurrency(plan.listTotal)}</s></> : null}
            </p>
            <ul className="mt-5 flex-1 space-y-2.5">
              {features(plan).map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <Button
              className="mt-6 w-full"
              variant={plan.kira ? 'default' : 'outline'}
              disabled={!status.checkoutAvailable || busy}
              onClick={() => setPending(plan)}
            >
              Choose {plan.name}
            </Button>
          </section>
        ))}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        You keep this account and all of your data. Your card will be saved to pay future monthly invoices automatically.
      </p>
      <ConfirmDialog
        open={Boolean(pending)}
        title={pending ? `Start ${pending.name}?` : ''}
        description={pending
          ? `You will pay ${formatCurrency(pending.total)} now for ${studioLabel}. The plan starts as soon as payment succeeds and renews monthly on the card you use.`
          : ''}
        warnings={!status.expired && days > 0 ? [`This ends your free trial now, with ${days} ${days === 1 ? 'day' : 'days'} remaining.`] : []}
        confirmLabel="Continue to payment"
        busyLabel="Opening checkout…"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </div>
  )
}
