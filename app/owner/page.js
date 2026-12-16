'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Building2, CheckCircle2, Clock, PauseCircle, Sparkles, XCircle } from 'lucide-react'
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
          {share != null ? `${share}% of studios` : note}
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

  return (
    <div className="space-y-[18px]">
      <PageHeading
        eyebrow="Cadance Billing V1"
        title="Overview"
        hint="A snapshot of every studio on the platform. Checkout is off. You set plan state here and studios see it in Account & Billing."
        info="Counts come from each organisation’s Cadance subscription. New studios start on trial with Kira off until you change them."
      />

      <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Studios"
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
          info="Studios you have marked as live on Core. This does not charge a card. Live checkout is still off."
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
          info="Studios with the Kira add-on. That adds $299 per location and 1,000 extra outbound SMS each cycle."
        />
      </div>

      <OverviewCharts counts={s} studios={studios} />

      <section className={ownerCardClass}>
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>V1 catalog</SectionLabel>
          <Link href="/owner/catalog" className="text-xs font-medium text-muted-foreground hover:text-foreground">
            View catalog →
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
