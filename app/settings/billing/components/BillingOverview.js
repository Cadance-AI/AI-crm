'use client'

import DonutChart from '@/components/dashboard/widgets/DonutChart'
import { RankedBarList } from '@/components/owner-dashboard/widgets/shared'
import { CORE, KIRA, SMS_OVERAGE_RATE, formatMoney } from './billingData'
import { formatBillingDate, usagePeriodText } from './overviewData'
import LocationSubscriptionCards from './LocationSubscriptionCards'
import UsageMeter from './UsageMeter'
import { AlertList } from './UsageByLocation'

const MAX_LOCATION_CARDS = 6
const MAX_BARS = 5

const number = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
const cardClass = 'min-w-0 rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm'
const outlineButton =
  'h-9 rounded-full border border-[#cbd6e2] bg-white px-4 text-sm font-medium text-[#33475b] hover:bg-[#f5f8fa]'

function Figure({ label, value, children }) {
  return (
    <div>
      <p className="text-sm text-[#516f90]">{label}</p>
      <p className="mt-2 text-[28px] font-semibold leading-none text-[#33475b]">{value}</p>
      <div className="mt-2 space-y-1 text-sm text-[#516f90]">{children}</div>
    </div>
  )
}

function PaymentFigure({ overview }) {
  if (overview.trial) {
    return (
      <Figure label="Due during trial" value={formatMoney(0, { cents: true })}>
        <p>
          Estimated after trial:{' '}
          <span className="font-medium text-[#33475b]">{formatMoney(overview.afterTrial, { cents: true })}/mo</span>
        </p>
        <p>Trial locations are not charged.</p>
      </Figure>
    )
  }
  const { nextPayment, sms } = overview
  return (
    <Figure label="Your next payment" value={formatMoney(nextPayment.amount, { cents: true })}>
      {nextPayment.at ? (
        <p>
          For {nextPayment.locations} location{nextPayment.locations === 1 ? '' : 's'}.
          {nextPayment.splitDates ? ' Other locations renew on later dates.' : ''}
        </p>
      ) : (
        <p>No upcoming renewal.</p>
      )}
      {sms.overageAmount > 0 ? (
        <p>SMS overage so far: {formatMoney(sms.overageAmount, { cents: true })}, billed after the usage cycle.</p>
      ) : null}
      <p>Checkout is off. No card on file.</p>
    </Figure>
  )
}

function DateFigure({ overview, subscription, usage }) {
  const { timeZone, trial, nextPayment } = overview
  const canceling = !trial && subscription.cancelAtPeriodEnd
  const label = trial ? 'Trial ends' : canceling ? 'Access ends' : 'Next renewal'
  const value = trial ? subscription.trialEndsAt : canceling ? subscription.currentCycleEnd : nextPayment.at
  return (
    <Figure label={label} value={formatBillingDate(value, timeZone)}>
      {trial ? <p>Started {formatBillingDate(subscription.trialStartedAt, timeZone)}</p> : null}
      <p>Usage period: {usagePeriodText(usage?.cycle, timeZone)}</p>
      {!trial && subscription.kiraCancelAtPeriodEnd ? (
        <p>Kira stays on through {formatBillingDate(subscription.kiraRenewsAt, timeZone)}.</p>
      ) : null}
    </Figure>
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
        <p className="mt-4 text-sm text-[#516f90]">Loading invoices…</p>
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
}) {
  const { locations, sms, calls, trial } = overview

  return (
    <>
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
              {(account.name || 'S').slice(0, 1).toUpperCase()}
            </div>
            <h2 className="text-[22px] font-semibold capitalize leading-none text-[#33475b]">{account.name}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate('plans')} className={outlineButton}>
              Manage subscriptions
            </button>
            <button type="button" onClick={() => onNavigate('locations')} className={outlineButton}>
              Manage locations
            </button>
            <button
              type="button"
              disabled
              title="Live Cadance checkout is off in V1"
              className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Talk to Sales
            </button>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#516f90]">
          Signed in as: <span className="text-[#33475b]">{account.contact || '—'}</span>
          {account.email ? <span className="text-[#33475b]"> · {account.email}</span> : null}
        </p>

        {loading ? (
          <p className="mt-6 text-sm text-[#516f90]">Loading billing details…</p>
        ) : error ? (
          <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <Figure label="Your subscription" value={<span className="capitalize">{overview.status}</span>}>
              <p>
                {overview.mix.length
                  ? overview.mix.map((row) => `${row.value} ${row.name}`).join(' · ')
                  : 'No locations'}
              </p>
              {!trial ? <p>Current monthly total: {formatMoney(overview.monthlyTotal, { cents: true })}</p> : null}
              <p>
                Core {formatMoney(CORE.pricePerLocation)}, Kira {formatMoney(KIRA.pricePerLocation)} per location / month
              </p>
            </Figure>
            <PaymentFigure overview={overview} />
            <DateFigure overview={overview} subscription={subscription} usage={usage} />
          </div>
        )}
        <p className="mt-6 border-t border-[#eaf0f6] pt-3 text-xs text-[#516f90]">{familyPayments}</p>
      </section>

      <AlertList alerts={usage?.alerts} />

      {usageError ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{usageError}</p>
      ) : usage ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <UsageMeter
            title="SMS Segments"
            used={usage.organisation?.outboundSmsSegments}
            limit={usage.allowance?.outboundSmsSegments}
            unit="outbound segments"
            tier={trial ? 'Trial limit for the whole organisation' : 'Included across all subscribed locations this cycle'}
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
                : `Only outbound segments use the allowance. Extra segments cost $${SMS_OVERAGE_RATE.toFixed(2)} each.`
            }
          />
          <UsageMeter
            title="Call Minutes"
            used={usage.organisation?.connectedCallMinutes}
            limit={null}
            unit="connected minutes"
            tier="Tracked for every connected call, staff and AI"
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
            note="No voice charge in V1. A call transferred from AI to staff counts once."
          />
        </div>
      ) : null}

      {!loading && !error ? (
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
