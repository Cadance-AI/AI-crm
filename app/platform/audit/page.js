'use client'

import { useEffect, useState } from 'react'
import { platformGet } from '@/lib/platformApi'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function PlatformAuditPage() {
  const [rows, setRows] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actor, setActor] = useState('')

  async function load() {
    setLoading(true)
    const params = new URLSearchParams()
    if (actor) params.set('actor', actor)
    const result = await platformGet(`/api/platform/audit?${params.toString()}`)
    if (result.success) {
      setRows(result.data?.audit || [])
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
      <h1 className="text-xl font-semibold text-foreground">Audit</h1>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          load()
        }}
      >
        <input value={actor} onChange={(event) => setActor(event.target.value)} placeholder="Operator email" className="h-9 rounded-lg border border-border bg-background px-3 text-sm" />
        <button type="submit" className="h-9 rounded-full border border-border px-4 text-sm">Filter</button>
      </form>
      {rows.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No audit rows yet.</p> : null}
      <ul className="mt-4 space-y-2">
        {rows.map((row) => (
          <li key={row._id} className="rounded-2xl border border-border bg-card p-3 text-sm">
            <p>{row.action} · {row.actor}</p>
            <p className="text-xs text-muted-foreground">{row.reason} · {row.createdAt ? new Date(row.createdAt).toLocaleString() : ''}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
