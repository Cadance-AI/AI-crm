'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  PauseCircle,
  PhoneCall,
  Receipt,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react'
import { SectionLabel } from '@/components/dashboard/widgets/shared'
import { ownerApi } from '@/lib/ownerApi'
import { formatMoney } from '@/app/settings/billing/components/billingData'
import InfoTip, { PageHeading } from './components/InfoTip'
import OverviewCharts from './components/OverviewCharts'
import { OverviewSkeleton, ownerCardClass } from './components/Skeletons'

const CHIPS = {
  neutral: 'bg-muted text-muted-foreground',
  good: 'bg-success/10 text-success',
  bad: 'bg-destructive/10 text-destructive',
  gold: 'bg-[#fbf6ea] text-[#8a6a22]',
}

function Stat({ label, value, total, note, info, chip = 'neutral', icon: Icon }) {
  const share = total > 0 ? Math.round((Number(value) / total) * 100) : null

  return (
    <article className="group rounded-[20px] border border-border bg-card p-5 text-card-foreground shadow-sm transition-[box-shadow,border-color] hover:border-[color-mix(in_srgb,var(--studio-primary)_28%,hsl(var(--border)))] hover:shadow-md">
      <div className="flex items-center gap-2.5">
        <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-[#FBEEF4] text-[var(--studio-primary)] dark:bg-[color-mix(in_srgb,var(--studio-primary)_18%,transparent)]">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
        <span className="ml-auto">
          <InfoTip text={info} />
        </span>
      </div>
      <p className="my-3 text-[30px] font-bold leading-none tabular-nums text-foreground">{value}</p>
      <div className="flex flex-wrap gap-1.5">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${CHIPS[chip]}`}
        >
          {share != null ? `${share}% of organisations` : note}
        </span>
      </div>
    </article>
  )
}

export default function OwnerOverviewPage() {
  const [data, setData] = useState(null)
  const [studios, setStudios] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([ownerApi.get('/api/owner/overview'), ownerApi.get('/api/owner/studios')]).then(
      ([overviewRes, studiosRes]) => {
        if (!overviewRes.success) {
          setError(overviewRes.error || 'Failed to load overview')
          return
        }
        setData(overviewRes.data)
        if (studiosRes.success) setStudios(studiosRes.data || [])
      },
    )
  }, [])

  if (error) return <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
  if (!data) return <OverviewSkeleton />

  const s = data.studios || {}
  const core = data.catalog?.core
  const kira = data.catalog?.kira
  const total = s.total ?? 0
  const cardCheckout = Boolean(data.cardCheckout)

  const allStudios = studios.flatMap((organisation) =>
    (organisation.studios || []).filter((studio) => !studio.removed).map((studio) => ({ ...studio, organisation })),
  )
  const studioCount = studios.reduce((sum, organisation) => sum + Number(organisation.locationCount || 0), 0)
  const countPlan = (plan) => allStudios.filter((studio) => studio.subscription === plan).length
  const sumUsage = (field) => studios.reduce((sum, organisation) => sum + Number(organisation.usage?.[field] || 0), 0)
  const invoiceCount = studios.reduce((sum, organisation) => sum + Number(organisation.invoices?.count || 0), 0)
  const invoiceTotal = studios.reduce((sum, organisation) => sum + Number(organisation.invoices?.total || 0), 0)
  const staffTotal = studios.reduce((sum, organisation) => sum + Number(organisation.staff?.total || 0), 0)
  const paidEstimate = studios
    .filter((organisation) => organisation.subscription?.status !== 'trial')
    .reduce((sum, organisation) => sum + Number(organisation.invoicePreview?.total || 0), 0)
  const number = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })

  return (
    <div className="space-y-[18px]">
      <PageHeading
        eyebrow="Cadance Billing V1"
        title="Overview"
        hint={`A snapshot of every organisation and its studios. ${cardCheckout ? 'Card checkout is on.' : 'Card checkout is off.'} You set plan state here and organisations see it in Account & Billing.`}
        info="Counts come from each organisation’s Cadance subscription. New organisations start on a trial and can choose their own plan."
      />

      <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Organisations"
          value={total}
          note="On the platform"
          icon={Building2}
          info="Organisations in Cadance. Each one is a dance studio that can have its own Core plan."
        />
        <Stat
          label="Trial"
          value={s.trial ?? 0}
          total={total}
          icon={Clock}
          info="Studios still evaluating. They are not billed yet. Set a trial end date on the studio page when you want a cutoff."
        />
        <Stat
          label="Active"
          value={s.active ?? 0}
          total={total}
          chip="good"
          icon={CheckCircle2}
          info={cardCheckout
            ? 'Organisations on a paid plan. They pay their Cadance invoices by card in Account & Billing.'
            : 'Organisations marked as live on Core. Card checkout is off, so no card is charged.'}
        />
        <Stat
          label="Paused"
          value={s.paused ?? 0}
          total={total}
          icon={PauseCircle}
          info="Temporarily held. The studio stays in the system, but you are treating the plan as not in use."
        />
        <Stat
          label="Canceled"
          value={s.canceled ?? 0}
          total={total}
          chip={(s.canceled ?? 0) > 0 ? 'bad' : 'neutral'}
          icon={XCircle}
          info="Plan ended. The studio record remains so you can turn it back on later."
        />
        <Stat
          label="Kira on"
          value={s.kira ?? 0}
          total={total}
          chip="gold"
          icon={Sparkles}
          info={`Studios with the Kira add-on. That adds ${formatMoney(kira?.pricePerLocation ?? 299)} per location and ${(kira?.outboundSmsIncluded ?? 1000).toLocaleString()} extra outbound SMS each cycle.`}
        />
      </div>

      <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Studios"
          value={studioCount}
          note={`${countPlan('core')} Core only · ${countPlan('core_kira')} Core + Kira`}
          icon={MapPin}
          info="Studios across all organisations. The breakdown shows each studio’s subscription."
        />
        <Stat
          label="Studios on trial"
          value={countPlan('trial')}
          note={`${countPlan('none')} studio${countPlan('none') === 1 ? '' : 's'} without subscription`}
          icon={Clock}
          info="Studios whose organisation is on trial, and studios that have no subscription."
        />
        <Stat
          label="Outbound SMS"
          value={`${number(sumUsage('outboundSmsSegments'))} / ${number(sumUsage('allowance'))}`}
          note={`Inbound ${number(sumUsage('inboundSmsSegments'))} · Overage ${number(sumUsage('overageSegments'))}`}
          icon={MessageSquare}
          info="Outbound SMS segments used this cycle across all organisations, against their combined allowance."
        />
        <Stat
          label="Calls"
          value={`${number(sumUsage('callCount'))} · ${number(sumUsage('connectedCallMinutes'))} min`}
          note={`AI call minutes ${number(sumUsage('aiConnectedCallMinutes'))}`}
          icon={PhoneCall}
          info="Calls and connected call minutes recorded this cycle across all organisations. Voice is $0."
        />
        <Stat
          label="Invoices"
          value={formatMoney(invoiceTotal, { cents: true })}
          note={`${number(invoiceCount)} issued · Paid estimate ${formatMoney(paidEstimate, { cents: true })}`}
          icon={Receipt}
          info="Total of issued Cadance invoices, including credits. The paid estimate is the estimated cycle for organisations that are not on trial."
        />
        <Stat
          label="Staff"
          value={staffTotal}
          note="Across all organisations"
          icon={Users}
          info="Users across all organisations, including active, invited, and inactive users."
        />
      </div>

      <OverviewCharts counts={s} studios={studios} studioPlans={allStudios} />

      <section className={ownerCardClass}>
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>V1 catalog</SectionLabel>
          <Link href="/owner/catalog" className="text-xs font-medium text-muted-foreground hover:text-foreground">
            Edit catalog →
          </Link>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Prices are per location. SMS overage only applies after the included allowance.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Core</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{formatMoney(core?.pricePerLocation ?? 399)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {(core?.outboundSmsIncluded ?? 3000).toLocaleString()} SMS / location
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--brand-gold)]">Kira</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{formatMoney(kira?.pricePerLocation ?? 299)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              +{(kira?.outboundSmsIncluded ?? 1000).toLocaleString()} SMS / location
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">SMS overage</p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              {formatMoney(data.catalog?.smsOverageRate ?? 0.03, { cents: true })}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Per extra segment. Voice is $0 in V1.</p>
          </div>
        </div>
      </section>
    </div>
  )
}
