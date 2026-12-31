'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import MainLayout from '@/components/layout/MainLayout'
import api from '@/lib/api'
import { isAuthenticated } from '@/lib/auth'
import { useTrial } from '@/lib/hooks/useTrial'
import { UPGRADE_PATH, trialErrorCode, trialErrorMessage } from '@/lib/trial'
import { Button } from '@/components/ui/button'
import DemoChat from '@/components/trial/DemoChat'
import DemoCall from '@/components/trial/DemoCall'
import DemoUsageMeters from '@/components/trial/DemoUsageMeters'
import { DemoSkeleton, TrialErrorState } from '@/components/trial/TrialFeedback'
import { mergeDemoUsage } from '@/components/trial/demoHistory'

export default function TryKiraPage() {
  const router = useRouter()
  const { status } = useTrial()
  const [usage, setUsage] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setError(null)
    const res = await api.get('/api/trial/demo')
    if (res.success && res.data?.chat) setUsage(res.data)
    else setError({ message: trialErrorMessage(res.success ? { status: 500 } : res, 'We could not load Try Kira. Please try again.'), unavailable: trialErrorCode(res) === 'DEMO_UNAVAILABLE' })
  }, [])

  const refreshUsage = useCallback(async () => {
    const res = await api.get('/api/trial/demo')
    if (res.success && res.data?.chat) setUsage(res.data)
    else if (trialErrorCode(res) === 'DEMO_UNAVAILABLE') setError({ message: res.error, unavailable: true })
  }, [])

  const updateUsage = useCallback((next) => setUsage((previous) => mergeDemoUsage(previous, next)), [])

  useEffect(() => {
    if (isAuthenticated()) load()
  }, [load])

  return (
    <MainLayout title="Try Kira" subtitle="See how Kira answers new students. Nothing here reaches real people.">
      <div className="mx-auto max-w-6xl space-y-4 lg:px-4">
        {error?.unavailable ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-12 text-center">
            <p className="text-base font-semibold text-foreground">Try Kira is for free trials</p>
            <p className="text-sm text-muted-foreground">{error.message}</p>
            <Button variant="outline" onClick={() => router.push('/ai-automation/ai-messaging')}>Go to AI Messaging</Button>
          </div>
        ) : error ? (
          <div className="py-12"><TrialErrorState title="Try Kira could not be loaded" message={error.message} onRetry={load} /></div>
        ) : !usage ? (
          <DemoSkeleton />
        ) : (
          <>
            <DemoUsageMeters usage={usage} />
            <div className="grid gap-4 lg:grid-cols-2">
              <DemoChat chat={usage.chat} onUsage={updateUsage} onReload={refreshUsage} />
              <DemoCall voice={usage.voice} onUsage={updateUsage} onReload={refreshUsage} />
            </div>
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
              <p className="text-sm text-muted-foreground">
                Kira uses your AI Messaging prompt and knowledge base. If those are empty, Kira uses sample class details for this demo.
              </p>
              {status?.canUpgrade ? <Button variant="outline" className="shrink-0" onClick={() => router.push(UPGRADE_PATH)}>See plans</Button> : null}
            </div>
          </>
        )}
      </div>
    </MainLayout>
  )
}
