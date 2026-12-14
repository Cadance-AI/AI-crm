'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { platformGet } from '@/lib/platformApi'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function PlatformStudiosPage() {
  const [search, setSearch] = useState('')
  const [plan, setPlan] = useState('')
  const [status, setStatus] = useState('')
  const [studios, setStudios] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  async function load(next = {}) {
    setLoading(true)
    const params = new URLSearchParams()
    const query = next.search ?? search
    const planValue = next.plan ?? plan
    const statusValue = next.status ?? status
    if (query) params.set('search', query)
    if (planValue) params.set('plan', planValue)
    if (statusValue) params.set('status', statusValue)
    const result = await platformGet(`/api/platform/studios?${params.toString()}`)
    if (result.success) {
      setStudios(result.data?.studios || [])
      setError(null)
    } else {
      setError(result)
    }
    setLoading(false)
  }

  useEffect(() => {
    const initialStatus = new URLSearchParams(window.location.search).get('status') || ''
    if (initialStatus) setStatus(initialStatus)
    load({ status: initialStatus })
  }, [])

  return (
    <div>
      <h1 className="text-xl font-semibold text-foreground">Studios</h1>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          load()
        }}
      >
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search studio"
          className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
        />
        <select value={plan} onChange={(event) => setPlan(event.target.value)} className="h-9 rounded-lg border border-border bg-background px-3 text-sm">
          <option value="">All plans</option>
          <option value="studio">Studio</option>
          <option value="growth">Growth</option>
          <option value="scale">Scale</option>
          <option value="legacy">Legacy</option>
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-9 rounded-lg border border-border bg-background px-3 text-sm">
          <option value="">All statuses</option>
          <option value="trialing">Trial</option>
          <option value="active">Active</option>
          <option value="grace">Grace</option>
          <option value="legacy">Legacy</option>
        </select>
        <button type="submit" className="h-9 rounded-full bg-[var(--studio-primary)] px-4 text-sm font-semibold text-white">
          Search
        </button>
      </form>
      {loading ? <div className="mt-6"><LoadingSpinner /></div> : null}
      {error ? (
        <div className="mt-4 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm">{error.error}</p>
          {error.requestId ? <p className="text-xs text-muted-foreground">Request {error.requestId}</p> : null}
          <button type="button" onClick={() => load()} className="mt-2 text-sm underline">Retry</button>
        </div>
      ) : null}
      {!loading && !error && studios.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">No studios match this search.</p>
      ) : null}
      {!loading && studios.length > 0 ? (
        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Studio</th>
                <th className="px-3 py-2">Plan</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {studios.map((studio) => (
                <tr key={studio.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    <Link href={`/platform/studios/${studio.id}`} className="font-medium text-[var(--studio-primary)]">
                      {studio.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{studio.planCode}</td>
                  <td className="px-3 py-2">{studio.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
