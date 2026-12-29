'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ownerApi } from '@/lib/ownerApi'
import { cn } from '@/lib/utils'
import { formatDuration, trialErrorMessage } from '@/lib/trial'
import { TrialErrorState } from '@/components/trial/TrialFeedback'
import { PageHeading } from '../components/InfoTip'
import { AuditTableSkeleton, Bone, ownerCardClass } from '../components/Skeletons'
import { FOLLOW_UPS, StagePill, followUpLabel, signupPlace, signupWhen } from '../components/SignupDetails'

const STAGES = [
  { id: '', key: 'all', label: 'All signups' },
  { id: 'trialing', key: 'trialing', label: 'On trial' },
  { id: 'expired', key: 'expired', label: 'Trial expired' },
  { id: 'upgraded', key: 'upgraded', label: 'Upgraded' },
]
const fieldClass = 'mt-1 block rounded-xl border border-border bg-background px-3 py-2 text-sm'

export default function OwnerSignupsPage() {
  const [stage, setStage] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState({})
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit), stage, followUp, q: search })
    let active = true
    setLoading(true)
    setError('')
    ownerApi.get(`/api/owner/signups?${params}`).catch(() => ({ success: false })).then((res) => {
      if (!active) return
      setLoading(false)
      if (!res.success) return setError(trialErrorMessage(res, 'We could not load signups. Please try again.'))
      setRows(res.data?.rows || [])
      setSummary(res.data?.summary || {})
      setPagination(res.pagination || { page: 1, pages: 1, total: 0 })
    })
    return () => { active = false }
  }, [stage, followUp, search, page, limit, attempt])

  const filter = (setter) => (value) => { setter(value); setPage(1) }
  const current = pagination.page || 1
  const filtered = Boolean(stage || followUp || search)
  const clearFilters = () => { setStage(''); setFollowUp(''); setQ(''); setSearch(''); setPage(1) }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Growth"
        title="Signups"
        hint="Everyone who started a free trial, with their contact details and follow-up status."
        info="Only organisations that signed up after the new trial flow launched appear here."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STAGES.map((item) => (
          <button key={item.key} type="button" aria-pressed={stage === item.id} onClick={() => filter(setStage)(item.id)}
            className={cn('rounded-2xl border-2 bg-card p-4 text-left', stage === item.id ? 'border-[var(--studio-primary)]' : 'border-border')}>
            <span className="block text-xs text-muted-foreground">{item.label}</span>
            {loading && summary[item.key] == null
              ? <Bone className="mt-2 h-7 w-10" />
              : <span className="mt-1 block text-2xl font-bold text-foreground">{summary[item.key] ?? '—'}</span>}
          </button>
        ))}
      </div>

      <section className={ownerCardClass}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="font-medium text-foreground">Follow-up</span>
            <select value={followUp} onChange={(event) => filter(setFollowUp)(event.target.value)} className={fieldClass}>
              <option value="">Any</option>
              {FOLLOW_UPS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="font-medium text-foreground">Rows</span>
            <select value={limit} onChange={(event) => filter(setLimit)(Number(event.target.value))} className={fieldClass}>
              {[10, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <form className="flex min-w-0 basis-full items-end gap-2 sm:flex-1 sm:basis-[260px]" onSubmit={(event) => { event.preventDefault(); filter(setSearch)(q.trim()) }}>
            <label className="block min-w-0 flex-1 text-sm">
              <span className="font-medium text-foreground">Search</span>
              <input type="search" aria-label="Search signups" value={q} onChange={(event) => { setQ(event.target.value); if (!event.target.value && search) filter(setSearch)('') }} maxLength={80} placeholder="Organisation, name, email, phone or city" className={cn(fieldClass, 'w-full')} />
            </label>
            <button type="submit" className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted">Search</button>
            {filtered ? <button type="button" onClick={clearFilters} className="px-2 py-2 text-sm font-medium text-[var(--studio-primary)] hover:underline">Clear</button> : null}
          </form>
        </div>
      </section>

      {error ? <TrialErrorState title="Signups could not be loaded" message={error} onRetry={() => setAttempt((value) => value + 1)} /> : null}
      {loading ? <div role="status" aria-label="Loading signups"><AuditTableSkeleton rows={6} /></div> : null}

      {!loading && !error ? (
        <section className="overflow-hidden rounded-[20px] border-2 border-border bg-card shadow-sm">
          {rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              {filtered ? 'No signups match these filters.' : 'No signups yet. New free-trial signups will appear here.'}
              {filtered ? <button type="button" onClick={clearFilters} className="ml-2 font-medium text-[var(--studio-primary)] hover:underline">Clear filters</button> : null}
            </div>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  {['Organisation', 'Contact', 'Signed up', 'Trial', 'Try Kira', 'Follow-up'].map((label) => (
                    <th key={label} className="px-4 py-3 font-medium">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.organisationID} className="border-b border-border/70 align-top last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link href={`/owner/signups/${row.organisationID}`} className="font-medium capitalize text-foreground hover:underline">{row.organisationName || 'Unnamed organisation'}</Link>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{signupPlace(row)}</span>
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {row.contactName || '—'}
                      {row.contactEmail ? <a href={`mailto:${row.contactEmail}`} className="mt-0.5 block text-xs text-muted-foreground hover:underline">{row.contactEmail}</a> : null}
                      {row.contactPhone || row.organisationPhone ? (
                        <a href={`tel:${row.contactPhone || row.organisationPhone}`} className="mt-0.5 block text-xs text-muted-foreground hover:underline">{row.contactPhone || row.organisationPhone}</a>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {signupWhen(row.signedUpAt)}
                      <span className="mt-0.5 block text-xs">Last sign-in: {row.lastSignInAt ? signupWhen(row.lastSignInAt) : 'Never'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StagePill stage={row.stage} />
                      {row.daysRemaining ? <span className="mt-1 block text-xs text-muted-foreground">{row.daysRemaining} {row.daysRemaining === 1 ? 'day' : 'days'} left</span> : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {row.demo.lastUsedAt ? (
                        <>
                          {row.demo.chatReplies}/{row.demo.chatLimit} chats
                          <span className="mt-0.5 block text-xs">{formatDuration(row.demo.voiceSeconds)} voice</span>
                        </>
                      ) : 'Not tried'}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/owner/signups/${row.organisationID}`} className="font-medium text-[var(--studio-primary)] hover:underline">{followUpLabel(row.followUp.status)}</Link>
                      {row.followUp.note ? <span className="mt-0.5 line-clamp-2 block max-w-[200px] text-xs text-muted-foreground">{row.followUp.note}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          <nav aria-label="Signup pages" className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-muted-foreground">
            <span>{pagination.total} {pagination.total === 1 ? 'signup' : 'signups'}</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50">Previous</button>
              <span>{current} of {pagination.pages}</span>
              <button type="button" disabled={current >= pagination.pages} onClick={() => setPage(current + 1)} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50">Next</button>
            </div>
          </nav>
        </section>
      ) : null}
    </div>
  )
}
