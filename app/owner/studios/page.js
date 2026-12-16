'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Building2,
  CalendarDays,
  ChevronRight,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  SearchX,
  Sparkles,
} from 'lucide-react'
import { ownerApi } from '@/lib/ownerApi'
import { formatMoney } from '@/app/settings/billing/components/billingData'
import InfoTip, { PageHeading, StatusPill } from '../components/InfoTip'
import { TableSkeleton } from '../components/Skeletons'

const STATUSES = ['', 'trial', 'active', 'paused', 'canceled']

function formatDate(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function placeLine(studio) {
  const parts = [studio.city, studio.state].filter(Boolean).map((part) =>
    String(part).replace(/\b\w/g, (c) => c.toUpperCase()),
  )
  return parts.join(', ') || null
}

function smsLabel(studio) {
  const used = studio.subscription?.outboundSmsUsed
  const allowance = studio.smsAllowance
  if (used == null && allowance == null) return '—'
  if (used == null) return `— / ${(allowance || 0).toLocaleString()}`
  return `${Number(used).toLocaleString()} / ${(allowance || 0).toLocaleString()}`
}

export default function OwnerStudiosPage() {
  const router = useRouter()
  const [studios, setStudios] = useState([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [kira, setKira] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const openStudio = (id) => router.push(`/owner/studios/${id}`)

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true)
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      if (status) params.set('status', status)
      if (kira) params.set('kira', kira)
      const qs = params.toString()
      const res = await ownerApi.get(`/api/owner/studios${qs ? `?${qs}` : ''}`)
      setLoading(false)
      if (!res.success) {
        setError(res.error || 'Failed to load studios')
        return
      }
      setError('')
      setStudios(res.data || [])
    }, 200)
    return () => clearTimeout(t)
  }, [q, status, kira])

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Organisations"
        title="Studios"
        hint="Click a studio for full details, plan controls, and the estimated invoice. You can change status, Kira, and usage there."
        info="Estimated cycle is Core (and Kira, if on) times location count, plus SMS overage if a usage number is saved. It is a preview, not a charge."
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or email"
            aria-label="Search studios"
            className="w-full rounded-xl border border-border bg-card py-2.5 pl-9 pr-3 text-sm outline-none ring-[var(--studio-primary)] focus:ring-2"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s || 'all'} value={s}>
              {s ? s : 'All statuses'}
            </option>
          ))}
        </select>
        <select
          value={kira}
          onChange={(e) => setKira(e.target.value)}
          aria-label="Filter by Kira"
          className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm"
        >
          <option value="">Kira: any</option>
          <option value="on">Kira on</option>
          <option value="off">Kira off</option>
        </select>
        <InfoTip text="Filters apply to the list immediately. Search matches the studio name or email." />
      </div>

      {error ? <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p> : null}

      {loading && studios.length === 0 ? (
        <TableSkeleton />
      ) : (
        <div className="overflow-x-auto rounded-[20px] border-2 border-border bg-card shadow-sm">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Studio</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Kira</th>
                <th className="px-5 py-3 font-medium">Locations</th>
                <th className="px-5 py-3 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    SMS used
                    <InfoTip
                      side="top"
                      text="Outbound SMS used this cycle versus the included allowance. Blank means usage has not been entered yet."
                    />
                  </span>
                </th>
                <th className="px-5 py-3 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    Est. cycle
                    <InfoTip
                      side="top"
                      text="What this studio would owe this cycle at current V1 prices. Not collected until checkout is on."
                    />
                  </span>
                </th>
                <th className="px-5 py-3 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              {studios.map((studio) => {
                const place = placeLine(studio)
                const trialEnds = formatDate(studio.subscription?.trialEndsAt)
                const joined = formatDate(studio.createdAt)
                return (
                  <tr
                    key={studio._id}
                    data-studio-id={studio._id}
                    role="link"
                    tabIndex={0}
                    onClick={() => openStudio(studio._id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openStudio(studio._id)
                      }
                    }}
                    className="cursor-pointer border-b border-border/70 last:border-0 hover:bg-muted/40 focus-visible:bg-muted/50 focus-visible:outline-none"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-[#FBEEF4] text-[var(--studio-primary)]">
                          <Building2 className="h-4 w-4" aria-hidden />
                        </span>
                        <div className="min-w-0 space-y-1">
                          <p className="font-semibold capitalize text-[var(--studio-primary)]">{studio.name}</p>
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Mail className="h-3 w-3 shrink-0" aria-hidden />
                            <span className="truncate">{studio.email || '—'}</span>
                          </p>
                          {studio.phone ? (
                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Phone className="h-3 w-3 shrink-0" aria-hidden />
                              <span className="truncate">{studio.phone}</span>
                            </p>
                          ) : null}
                          {place ? (
                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                              <span className="truncate">{place}</span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="space-y-1">
                        <StatusPill status={studio.subscription?.status} />
                        {trialEnds ? (
                          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <CalendarDays className="h-3 w-3 shrink-0" aria-hidden />
                            Trial ends {trialEnds}
                          </p>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {studio.subscription?.kiraEnabled ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-gold)]">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden /> On
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Off</span>
                      )}
                    </td>
                    <td className="px-5 py-4 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                        {studio.locationCount}
                      </span>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                        {smsLabel(studio)}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-medium tabular-nums">
                      {formatMoney(studio.invoicePreview?.total ?? 0, { cents: true })}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-between gap-2 text-muted-foreground">
                        <span>{joined || '—'}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--studio-primary)]" aria-hidden />
                      </div>
                    </td>
                  </tr>
                )
              })}
              {!loading && studios.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-muted-foreground">
                    <SearchX className="mx-auto mb-2 h-6 w-6" aria-hidden />
                    No studios match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
