'use client'

import { useEffect, useState } from 'react'
import { getPlatformUser, platformGet, platformPatch, platformPost } from '@/lib/platformApi'
import LoadingSpinner from '@/components/shared/LoadingSpinner'

export default function PlatformOperatorsPage() {
  const [operators, setOperators] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'support' })
  const [message, setMessage] = useState('')
  const user = typeof window !== 'undefined' ? getPlatformUser() : null

  async function load() {
    setLoading(true)
    const result = await platformGet('/api/platform/operators')
    if (result.success) {
      setOperators(result.data?.operators || [])
      setError(null)
    } else {
      setError(result)
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function create(event) {
    event.preventDefault()
    const result = await platformPost('/api/platform/operators', { ...form, reason: 'operator added' })
    setMessage(result.success ? 'Operator added' : `${result.error || 'Could not add operator'}${result.requestId ? ` Request ${result.requestId}` : ''}`)
    if (result.success) {
      setForm({ name: '', email: '', password: '', role: 'support' })
      load()
    }
  }

  async function toggle(operator) {
    const result = await platformPatch(`/api/platform/operators/${operator._id}`, {
      status: operator.status === 'disabled' ? 'active' : 'disabled',
      reason: operator.status === 'disabled' ? 'operator enabled' : 'operator disabled',
    })
    setMessage(result.success ? 'Operator updated' : `${result.error || 'Update failed'}${result.requestId ? ` Request ${result.requestId}` : ''}`)
    if (result.success) load()
  }

  if (user && user.role !== 'owner') {
    return <p className="text-sm text-muted-foreground">Only the platform owner can manage operators.</p>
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
      <h1 className="text-xl font-semibold text-foreground">Operators</h1>
      {operators.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No operators yet.</p> : null}
      <ul className="mt-4 space-y-2">
        {operators.map((operator) => (
          <li key={operator._id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-3 text-sm">
            <span>{operator.name} · {operator.email} · {operator.role} · {operator.status}</span>
            <button type="button" onClick={() => toggle(operator)} className="text-sm underline">
              {operator.status === 'disabled' ? 'Enable' : 'Disable'}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={create} className="mt-6 max-w-md space-y-2 rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-semibold">Add operator</p>
        <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Name" required className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
        <input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email" type="email" required className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
        <input value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Password" type="password" required className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm" />
        <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm">
          <option value="support">Support</option>
          <option value="billing">Billing</option>
          <option value="owner">Owner</option>
        </select>
        <button type="submit" className="h-9 rounded-full bg-[var(--studio-primary)] px-4 text-sm font-semibold text-white">Add</button>
        {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
      </form>
    </div>
  )
}
