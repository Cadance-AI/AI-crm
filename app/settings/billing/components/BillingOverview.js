'use client'

import DonutChart from '@/components/dashboard/widgets/DonutChart'
import { RankedBarList } from '@/components/owner-dashboard/widgets/shared'
import { displayName, nameCaseClass } from '@/lib/displayName'
import { formatMoney } from './billingData'
import { formatBillingDate, usagePeriodText } from './overviewData'
import LocationSubscriptionCards from './LocationSubscriptionCards'
import UsageMeter from './UsageMeter'
import { AlertList } from './UsageByLocation'
import { cardLabel } from './PaymentMethods'
import { daysLeft } from './usageDetails'
import { Bone, CardSkeleton, FiguresSkeleton, InvoiceTotalSkeleton, LocationCardsSkeleton, MeterSkeleton } from './BillingSkeletons'

const MAX_LOCATION_CARDS = 6
const MAX_BARS = 5

const number = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
const cardClass = 'min-w-0 rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm'
const outlineButton =
  'h-9 rounded-full border border-[#cbd6e2] bg-white px-4 text-sm font-medium text-[#33475b] hover:bg-[#f5f8fa]'

/** A headline value with aligned label and value rows below it. */
function Figure({ label, value, rows, note }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-medium text-[#516f90]">{label}</p>
      <p className="mt-2 text-[28px] font-semibold leading-none tabular-nums text-[#33475b]">{value}</p>
      <dl className="mt-4 divide-y divide-[#eaf0f6] border-t border-[#eaf0f6]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-4 py-2 text-sm">
            <dt className="shrink-0 text-[#516f90]">{row.label}</dt>
            <dd className="min-w-0 text-right font-medium tabular-nums text-[#33475b]">{row.value}</dd>
          </div>
        ))}
      </dl>
      {note ? <p className="mt-1 text-xs text-[#516f90]">{note}</p> : null}
    </div>
  )
}

function SubscriptionFigure({ overview }) {
  return (
    <Figure
      label="Your subscription"
      value={<span className="capitalize">{overview.status}</span>}
      rows={[
        { label: 'Locations', value: overview.locations.length },
        { label: 'Monthly total', value: overview.trial ? 'Free during trial' : formatMoney(overview.monthlyTotal, { cents: true }) },
        { label: 'Per location', value: `Core ${formatMoney(overview.prices?.core)} · Kira ${formatMoney(overview.prices?.kira)}` },
        ...(overview.discountLabel ? [{ label: 'Discount', value: overview.discountLabel }] : []),
      ]}
    />
  )
}

function cardStatus(paymentMethods) {
  if (!paymentMethods) return 'Pay per invoice'
  if (paymentMethods.scope === 'location') {
    const studio = paymentMethods.studios?.[0]
    if (studio?.paidBy === 'studio') return `Auto-pay · ${cardLabel(studio.profile.card)}`
    if (studio?.paidBy === 'organisation') return 'Auto-pay · Organisation card'
    return 'Pay per invoice'
  }
  const profile = paymentMethods.organisation?.profile
  if (profile?.autopay) return `Auto-pay · ${cardLabel(profile.card)}`
  const studios = (paymentMethods.studios || []).filter((studio) => studio.paidBy === 'studio').length
  return studios ? `Auto-pay for ${studios} studio${studios === 1 ? '' : 's'}` : 'Pay per invoice'
}

function PaymentFigure({ overview, cardCheckout, paymentMethods }) {
  const { trial, nextPayment, sms } = overview
  const card = cardCheckout
    ? { label: 'Card payment', value: cardStatus(paymentMethods) }
    : { label: 'Card on file', value: 'None, checkout is off' }
  if (trial) {
    return (
      <Figure
        label="Due during trial"
        value={formatMoney(0, { cents: true })}
        rows={[
          { label: 'After trial', value: `${formatMoney(overview.afterTrial, { cents: true })}/mo` },
          { label: 'SMS overage', value: 'None in trial' },
          card,
        ]}
      />
    )
  }
  return (
    <Figure
      label="Your next payment"
      value={formatMoney(nextPayment.amount, { cents: true })}
      rows={[
        { label: 'Locations renewing', value: nextPayment.at ? nextPayment.locations : 'None' },
        { label: 'SMS overage so far', value: formatMoney(sms.overageAmount, { cents: true }) },
        card,
      ]}
      note={[
        nextPayment.splitDates ? 'Other locations renew on later dates.' : '',
        sms.overageAmount > 0 ? 'Overage is billed after the usage cycle.' : '',
      ].filter(Boolean).join(' ')}
    />
  )
}

