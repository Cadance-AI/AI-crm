'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Fragment } from 'react'
import {
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  Receipt,
  Search,
  SearchX,
  Sparkles,
  Users,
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
  if (studio.subscription?.status === 'trial' && studio.subscription?.trialMode === 'demo') return 'Locked'
  const used = studio.usage ? studio.usage.outboundSmsSegments : studio.subscription?.outboundSmsUsed
  const allowance = studio.usage?.allowance ?? studio.smsAllowance
  if (used == null && allowance == null) return '—'
  if (used == null) return `— / ${(allowance || 0).toLocaleString()}`
  return `${Number(used).toLocaleString()} / ${(allowance || 0).toLocaleString()}`
}

function titleCase(value) {
  if (!value) return ''
  return String(value).replace(/\b\w/g, (c) => c.toUpperCase())
}

function number(value) {
  return Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
}

function kiraLabel(studio) {
  const studios = studio.studios || []
  if (!studios.length) return studio.subscription?.kiraEnabled ? 'On' : 'Off'
  const withKira = studios.filter((item) => item.kiraEnabled).length
  const plans = new Set(studios.map((item) => item.subscription).filter(Boolean))
  if (withKira === 0) return 'Off'
  if (withKira === studios.length && plans.size <= 1) return 'On'
  return `${withKira} of ${studios.length} studios`
}

function renewalLabel(studio) {
  const term = studio
  if (term.termStatus === 'trial' && term.renewsAt) return `Trial ends ${formatDate(term.renewsAt)}`
  if (term.termStatus === 'cancel_at_period_end') return `Ends ${formatDate(term.currentPeriodEnd) || '—'}`
  if (term.subscription === 'none') return '—'
  return formatDate(term.renewsAt) || '—'
}

function SummaryItem({ icon: Icon, label, value, detail }) {
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
      {detail ? <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p> : null}
    </div>
  )
}

