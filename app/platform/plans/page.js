'use client'

import { useEffect, useState } from 'react'
import { getPlatformUser, platformGet, platformPatch } from '@/lib/platformApi'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function PlatformPlansPage() {
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState({})
  const user = typeof window !== 'undefined' ? getPlatformUser() : null

  async function load() {
    setLoading(true)
    const result = await platformGet('/api/platform/plans')
    if (result.success) {
      setCatalog(result.data.catalog)
      const next = {}
      for (const plan of result.data.catalog?.plans || []) {
        next[plan.code] = {
          monthlyPrice: plan.monthlyPrice ?? '',
          seats: plan.seats ?? '',
          locations: plan.locations ?? '',
          repliesPerMonth: plan.repliesPerMonth ?? '',
          minutesPerMonth: plan.minutesPerMonth ?? '',
        }
      }
      setDraft(next)
      setError(null)
    } else {
      setError(result)
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function save() {
    const result = await platformPatch('/api/platform/plans', { reason, overrides: draft })
    setMessage(result.success ? 'Catalog saved' : `${result.error || 'Save failed'}${result.requestId ? ` Request ${result.requestId}` : ''}`)
    if (result.success) load()
  }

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
      <h1 className="text-xl font-semibold text-foreground">Plans</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {catalog?.pricesApproved ? 'Catalog prices are approved.' : 'Prices are stored here and stay hidden from studios until they are approved.'}
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {(catalog?.plans || []).map((plan) => (
          <div key={plan.code} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <p className="text-sm font-semibold">{plan.name}</p>
            {['monthlyPrice', 'seats', 'locations', 'repliesPerMonth', 'minutesPerMonth'].map((field) => (
              <label key={field} className="mt-2 block text-xs text-muted-foreground">
                {field}
                <input
                  value={draft[plan.code]?.[field] ?? ''}
                  disabled={user?.role !== 'owner'}
                  onChange={(event) => setDraft((prev) => ({
                    ...prev,
                    [plan.code]: { ...prev[plan.code], [field]: event.target.value },
                  }))}
                  className="mt-1 h-8 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground"
                />
              </label>
            ))}
          </div>
        ))}
      </div>
      {user?.role === 'owner' ? (
        <div className="mt-4 max-w-md space-y-2">
          <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason" className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
          <button type="button" onClick={save} className="h-9 rounded-full bg-[var(--studio-primary)] px-4 text-sm font-semibold text-white">
            Save catalog
          </button>
          {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