function DateFigure({ overview, subscription, usage }) {
  const { timeZone, trial, nextPayment } = overview
  const canceling = !trial && subscription.cancelAtPeriodEnd
  const label = trial ? 'Trial ends' : canceling ? 'Access ends' : 'Next renewal'
  const value = trial ? subscription.trialEndsAt : canceling ? subscription.currentCycleEnd : nextPayment.at
  return (
    <Figure
      label={label}
      value={formatBillingDate(value, timeZone)}
      rows={[
        trial
          ? { label: 'Started', value: formatBillingDate(subscription.trialStartedAt, timeZone) }
          : subscription.kiraCancelAtPeriodEnd
            ? { label: 'Kira ends', value: formatBillingDate(subscription.kiraRenewsAt, timeZone) }
            : { label: 'Kira add-on', value: overview.locations.some((location) => location.plan === 'core_kira') ? 'On' : 'Off' },
        { label: 'Usage period', value: usagePeriodText(usage?.cycle, timeZone) },
        { label: 'Days left', value: (usage?.cycle ? daysLeft(usage.cycle) : null) ?? '—' },
      ]}
    />
  )
}

function LocationBars({ title, rows, valueFormatter, onViewAll }) {
  const top = [...rows].sort((a, b) => b.value - a.value).slice(0, MAX_BARS)
  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#33475b]">{title}</h2>
        <button type="button" onClick={onViewAll} className="text-sm font-medium text-[#0091ae] hover:underline">
          {rows.length > MAX_BARS ? `Top ${MAX_BARS} of ${rows.length} · View all` : 'View details'}
        </button>
      </div>
      <div className="mt-4">
        {top.length === 0 ? (
          <p className="text-sm text-[#516f90]">No locations to show.</p>
        ) : top.every((row) => row.value === 0) ? (
          <p className="text-sm text-[#516f90]">No usage recorded in this period.</p>
        ) : (
          <RankedBarList rows={top} labelWidth="170px" valueFormatter={valueFormatter} />
        )}
      </div>
    </section>
  )
}

function InvoiceCard({ invoices, trial, onView }) {
  const rows = invoices.rows
  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#33475b]">Cadance invoices</h2>
        <button type="button" onClick={onView} className="text-sm font-medium text-[#0091ae] hover:underline">
          View invoices
        </button>
      </div>
      {invoices.loading ? (
        <InvoiceTotalSkeleton />
      ) : invoices.error ? (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{invoices.error}</p>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-[#516f90]">
          {trial ? 'No invoices. Trial periods are not invoiced.' : 'No invoices issued yet.'}
        </p>
      ) : (
        <>
          <p className="mt-4 text-[28px] font-semibold leading-none text-[#33475b]">
            {formatMoney(rows.reduce((sum, row) => sum + Number(row.total || 0), 0), { cents: true })}
          </p>
          <p className="mt-2 text-sm text-[#516f90]">
            {invoices.total > rows.length
              ? `Net total of the latest ${rows.length} of ${invoices.total} documents`
              : `Net total of ${rows.length} document${rows.length === 1 ? '' : 's'}, including credits`}
          </p>
          <p className="mt-1 text-sm text-[#516f90]">Latest: {rows[0].invoiceNumber}</p>
        </>
      )}
    </section>
  )
}