function OrganisationStudios({ organisation, onOpen }) {
  const studios = organisation.studios || []
  const usage = organisation.usage || {}
  const invoices = organisation.invoices || {}
  const staff = organisation.staff || {}
  const summary = organisation.studioSummary || {}
  const subscription = organisation.subscription || {}
  const renewal = subscription.status === 'trial'
    ? subscription.trialEndsAt
    : subscription.nextRenewalAt

  return (
    <div className="space-y-4 bg-muted/30 px-5 py-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryItem
          icon={Building2}
          label="Studios"
          value={`${summary.total ?? studios.length} studio${(summary.total ?? studios.length) === 1 ? '' : 's'}`}
          detail={
            subscription.status === 'trial'
              ? 'On trial'
              : `${summary.subscribed || 0} subscribed · ${summary.withKira || 0} with Kira · ${summary.withoutSubscription || 0} without subscription`
          }
        />
        <SummaryItem
          icon={MessageSquare}
          label="Outbound SMS"
          value={subscription.status === 'trial' && subscription.trialMode === 'demo'
            ? 'Locked during trial'
            : `${number(usage.outboundSmsSegments)} / ${number(usage.allowance)}`}
          detail={`Inbound ${number(usage.inboundSmsSegments)} · Overage ${number(usage.overageSegments)} (${formatMoney(usage.overageAmount || 0, { cents: true })})`}
        />
        <SummaryItem
          icon={PhoneCall}
          label="Calls"
          value={`${number(usage.callCount)} call${Number(usage.callCount) === 1 ? '' : 's'} · ${number(usage.connectedCallMinutes)} min`}
          detail={subscription.status === 'trial' && subscription.trialMode === 'demo'
            ? 'Demo only. See Signups for Try Kira usage'
            : `AI call minutes ${number(usage.aiConnectedCallMinutes)}${usage.trialAiCallMinutes != null ? ` of ${usage.trialAiCallMinutes} trial minutes` : ''}`}
        />
        <SummaryItem
          icon={Receipt}
          label="Invoices"
          value={`${number(invoices.count)} · ${formatMoney(invoices.total || 0, { cents: true })}`}
          detail={`${number(invoices.unpaid)} unpaid${invoices.credits ? ` · ${invoices.credits} credit${invoices.credits === 1 ? '' : 's'} (${formatMoney(invoices.creditTotal || 0, { cents: true })})` : ''}`}
        />
        <SummaryItem
          icon={CalendarDays}
          label={subscription.status === 'trial' ? 'Trial ends' : 'Next renewal'}
          value={formatDate(renewal) || '—'}
          detail={`Usage cycle ${formatDate(usage.cycleStart) || '—'} – ${formatDate(usage.cycleEnd) || '—'} · ${titleCase(subscription.billingInterval || 'monthly')}`}
        />
        <SummaryItem
          icon={Users}
          label="Staff"
          value={`${number(staff.total)} total`}
          detail={`${number(staff.active)} active · ${number(staff.invited)} invited · ${number(staff.inactive)} inactive`}
        />
        <SummaryItem
          icon={MessageSquare}
          label="MMS"
          value={`${number(usage.outboundMmsMessages)} outbound`}
          detail={`${number(usage.inboundMmsMessages)} inbound`}
        />
        <SummaryItem
          icon={MapPin}
          label="Unassigned usage"
          value={`${number(usage.unassignedOutboundSmsSegments)} outbound SMS`}
          detail={`${number(usage.unassignedCallMinutes)} call minutes`}
        />
      </div>

      {usage.alerts?.length ? (
        <div className="space-y-1">
          {usage.alerts.map((alert) => (
            <p key={alert.id} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {alert.message}
            </p>
          ))}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Studio</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Subscription</th>
              <th className="px-4 py-2.5 font-medium">Outbound SMS</th>
              <th className="px-4 py-2.5 font-medium">Inbound SMS</th>
              <th className="px-4 py-2.5 font-medium">Calls</th>
              <th className="px-4 py-2.5 font-medium">Call minutes</th>
              <th className="px-4 py-2.5 font-medium">Started</th>
              <th className="px-4 py-2.5 font-medium">Renews</th>
              <th className="px-4 py-2.5 font-medium">Charge</th>
            </tr>
          </thead>
          <tbody>
            {studios.map((studio) => {
              const place = [studio.city, studio.state].filter(Boolean).map(titleCase).join(', ')
              return (
                <tr key={String(studio._id)} className="border-b border-border/70 last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium capitalize text-foreground">{studio.name}</p>
                    {place ? <p className="text-xs text-muted-foreground">{place}</p> : null}
                    {studio.phoneNumber ? <p className="text-xs text-muted-foreground">{studio.phoneNumber}</p> : null}
                  </td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">{studio.removed ? 'removed' : studio.status || 'active'}</td>
                  <td className="px-4 py-3 font-medium text-foreground">{studio.subscriptionLabel || '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{number(studio.outboundSmsSegments)}</td>
                  <td className="px-4 py-3 tabular-nums">{number(studio.inboundSmsSegments)}</td>
                  <td className="px-4 py-3 tabular-nums">{number(studio.callCount)}</td>
                  <td className="px-4 py-3 tabular-nums">{number(studio.connectedCallMinutes)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(studio.startedAt) || '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{renewalLabel(studio)}</td>
                  <td className="px-4 py-3 font-medium tabular-nums">{formatMoney(studio.charge?.total || 0, { cents: true })}</td>
                </tr>
              )
            })}
            {studios.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-6 text-center text-muted-foreground">
                  This organisation has no studios.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={() => onOpen(organisation._id)}
        className="inline-flex items-center gap-1 text-sm font-medium text-[var(--studio-primary)] hover:underline"
      >
        Open organisation details
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}

export default function OwnerStudiosPage() {
  const router = useRouter()
  const [studios, setStudios] = useState([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [kira, setKira] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(() => new Set())

  const toggleExpanded = (id) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(String(id))) next.delete(String(id))
      else next.add(String(id))
      return next
    })
  }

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
        title="Organisations"
        hint="Expand an organisation to see its studios, each studio’s subscription, and its usage. Click an organisation for full details, plan controls, and the estimated invoice."
        info="Estimated cycle uses the subscription of each studio: Core and Kira, plus SMS overage if any. It is a preview, not a charge."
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
            placeholder="Search organisation, email, or studio"
            aria-label="Search organisations and studios"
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
        <InfoTip text="Filters apply to the list immediately. Search matches the organisation name, email, or the name of one of its studios." />
        <button
          type="button"
          onClick={() => {
            const allOpen = studios.length > 0 && studios.every((studio) => expanded.has(String(studio._id)))
            setExpanded(allOpen ? new Set() : new Set(studios.map((studio) => String(studio._id))))
          }}
          className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-[var(--studio-primary)]"
        >
          {studios.length > 0 && studios.every((studio) => expanded.has(String(studio._id))) ? 'Collapse all studios' : 'Show all studios'}
        </button>
      </div>

      {error ? <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p> : null}

      {loading && studios.length === 0 ? (
        <TableSkeleton />
      ) : (
        <div className="overflow-x-auto rounded-[20px] border-2 border-border bg-card shadow-sm">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Organisation</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Kira</th>
                <th className="px-5 py-3 font-medium">Studios</th>
                <th className="px-5 py-3 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    SMS used
                    <InfoTip
                      side="top"
                      text="Outbound SMS used this cycle versus the included allowance. Blank means usage has not been entered yet."
                    />
                  </span>
                </th>
                <th className="px-5 py-3 font-medium">Call minutes</th>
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
                const trialEnds = studio.subscription?.status === 'trial' ? formatDate(studio.subscription?.trialEndsAt) : null
                const joined = formatDate(studio.createdAt)
                const isOpen = expanded.has(String(studio._id))
                return (
                  <Fragment key={studio._id}>
                  <tr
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
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? 'Hide' : 'Show'} studios of ${studio.name}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            toggleExpanded(studio._id)
                          }}
                          onKeyDown={(event) => event.stopPropagation()}
                          className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--studio-primary)] hover:bg-[#FBEEF4]"
                        >
                          {isOpen ? <ChevronDown className="h-4 w-4" aria-hidden /> : <ChevronRight className="h-4 w-4" aria-hidden />}
                        </button>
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
                      {kiraLabel(studio) === 'Off' ? (
                        <span className="text-muted-foreground">Off</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--brand-gold)]">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden /> {kiraLabel(studio)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 tabular-nums">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          toggleExpanded(studio._id)
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                        className="inline-flex items-center gap-1.5 font-medium text-[var(--studio-primary)] hover:underline"
                        aria-expanded={isOpen}
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden />
                        {studio.locationCount}
                        <span className="text-xs font-normal">{isOpen ? 'Hide' : 'View'}</span>
                      </button>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                        {smsLabel(studio)}
                      </span>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <PhoneCall className="h-3.5 w-3.5" aria-hidden />
                        {studio.usage ? number(studio.usage.connectedCallMinutes) : '—'}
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
                  {isOpen ? (
                    <tr className="border-b border-border/70">
                      <td colSpan={8} className="p-0">
                        <OrganisationStudios organisation={studio} onOpen={openStudio} />
                      </td>
                    </tr>
                  ) : null}
                  </Fragment>
                )
              })}
              {!loading && studios.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-muted-foreground">
                    <SearchX className="mx-auto mb-2 h-6 w-6" aria-hidden />
                    No organisations match these filters.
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
