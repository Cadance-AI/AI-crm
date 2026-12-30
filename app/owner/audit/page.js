'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ownerApi } from '@/lib/ownerApi'
import { displayName } from '@/lib/displayName'
import { PageHeading } from '../components/InfoTip'
import { AuditTableSkeleton, ownerCardClass } from '../components/Skeletons'

const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'subscription', label: 'Plans and discounts' },
  { id: 'credit', label: 'Credits' },
  { id: 'invoice', label: 'Invoice corrections' },
]

const KIND_LABEL = {
  catalog: 'Catalog',
  subscription: 'Plan',
  credit: 'Credit',
  invoice: 'Invoice',
}

const PAGE_SIZES = [10, 25, 50]

function formatWhen(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function pageNumbers(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1)
  const items = [1]
  const start = Math.max(2, page - 1)
  const end = Math.min(pages - 1, page + 1)
  if (start > 2) items.push('gap-start')
  for (let current = start; current <= end; current += 1) items.push(current)
  if (end < pages - 1) items.push('gap-end')
  items.push(pages)
  return items
}

export default function OwnerAuditPage() {
  const [kind, setKind] = useState('all')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({
    total: 0,
    pages: 1,
    from: 0,
    to: 0,
    hasPrev: false,
    hasNext: false,
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit), kind })
    if (search) params.set('q', search)
    let cancelled = false
    setLoading(true)
    ownerApi.get(`/api/owner/audit?${params}`).then((res) => {
      if (cancelled) return
      setLoading(false)
      if (!res.success) {
        setError(res.error || 'Failed to load audit')
        setRows([])
        return
      }
      const nextPage = Number(res.pagination?.page) || 1
      setError('')
      setRows(Array.isArray(res.data) ? res.data : [])
      setPagination({
        total: res.pagination?.total || 0,
        pages: res.pagination?.pages || 1,
        from: res.pagination?.from || 0,
        to: res.pagination?.to || 0,
        hasPrev: Boolean(res.pagination?.hasPrev),
        hasNext: Boolean(res.pagination?.hasNext),
      })
      if (nextPage !== page) setPage(nextPage)
    }).catch(() => {
      if (cancelled) return
      setLoading(false)
      setError('Failed to load audit')
      setRows([])
    })
    return () => {
      cancelled = true
    }
  }, [kind, page, limit, search])

  const goTo = (next) => {
    const target = Math.min(pagination.pages, Math.max(1, next))
    if (target !== page) setPage(target)
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Records"
        title="Audit"
        hint="Catalog prices, organisation plans, discounts, credits, and invoice corrections. These records cannot be edited."
        info="A catalog change applies to every organisation. A plan or discount change applies only to the organisation named in that row."
      />

      <section className={ownerCardClass}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="font-medium text-foreground">Show</span>
            <select
              value={kind}
              onChange={(event) => {
                setKind(event.target.value)
                setPage(1)
              }}
              className="mt-1 block rounded-xl border border-border bg-background px-3 py-2 text-sm"
            >
              {KINDS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="font-medium text-foreground">Rows</span>
            <select
              value={limit}
              onChange={(event) => {
                setLimit(Number(event.target.value))
                setPage(1)
              }}
              className="mt-1 block rounded-xl border border-border bg-background px-3 py-2 text-sm"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </label>
          <form
            className="flex min-w-[220px] flex-1 items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              setPage(1)
              setSearch(q.trim())
            }}
          >
            <label className="block flex-1 text-sm">
              <span className="font-medium text-foreground">Search</span>
              <input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="Organisation, studio, or person"
                maxLength={80}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <button type="submit" className="rounded-xl border border-border px-4 py-2 text-sm font-medium">
              Search
            </button>
          </form>
        </div>
      </section>

      {error ? <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p> : null}
      {loading ? <AuditTableSkeleton rows={Math.min(limit, 8)} /> : null}

      {!loading && !error ? (
        <section className="overflow-hidden rounded-[20px] border-2 border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Organisation</th>
                  <th className="px-4 py-3 font-medium">What changed</th>
                  <th className="px-4 py-3 font-medium">By</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      No audit records match this view.
                    </td>
                  </tr>
                ) : rows.map((row) => (
                  <tr key={row.id} className="border-b border-border/70 last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatWhen(row.at)}</td>
                    <td className="px-4 py-3">{KIND_LABEL[row.kind] || row.kind}</td>
                    <td className="px-4 py-3">
                      {row.organisationID ? (
                        <Link href={`/owner/studios/${row.organisationID}`} className="font-medium text-foreground hover:underline">
                          {displayName(row.organisationName)}
                        </Link>
                      ) : (
                        <span className="font-medium text-foreground">{row.organisationName}</span>
                      )}
                      {row.studioName ? <span className="mt-0.5 block text-xs text-muted-foreground">{displayName(row.studioName)}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {row.summary}
                      {row.reason ? <span className="mt-0.5 block text-xs text-muted-foreground">{row.reason}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{row.actorName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-muted-foreground">
            <span>
              {pagination.total === 0
                ? '0 records'
                : `Showing ${pagination.from.toLocaleString()}–${pagination.to.toLocaleString()} of ${pagination.total.toLocaleString()}`}
            </span>
            <nav className="flex flex-wrap items-center gap-1" aria-label="Audit pages">
              <button
                type="button"
                disabled={!pagination.hasPrev}
                onClick={() => goTo(1)}
                className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50"
              >
                First
              </button>
              <button
                type="button"
                disabled={!pagination.hasPrev}
                onClick={() => goTo(page - 1)}
                className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50"
              >
                Previous
              </button>
              {pageNumbers(page, pagination.pages).map((item) => (
                typeof item === 'number' ? (
                  <button
                    key={item}
                    type="button"
                    aria-current={item === page ? 'page' : undefined}
                    onClick={() => goTo(item)}
                    className={`min-w-8 rounded-lg border px-2.5 py-1.5 ${
                      item === page
                        ? 'border-[var(--studio-primary)] bg-[var(--studio-primary)] text-white'
                        : 'border-border'
                    }`}
                  >
                    {item}
                  </button>
                ) : (
                  <span key={item} className="px-1">…</span>
                )
              ))}
              <button
                type="button"
                disabled={!pagination.hasNext}
                onClick={() => goTo(page + 1)}
                className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50"
              >
                Next
              </button>
              <button
                type="button"
                disabled={!pagination.hasNext}
                onClick={() => goTo(pagination.pages)}
                className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50"
              >
                Last
              </button>
            </nav>
          </div>
        </section>
      ) : null}
    </div>
  )
}