export default function BillingOverview({
  account,
  overview,
  subscription,
  usage,
  invoices,
  loading,
  error,
  usageError,
  familyPayments,
  onNavigate,
  cardCheckout = false,
  paymentMethods = null,
}) {
  const { locations, sms, calls, trial } = overview

  return (
    <>
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
              {loading ? null : (account.name || 'S').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              {loading ? (
                <Bone className="mb-1.5 h-5 w-44" />
              ) : (
                <h2 className={`text-xl font-semibold leading-tight text-[#33475b] ${nameCaseClass(account.name)}`}>{account.name}</h2>
              )}
              <p className="mt-0.5 break-words text-sm text-[#516f90]">
                {[account.contact, account.email].filter(Boolean).join(' · ') || '—'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('plans')} className={outlineButton}>
              Manage subscriptions
            </button>
            {overview.locations.length > 1 ? (
              <button type="button" onClick={() => onNavigate('locations')} className={outlineButton}>
                Manage locations
              </button>
            ) : null}
            <button
              type="button"
              disabled
              title={cardCheckout ? 'Plan changes are handled by the Cadance team' : 'Live Cadance checkout is off in V1'}
              className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Talk to Sales
            </button>
          </div>
        </div>

        {loading ? (
          <FiguresSkeleton />
        ) : error ? (
          <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <SubscriptionFigure overview={overview} />
            <PaymentFigure overview={overview} cardCheckout={cardCheckout} paymentMethods={paymentMethods} />
            <DateFigure overview={overview} subscription={subscription} usage={usage} />
          </div>
        )}
        <div className="mt-4 border-t border-[#eaf0f6] pt-4 text-sm text-[#516f90]">{familyPayments}</div>
      </section>

      {paymentMethods?.failures?.length ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <span>
            {paymentMethods.failures.length === 1
              ? 'An automatic payment failed.'
              : `${paymentMethods.failures.length} automatic payments failed.`}
          </span>
          <button type="button" onClick={() => onNavigate('payment-methods')} className="font-medium underline">
            Review payment methods
          </button>
        </div>
      ) : null}

      <AlertList alerts={usage?.alerts} />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <MeterSkeleton label="Loading SMS usage" />
          <MeterSkeleton label="Loading call usage" />
        </div>
      ) : usageError ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{usageError}</p>
      ) : usage ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <UsageMeter
            title="SMS Segments"
            used={usage.organisation?.outboundSmsSegments}
            limit={usage.allowance?.outboundSmsSegments}
            unit="outbound segments"
            tier={trial ? 'Trial limit for the whole organisation' : overview.locations.length === 1 ? `${displayName(overview.locations[0].name)} keeps its own outbound segments` : 'Each studio keeps its own outbound segments'}
            primaryLabel="View usage"
            onPrimary={() => onNavigate('sms')}
            stats={[
              { label: 'Remaining', value: number(sms.remaining) },
              { label: 'Inbound', value: number(sms.inbound) },
              { label: 'Overage', value: trial ? 'None in trial' : formatMoney(sms.overageAmount, { cents: true }) },
            ]}
            note={
              trial
                ? 'Only outbound segments use the trial limit. Inbound is tracked.'
                : `A studio can use only its own segments and credits. Extra segments cost $${Number(overview.prices?.smsOverageRate ?? usage?.prices?.smsOverageRate ?? 0).toFixed(2)} each.`
            }
          />
          <UsageMeter
            title="Call Minutes"
            used={usage.organisation?.connectedCallMinutes}
            limit={trial ? null : usage.allowance?.callMinutes}
            unit="connected minutes"
            tier={trial ? 'Tracked for every connected call, staff and AI' : overview.locations.length === 1 ? `${displayName(overview.locations[0].name)} keeps its own connected minutes` : 'Each studio keeps its own connected minutes'}
            primaryLabel="View usage"
            onPrimary={() => onNavigate('call-minutes')}
            stats={[
              { label: 'Calls', value: number(calls.count) },
              {
                label: 'AI minutes',
                value: calls.aiLimit != null ? `${number(calls.aiMinutes)} of ${number(calls.aiLimit)}` : number(calls.aiMinutes),
              },
              { label: 'Voice charge', value: formatMoney(0, { cents: true }) },
            ]}
            note={trial ? 'No voice charge in V1. A call transferred from AI to staff counts once.' : 'A studio cannot use another studio’s call minutes. Voice stays $0 on the invoice.'}
          />
        </div>
      ) : null}

      {loading ? (
        <>
          <LocationCardsSkeleton />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <CardSkeleton label="Loading subscription mix" />
            <CardSkeleton label="Loading invoice totals" />
          </div>
        </>
      ) : !error ? (
        <>
          <LocationSubscriptionCards
            locations={locations}
            timeZone={overview.timeZone}
            limit={MAX_LOCATION_CARDS}
            onViewAll={() => onNavigate('locations')}
          />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {overview.mix.length ? (
              <section className={cardClass}>
                <h2 className="text-lg font-semibold text-[#33475b]">Subscription mix</h2>
                <div className="mt-3">
                  <DonutChart
                    data={overview.mix}
                    centerLabel="Locations"
                    centerValue={locations.length}
                    height={180}
                    valueFormatter={(v) => `${v} location${v === 1 ? '' : 's'}`}
                  />
                </div>
              </section>
            ) : null}
            <InvoiceCard invoices={invoices} trial={trial} onView={() => onNavigate('transactions')} />
            {usage ? (
              <>
                <LocationBars
                  title="Outbound SMS by location"
                  rows={locations.map((location) => ({ label: location.name, value: location.outboundSms }))}
                  valueFormatter={number}
                  onViewAll={() => onNavigate('sms')}
                />
                <LocationBars
                  title="Call minutes by location"
                  rows={locations.map((location) => ({
                    label: location.name,
                    value: location.callMinutes,
                    sublabel: `${number(location.callCount)} ${location.callCount === 1 ? 'call' : 'calls'}`,
                  }))}
                  valueFormatter={(v) => `${number(v)} min`}
                  onViewAll={() => onNavigate('call-minutes')}
                />
              </>
            ) : null}
          </div>
        </>
      ) : null}
    </>
  )
}
