'use client'

import { useEffect, useState } from 'react'
import { platformGet } from '@/lib/platformApi'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function PlatformUsagePage() {
  const [periods, setPeriods] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    const result = await platformGet('/api/platform/usage')
    if (result.success) {
      setPeriods(result.data?.periods || [])
      setError(null)
    } else {
      setError(result)
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) return <LoadingSpinner />
  if (error) {
    return (
      <div className="rounded-2xl border border-border bg-card p-4">
        <p className="text-sm">{error.error}</p>
        {error.requestId ? <p className="text-xs text-muted-foreground">Request {error.requestId}</p> : null}
        <button type="button" onClick={load} className="mt-2 text-sm underline">Retry</button>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-foreground">Usage</h1>
      <p className="mt-1 text-sm text-muted-foreground">Repair one studio from its detail page.</p>
      {periods.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No usage has been counted yet.</p> : null}
      <div className="mt-4 space-y-2">
        {periods.map((period) => (
          <div key={period._id} className="rounded-2xl border border-border bg-card p-3 text-sm">
            <p>Studio {String(period.organisationID)}</p>
            <p className="text-muted-foreground">Replies {period.aiRepliesUsed || 0} · Minutes {period.aiMinutesUsed || 0} · {period.warningLevel || 'none'}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
