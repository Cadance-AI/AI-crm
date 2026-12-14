'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { platformGet } from '@/lib/platformApi'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function PlatformOverviewPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    const result = await platformGet('/api/platform/overview')
    if (result.success) {
      setData(result.data)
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
        <p className="text-sm text-foreground">{error.error}</p>
        {error.requestId ? <p className="mt-1 text-xs text-muted-foreground">Request {error.requestId}</p> : null}
        <button type="button" onClick={load} className="mt-3 text-sm underline">Retry</button>
      </div>
    )
  }

  const cards = [
    ['Trials ending', data?.trialsEnding ?? 0, '/platform/studios?status=trialing'],
    ['Grace ending', data?.graceEnding ?? 0, '/platform/studios?status=grace'],
    ['Usage near the cap', data?.usageNearCap ?? 0, '/platform/usage'],
    ['Missing subscription rows', data?.missingSubscriptions ?? 0, '/platform/studios'],
  ]

  return (
    <div>
      <h1 className="text-xl font-semibold text-foreground">Overview</h1>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {cards.map(([label, value, href]) => (
          <Link key={label} href={href} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
