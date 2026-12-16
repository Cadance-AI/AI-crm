'use client'

import { useEffect, useState } from 'react'
import { Gauge, Layers, MessageSquare, PhoneCall, Sparkles } from 'lucide-react'
import { ownerApi } from '@/lib/ownerApi'
import { formatMoney } from '@/app/settings/billing/components/billingData'
import InfoTip, { PageHeading } from '../components/InfoTip'
import { CatalogSkeleton, ownerCardClass } from '../components/Skeletons'

const titleClass = 'text-base font-bold uppercase tracking-[0.02em] text-[var(--studio-primary)]'

function IconTile({ icon: Icon }) {
  return (
    <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-[#FBEEF4] text-[var(--studio-primary)]">
      <Icon className="h-4 w-4" aria-hidden />
    </span>
  )
}

export default function OwnerCatalogPage() {
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    ownerApi.get('/api/owner/catalog').then((res) => {
      if (!res.success) {
        setError(res.error || 'Failed to load catalog')
        return
      }
      setCatalog(res.data)
    })
  }, [])

  if (error) return <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
  if (!catalog) return <CatalogSkeleton />

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Products"
        title="Catalog"
        hint="What every studio is priced against in V1. Prices are fixed here. Change a studio’s Kira or status from Studios."
        info="This page is read-only. It matches the invoice preview on each studio and the Account & Billing screen studios see."
      />

      <div className="grid gap-6 md:grid-cols-2">
        {[catalog.core, catalog.kira].map((item) => {
          const kira = item.id === 'kira'
          return (
            <section key={item.id} className={ownerCardClass}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <IconTile icon={kira ? Sparkles : Layers} />
                  <h3 className={titleClass}>{item.name}</h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                    kira
                      ? 'bg-[#fbf6ea] text-[#8a6a22]'
                      : 'bg-[var(--studio-primary-light)] text-[var(--studio-primary)]'
                  }`}
                >
                  {item.kind === 'add_on' ? 'Add-on' : 'Subscription'}
                </span>
              </div>
              <p className="mt-4 text-3xl font-bold text-foreground">
                {formatMoney(item.pricePerLocation)}
                <span className="ml-1 text-sm font-medium text-muted-foreground">/ location</span>
              </p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.description}</p>
              <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-4 py-3">
                <p className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                  <MessageSquare className="h-4 w-4 text-[var(--studio-primary)]" aria-hidden />
                  {(item.outboundSmsIncluded || 0).toLocaleString()} outbound SMS included
                </p>
                <InfoTip
                  side="top"
                  text={
                    kira
                      ? 'Added on top of Core. A studio with both gets 4,000 outbound SMS per location each cycle.'
                      : 'Included with every studio on Core, even while they are on trial.'
                  }
                />
              </div>
            </section>
          )
        })}
      </div>

      <section className={ownerCardClass}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <IconTile icon={Gauge} />
            <h3 className={titleClass}>Usage rates</h3>
          </div>
          <InfoTip text="Overage is calculated only after a studio’s SMS allowance is used up. Call minutes are shown to the studio but never added to the total in V1." />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden /> SMS overage
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              {formatMoney(catalog.smsOverageRate, { cents: true })}
              <span className="ml-1 text-sm font-medium text-muted-foreground">/ segment</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <PhoneCall className="h-3.5 w-3.5" aria-hidden /> Call minutes
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              $0<span className="ml-1 text-sm font-medium text-muted-foreground">tracked only</span>
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
