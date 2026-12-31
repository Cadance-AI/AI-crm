'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Clock, Loader2, Lock } from 'lucide-react'
import api from '@/lib/api'
import { useTrial } from '@/lib/hooks/useTrial'
import { canAccessRoute, getDefaultRedirect } from '@/lib/permissions'
import { trialCountdownText, trialDaysLeft, trialErrorMessage } from '@/lib/trial'
import { Button } from '@/components/ui/button'
import PlanPicker from './PlanPicker'
import { PlanSkeleton, TrialErrorState, TrialNotice } from './TrialFeedback'

const PLAN_NAMES = { core: 'Core', core_kira: 'Core + Kira' }
const IDLE = { phase: 'idle' }
const AUTO_CHECKS = 4
const RETRYABLE = new Set([409, 429])

function readReturn() {
  const params = new URLSearchParams(window.location.search)
  const checkout = params.get('checkout')
  const sessionId = params.get('session_id')
  if (checkout === 'upgrade' && sessionId) return { phase: 'confirming', sessionId }
  if (checkout === 'upgrade_cancel') return { phase: 'cancelled' }
  return IDLE
}

function Centered({ icon, title, children, actions }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-3 py-16 text-center">
      {icon}
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <div className="space-y-2 text-sm text-muted-foreground">{children}</div>
      {actions ? <div className="mt-3 flex flex-wrap justify-center gap-2">{actions}</div> : null}
    </div>
  )
}

const goHome = () => window.location.assign(getDefaultRedirect())

