'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { getPlatformUser, platformGet, platformPost } from '@/lib/platformApi'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function PlatformStudioDetailPage() {
  const params = useParams()
  const id = params?.id
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reason, setReason] = useState('')
  const [planCode, setPlanCode] = useState('growth')
  const [note, setNote] = useState('')
  const [graceEndsAt, setGraceEndsAt] = useState('')
  const [message, setMessage] = useState('')
  const [requestSearch, setRequestSearch] = useState('')
  const user = typeof window !== 'undefined' ? getPlatformUser() : null
  const canAct = user?.role === 'owner' || user?.role === 'billing'

  async function load(nextRequestId = requestSearch) {
    setLoading(true)
    const query = nextRequestId ? `?requestId=${encodeURIComponent(nextRequestId)}` : ''
    const result = await platformGet(`/api/platform/studios/${id}${query}`)
    if (result.success) {
      setData(result.data)
      setNote(result.data?.subscription?.note || '')
      setError(null)
    } else {
      setError(result)
    }
    setLoading(false)
  }

  useEffect(() => {
    if (id) load()
  }, [id])

  async function act(path, body) {
    setMessage('')
    const result = await platformPost(`/api/platform/studios/${id}/${path}`, { ...body, reason })
    if (result.success) {
      setMessage(result.message || 'Saved')
      load()
    } else {
      setMessage(`${result.error || 'That action was refused.'}${result.requestId ? ` Request ${result.requestId}` : ''}`)
    }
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
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{data?.organisation?.name}</h1>
        <p className="text-sm text-muted-foreground">{data?.organisation?.email}</p>
      </div>
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <p className="text-sm">Plan: {data?.subscription?.planCode || data?.snapshot?.planCode}</p>
        <p className="text-sm">Status: {data?.subscription?.status || data?.snapshot?.status}</p>
        <p className="text-sm">Trial ends: {data?.subscription?.trialEndsAt ? new Date(data.subscription.trialEndsAt).toLocaleString() : '—'}</p>
        <p className="text-sm">Grace ends: {data?.subscription?.graceEndsAt ? new Date(data.subscription.graceEndsAt).toLocaleString() : '—'}</p>
        <p className="text-sm">Seats used: {data?.seatsUsed ?? '—'} of {data?.snapshot?.limits?.seats ?? 'no cap'}</p>
        <p className="text-sm">Active locations: {data?.locationsUsed ?? '—'} of {data?.snapshot?.limits?.locations ?? 'no cap'}</p>
        <p className="text-sm">Replies used: {data?.usage?.aiRepliesUsed || 0}</p>
        <p className="text-sm">Minutes used: {data?.usage?.aiMinutesUsed || 0}</p>
        <p className="text-sm">Note: {data?.subscription?.note || '—'}</p>
      </section>
      {canAct ? (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
          <label className="block text-sm">
            Reason
            <input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
          </label>
          <div className="flex flex-wrap gap-2">
            <select value={planCode} onChange={(event) => setPlanCode(event.target.value)} className="h-9 rounded-lg border border-border bg-background px-3 text-sm">
              <option value="studio">Studio</option>
              <option value="growth">Growth</option>
              <option value="scale">Scale</option>
              <option value="legacy">Legacy</option>
            </select>
            <button type="button" onClick={() => act('assign-plan', { planCode })} className="h-9 rounded-full bg-[var(--studio-primary)] px-4 text-sm font-semibold text-white">
              Assign plan
            </button>
            <button type="button" onClick={() => act('extend-trial', {})} className="h-9 rounded-full border border-border px-4 text-sm">
              Extend trial once
            </button>
            <button type="button" onClick={() => act('repair-usage', {})} className="h-9 rounded-full border border-border px-4 text-sm">
              Repair usage
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm">
              Grace ends
              <input type="date" value={graceEndsAt} onChange={(event) => setGraceEndsAt(event.target.value)} className="mt-1 block h-9 rounded-lg border border-border bg-background px-3 text-sm" />
            </label>
            <button type="button" onClick={() => act('grace', { graceEndsAt })} className="h-9 rounded-full border border-border px-4 text-sm">
              Set grace
            </button>
          </div>
          <label className="block text-sm">
            Note
            <textarea value={note} onChange={(event) => setNote(event.target.value)} className="mt-1 min-h-20 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <button type="button" onClick={() => act('note', { note })} className="h-9 rounded-full border border-border px-4 text-sm">
            Save note
          </button>
          {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">Support viewers can read this studio. Plan actions stay hidden.</p>
      )}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="text-sm font-semibold">Recent decisions</h2>
        <form
          className="mt-2 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            load(requestSearch.trim())
          }}
        >
          <input
            value={requestSearch}
            onChange={(event) => setRequestSearch(event.target.value)}
            placeholder="Search request id"
            className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
          />
          <button type="submit" className="h-9 rounded-full border border-border px-4 text-sm">
            Find request
          </button>
        </form>
        {(data?.decisions || []).length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No decisions recorded yet.</p> : null}
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {(data?.decisions || []).map((row) => (
            <li key={row._id}>{row.capability} {row.allowed ? 'allowed' : 'skipped'} · {row.reason} · {row.requestId}</li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="text-sm font-semibold">Audit</h2>
        {(data?.audit || []).length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No plan changes yet.</p> : null}
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {(data?.audit || []).map((row) => (
            <li key={row._id}>{row.action} by {row.actor} · {row.reason}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
