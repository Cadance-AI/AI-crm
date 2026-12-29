'use client'

import Link from 'next/link'
import DonutChart from '@/components/dashboard/widgets/DonutChart'
import { SectionLabel } from '@/components/dashboard/widgets/shared'
import { RankedBarList } from '@/components/owner-dashboard/widgets/shared'
import { formatMoney } from '@/app/settings/billing/components/billingData'
import InfoTip from './InfoTip'
import { ownerCardClass } from './Skeletons'

function Empty({ message }) {
  return <p className="mt-8 text-sm text-muted-foreground">{message}</p>
}

const TOP_ORGANISATIONS = 5

function titleCase(value) {
  return String(value || '').replace(/\b\w/g, (c) => c.toUpperCase())
}

export default function OverviewCharts({ counts, studios, studioPlans = [] }) {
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
  const topByEstimate = byStudio.slice(0, TOP_ORGANISATIONS)

  const subscriptionMix = [
    { name: 'Trial', value: studioPlans.filter((studio) => studio.subscription === 'trial').length },
    { name: 'Core only', value: studioPlans.filter((studio) => studio.subscription === 'core').length },
    { name: 'Core + Kira', value: studioPlans.filter((studio) => studio.subscription === 'core_kira').length },
    { name: 'No subscription', value: studioPlans.filter((studio) => studio.subscription === 'none').length },
    { name: 'Ended', value: studioPlans.filter((studio) => studio.subscription === 'ended').length },
  ].filter((row) => row.value > 0)

  const usageRows = (studios || [])
    .map((organisation) => ({
      label: titleCase(organisation.name || 'Organisation'),
      value: Number(organisation.usage?.outboundSmsSegments || 0),
      sublabel: `Allowance ${Number(organisation.usage?.allowance || 0).toLocaleString()}`,
    }))
    .sort((a, b) => b.value - a.value)
  const topUsage = usageRows.slice(0, TOP_ORGANISATIONS)

  const callRows = (studios || [])
    .map((organisation) => ({
      label: titleCase(organisation.name || 'Organisation'),
      value: Number(organisation.usage?.connectedCallMinutes || 0),
      sublabel: `${Number(organisation.usage?.callCount || 0)} ${Number(organisation.usage?.callCount || 0) === 1 ? 'call' : 'calls'}`,
    }))
    .sort((a, b) => b.value - a.value)
  const topCalls = callRows.slice(0, TOP_ORGANISATIONS)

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
            <SectionLabel>Estimated cycle by organisation</SectionLabel>
            <div className="flex items-center gap-2">
              {byStudio.length > TOP_ORGANISATIONS ? (
                <Link href="/owner/studios" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                  Top {TOP_ORGANISATIONS} of {byStudio.length} · View all →
                </Link>
              ) : null}
              <InfoTip text="The organisations with the highest estimated Core, Kira, and SMS overage for this cycle, based on the subscription of each of their studios. Same math as the invoice preview. Nothing is charged." />
            </div>
          </div>
          {byStudio.length === 0 ? (
            <Empty message="No organisations yet." />
          ) : (
            <div className="mt-4">
              <RankedBarList
                rows={topByEstimate}
                labelWidth="170px"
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
                centerLabel="Organisations"
                centerValue={counts.total ?? 0}
                height={190}
                valueFormatter={(v) => `${v} organisation${v === 1 ? '' : 's'}`}
              />
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2 [&>*]:min-w-0">
        <section className={ownerCardClass}>
          <div className="flex items-center justify-between gap-2">
            <SectionLabel>Studio subscriptions</SectionLabel>
            <InfoTip text="How the studios across all organisations are split by subscription: trial, Core only, Core + Kira, and no subscription." />
          </div>
          {subscriptionMix.length === 0 ? (
            <Empty message="No studios yet." />
          ) : (
            <div className="mt-3">
              <DonutChart
                data={subscriptionMix}
                centerLabel="Studios"
                centerValue={studioPlans.length}
                height={190}
                valueFormatter={(v) => `${v} studio${v === 1 ? '' : 's'}`}
              />
            </div>
          )}
        </section>

        <section className={ownerCardClass}>
          <div className="flex items-center justify-between gap-2">
            <SectionLabel>Outbound SMS usage</SectionLabel>
            <div className="flex items-center gap-2">
              {usageRows.length > TOP_ORGANISATIONS ? (
                <Link href="/owner/studios" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                  Top {TOP_ORGANISATIONS} of {usageRows.length} · View all →
                </Link>
              ) : null}
              <InfoTip text="Outbound SMS segments used this cycle by the organisations with the most usage, against each organisation’s allowance." />
            </div>
          </div>
          {topUsage.length === 0 ? (
            <Empty message="No organisations yet." />
          ) : (
            <div className="mt-4">
              <RankedBarList rows={topUsage} labelWidth="170px" valueFormatter={(v) => Number(v).toLocaleString()} />
            </div>
          )}
        </section>

        <section className={ownerCardClass}>
          <div className="flex items-center justify-between gap-2">
            <SectionLabel>Call minutes</SectionLabel>
            <div className="flex items-center gap-2">
              {callRows.length > TOP_ORGANISATIONS ? (
                <Link href="/owner/studios" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                  Top {TOP_ORGANISATIONS} of {callRows.length} · View all →
                </Link>
              ) : null}
              <InfoTip text="Connected call minutes this cycle for the organisations with the most call time." />
            </div>
          </div>
          {topCalls.length === 0 ? (
            <Empty message="No organisations yet." />
          ) : (
            <div className="mt-4">
              <RankedBarList
                rows={topCalls}
                labelWidth="170px"
                valueFormatter={(v) => `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })} min`}
              />
            </div>
          )}
        </section>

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
    </div>
  )
}