export default function UpgradeFlow() {
  const { status, loaded, error, now, refresh } = useTrial()
  const [result, setResult] = useState(readReturn)
  const [retrying, setRetrying] = useState(false)
  const started = useRef(false)
  const checks = useRef(0)

  const confirm = useCallback(async (sessionId, background = false) => {
    setResult(background ? { phase: 'pending', sessionId, checking: true } : { phase: 'confirming', sessionId })
    const res = await api.post('/api/trial/upgrade/confirm', { sessionId })
    if (res.success && res.data?.upgraded) {
      setResult({ phase: 'done', sessionId, data: res.data })
      refresh()
    }
    else if (res.success && res.data?.refunded) setResult({ phase: 'refunded' })
    else if (res.success && !res.data?.paid && (res.data?.status === 'open' || res.data?.status === 'expired')) {
      setResult({ phase: 'unpaid' })
      refresh()
    } else if (res.success) setResult({ phase: 'pending', sessionId })
    else {
      const fatal = res.status >= 400 && res.status < 500 && !RETRYABLE.has(res.status)
      setResult({
        phase: fatal ? 'invalid' : 'error',
        sessionId,
        message: fatal
          ? (res.status === 404 || res.status === 400 ? 'We could not find that checkout on this account.' : trialErrorMessage(res))
          : trialErrorMessage(res, 'We could not reach the payment service. Please check again.'),
      })
      if (fatal) refresh()
    }
  }, [refresh])

  useEffect(() => {
    if (started.current) return
    started.current = true
    if (result.phase === 'confirming') confirm(result.sessionId)
    else refresh()
    if (result.phase === 'cancelled') window.history.replaceState(null, '', '/upgrade')
  }, [confirm, refresh, result])

  useEffect(() => {
    if (result.phase !== 'pending' || result.checking || checks.current >= AUTO_CHECKS) return
    const timer = setTimeout(() => {
      checks.current += 1
      confirm(result.sessionId, true)
    }, 4000)
    return () => clearTimeout(timer)
  }, [confirm, result])

  const reset = () => {
    window.history.replaceState(null, '', '/upgrade')
    setResult(IDLE)
    refresh()
  }

  const reload = async () => {
    setRetrying(true)
    await refresh()
    setRetrying(false)
  }

  if (result.phase === 'confirming') {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
        <p className="text-base font-medium text-foreground">Confirming your payment…</p>
        <p className="text-sm text-muted-foreground">This usually takes a few seconds. Please keep this page open.</p>
      </div>
    )
  }

  if (result.phase === 'done') {
    const plan = PLAN_NAMES[result.data?.plan]
    const invoices = result.data?.invoiceNumbers || []
    const steps = [
      'Open Settings and connect your studio phone number.',
      result.data?.plan === 'core_kira' ? 'Set up Kira in AI & Automation so she can answer your leads.' : 'Start texting and calling leads from the Inbox.',
      'Manage invoices and your saved card in Account & Billing.',
    ]
    return (
      <Centered
        icon={<CheckCircle2 className="h-14 w-14 text-emerald-600" aria-hidden />}
        title={plan ? `You're on ${plan}` : 'Your plan is active'}
        actions={(
          <>
            <Button onClick={goHome}>Go to Cadance</Button>
            {canAccessRoute('/settings/billing') ? <Button variant="outline" onClick={() => window.location.assign('/settings/billing')}>View billing</Button> : null}
          </>
        )}
      >
        <p role="status">Payment received. Your account and all of your data are right where you left them.</p>
        {invoices.length ? <p>{invoices.length === 1 ? 'Invoice' : 'Invoices'} {invoices.join(', ')} paid</p> : null}
        <ol className="mt-4 list-decimal space-y-1.5 rounded-xl border border-border bg-card py-4 pl-9 pr-4 text-left text-foreground">
          {steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </Centered>
    )
  }

  if (result.phase === 'pending' || result.phase === 'error') {
    return (
      <Centered
        icon={<Clock className="h-10 w-10 text-amber-600" aria-hidden />}
        title={result.phase === 'pending' ? 'Your payment is processing' : 'We could not confirm your payment yet'}
        actions={(
          <>
            <Button disabled={result.checking} onClick={() => confirm(result.sessionId)}>{result.checking ? 'Checking…' : 'Check again'}</Button>
            <Button variant="outline" disabled={result.checking} onClick={reset}>Back</Button>
          </>
        )}
      >
        <p role={result.phase === 'error' ? 'alert' : 'status'}>{result.message || 'Your plan will start as soon as the payment completes.'}</p>
        <p>If you were charged, please do not pay again. Your plan will be activated automatically.</p>
      </Centered>
    )
  }

  if (result.phase === 'refunded') {
    return (
      <Centered title="This payment was refunded" actions={<Button onClick={goHome}>Go to Cadance</Button>}>
        <p>This account had already been activated, so the upgrade payment was refunded to your card.</p>
      </Centered>
    )
  }

  if (!loaded) return <PlanSkeleton />

  if (!status) {
    return <div className="py-16"><TrialErrorState title="Plans could not be loaded" message={error || 'Please try again.'} onRetry={reload} retrying={retrying} /></div>
  }

  if (!status.trial) {
    return (
      <Centered title="Your account is already on a plan" actions={<Button onClick={goHome}>Go to Cadance</Button>}>
        <p>There is nothing to upgrade here. You can see your plan in Account &amp; Billing.</p>
      </Centered>
    )
  }

  const days = Math.max(1, trialDaysLeft(status.trialEndsAt, now || Date.now()) ?? status.daysRemaining ?? 1)

  return (
    <div className="mx-auto w-full max-w-4xl py-6">
      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        {status.expired ? (
          <span className="mb-1 grid h-14 w-14 place-items-center rounded-full bg-primary/10"><Lock className="h-7 w-7 text-primary" aria-hidden /></span>
        ) : null}
        <h1 className="text-2xl font-bold text-foreground">{status.expired ? 'Your free trial has ended' : status.canUpgrade ? 'Choose your plan' : 'Your free trial'}</h1>
        <p className="max-w-xl text-sm text-muted-foreground">
          {status.expired
            ? status.canUpgrade
              ? 'Your data is safe. Choose a plan to unlock Cadance and pick up where you left off.'
              : 'Your data is safe. Cadance unlocks as soon as a plan is chosen.'
            : `Free trial: ${trialCountdownText(days)}. ${status.canUpgrade ? 'Pick a plan to unlock' : 'A plan unlocks'} real texting, calling and AI.`}
        </p>
      </div>
      {result.phase === 'cancelled' ? <TrialNotice className="mb-4" title="Checkout cancelled" onDismiss={() => setResult(IDLE)}>You were not charged and your account has not changed.</TrialNotice> : null}
      {result.phase === 'unpaid' ? <TrialNotice className="mb-4" title="Payment was not completed" onDismiss={reset}>You were not charged. Choose a plan to try again.</TrialNotice> : null}
      {result.phase === 'invalid' ? <TrialNotice tone="error" className="mb-4" title="Checkout not found" onDismiss={reset}>{result.message}</TrialNotice> : null}
      <PlanPicker status={status} onRefresh={refresh} onUpgraded={(data) => { setResult({ phase: 'done', data }); refresh() }} />
    </div>
  )
}
