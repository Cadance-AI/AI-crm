'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import api from '@/lib/api'
import { useTrial } from '@/lib/hooks/useTrial'
import { canAccessRoute } from '@/lib/permissions'
import { UPGRADE_PATH, TRY_KIRA_PATH, trialCountdownText, trialDaysLeft, trialErrorMessage } from '@/lib/trial'
import { Button } from '@/components/ui/button'
import DemoUsageMeters from './DemoUsageMeters'
import { Bone, MeterSkeleton, TrialNotice } from './TrialFeedback'

export default function TrialBillingPanel() {
  const router = useRouter()
  const { status, loaded, error: statusError, now, refresh } = useTrial()
  const [usage, setUsage] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const demo = canAccessRoute(TRY_KIRA_PATH)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const res = await api.get('/api/trial/demo')
    if (res.success && res.data?.chat) setUsage(res.data)
    else setError(trialErrorMessage(res.success ? { status: 500 } : res, 'We could not load your demo usage.'))
    setLoading(false)
  }, [])

  useEffect(() => {
    if (demo) load()
  }, [demo, load])

  return (
    <div className="max-w-3xl space-y-4">
      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-foreground">
          Free trial
          {status?.trial ? <span>· {trialCountdownText(Math.max(1, trialDaysLeft(status.trialEndsAt, now || Date.now()) || 1))}</span> : null}
          {!loaded ? <Bone className="h-5 w-24" /> : null}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Your trial includes the Cadance CRM and a Try Kira demo. Real SMS, calls and live AI are included once you choose a plan.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!loaded ? <Bone className="h-10 w-32" /> : null}
          {status?.canUpgrade ? <Button onClick={() => router.push(UPGRADE_PATH)}>Choose a plan</Button> : null}
          {demo ? <Button variant="outline" onClick={() => router.push(TRY_KIRA_PATH)}>Try Kira</Button> : null}
        </div>
        {status?.trial && !status.canUpgrade ? <p className="mt-3 text-xs text-muted-foreground">Your organisation&apos;s super admin can choose a plan.</p> : null}
        {!status && statusError ? (
          <TrialNotice tone="error" className="mt-4" action={<button type="button" className="font-medium text-primary" onClick={refresh}>Try again</button>}>{statusError}</TrialNotice>
        ) : null}
      </section>
      {demo && loading ? <MeterSkeleton /> : null}
      {demo && !loading && usage ? <DemoUsageMeters usage={usage} /> : null}
      {demo && !loading && error ? (
        <TrialNotice tone="error" title="Demo usage unavailable" action={<button type="button" className="font-medium text-primary" onClick={load}>Try again</button>}>{error}</TrialNotice>
      ) : null}
    </div>
  )
}
