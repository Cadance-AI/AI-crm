'use client'

import DonutChart from '@/components/dashboard/widgets/DonutChart'
import { SectionLabel } from '@/components/dashboard/widgets/shared'
import { RankedBarList } from '@/components/owner-dashboard/widgets/shared'
import { formatMoney } from '@/app/settings/billing/components/billingData'
import InfoTip from './InfoTip'
import { ownerCardClass } from './Skeletons'

function Empty({ message }) {
  return <p className="mt-8 text-sm text-muted-foreground">{message}</p>
}

export default function OverviewCharts({ counts, studios }) {
  const planMix = [
    { name: 'Trial', value: counts.trial || 0 },
    { name: 'Active', value: counts.active || 0 },
    { name: 'Paused', value: counts.paused || 0 },
    { name: 'Canceled', value: counts.canceled || 0 },
  ].filter((row) => row.value > 0)

  const byStudio = (studios || [])
    .map((studio) => ({
      label: String(studio.name || 'Studio').replace(/\b\w/g, (c) => c.toUpperCase()),
      value: studio.invoicePreview?.total || 0,
    }))
    .sort((a, b) => b.value - a.value)

  const sum = (id) =>
    (studios || []).reduce(
      (total, studio) =>
        total + ((studio.invoicePreview?.lines || []).find((line) => line.id === id)?.amount || 0),
      0,
    )
  const revenueMix = [
    { name: 'Core', value: sum('core') },
    { name: 'Kira', value: sum('kira') },
    { name: 'SMS overage', value: sum('sms-overage') },
  ].filter((row) => row.value > 0)
  const cycleTotal = revenueMix.reduce((total, row) => total + row.value, 0)

  return (
    <div className="space-y-[18px]">
      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2 [&>*]:min-w-0">
        <section className={ownerCardClass}>
          <div className="flex items-center justify-between gap-2">
            <SectionLabel>Estimated cycle by studio</SectionLabel>
            <InfoTip text="Each studio’s estimated Core, Kira, and SMS overage for this cycle. Same math as the invoice preview. Nothing is charged." />
          </div>
          {byStudio.length === 0 ? (
            <Empty message="No studios yet." />
          ) : (
            <div className="mt-4">
              <RankedBarList
                rows={byStudio}
                valueFormatter={(v) => formatMoney(v, { cents: true })}
              />
            </div>
          )}
        </section>

        <section className={ownerCardClass}>
          <div className="flex items-center justify-between gap-2">
            <SectionLabel>Plan mix</SectionLabel>
            <InfoTip text="How studios are split across trial, active, paused, and canceled. A slice only appears when at least one studio is in that status." />
          </div>
          {planMix.length === 0 ? (
            <Empty message="No studios yet." />
          ) : (
            <div className="mt-3">
              <DonutChart
                data={planMix}
                centerLabel="Studios"
                centerValue={counts.total ?? 0}
                height={190}
                valueFormatter={(v) => `${v} studio${v === 1 ? '' : 's'}`}
              />
            </div>
          )}
        </section>
      </div>

      <section className={ownerCardClass}>
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>Where the cycle total comes from</SectionLabel>
          <InfoTip text="Core, Kira, and SMS overage added up across all studios for this cycle. It is a preview, not money collected." />
        </div>
        {revenueMix.length === 0 ? (
          <Empty message="No estimated charges yet." />
        ) : (
          <div className="mt-3">
            <DonutChart
              data={revenueMix}
              centerLabel="Est. total"
              centerValue={formatMoney(cycleTotal)}
              height={190}
              valueFormatter={(v) => formatMoney(v, { cents: true })}
            />
          </div>
        )}
      </section>
    </div>
  )
}
