'use client'

import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { nameCaseClass } from '@/lib/displayName'
import { CORE, KIRA, formatMoney } from './billingData'
import { activityFor, averageCall } from './usageDetails'
import { Bone, StatsSkeleton, TableSkeleton } from './BillingSkeletons'

function formatTermDate(value, timeZone) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: timeZone || undefined,
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
  }
}

function termLabel(term) {
  if (term.locationDeleted && term.termStatus === 'cancel_at_period_end') return 'Removed · paid through period end'
  if (term.locationDeleted) return 'Removed'
  if (term.termStatus === 'cancel_at_period_end') return 'Ends at period end'
  if (term.termStatus === 'trial') return 'Trial'
  if (term.termStatus === 'ended') return 'Ended'
  if (term.subscription === 'none') return 'Not billed'
  if (term.termStatus === 'active') return 'Active'
  return term.termStatus || '—'
}

function includedSms(term, catalog) {
  const coreSms = Number(catalog?.core?.outboundSmsIncluded ?? CORE.outboundSmsIncluded)
  const kiraSms = Number(catalog?.kira?.outboundSmsIncluded ?? KIRA.outboundSmsIncluded)
  if (term.subscription === 'core_kira') return `${(coreSms + kiraSms).toLocaleString()} outbound segments`
  if (term.subscription === 'core') return `${coreSms.toLocaleString()} outbound segments`
  if (term.subscription === 'trial') return 'Shared trial limit'
  return 'None'
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[#516f90]">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-[#33475b]">{value}</dd>
    </div>
  )
}

/** Contact, period, and usage details of one location. */
function LocationDetails({ term, used, usage, timeZone, catalog }) {
  const id = String(term.locationID)
  const contact = usage?.activity?.contacts?.[id]
  const activity = activityFor(usage, id)
  const count = (value) => (activity ? Number(value || 0).toLocaleString() : '—')
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
      <Detail label="Phone number" value={contact?.phoneNumber || 'Not set'} />
      <Detail label="City" value={[contact?.city, contact?.state].filter(Boolean).join(', ') || 'Not set'} />
      <Detail
        label="Current period"
        value={
          term.subscription === 'none'
            ? 'Not billed'
            : `${formatTermDate(term.currentPeriodStart, timeZone)} – ${formatTermDate(term.currentPeriodEnd, timeZone)}`
        }
      />
      <Detail label="Included SMS" value={includedSms(term, catalog)} />
      <Detail label="Messages sent" value={count(activity?.outboundMessages)} />
      <Detail label="Messages received" value={count(activity?.inboundMessages)} />
      <Detail label="Failed or undelivered" value={count(activity?.failedMessages)} />
      <Detail label="Last activity" value={formatTermDate(activity?.lastActivityAt, timeZone)} />
      <Detail label="Answered calls" value={count(activity?.answeredCalls)} />
      <Detail label="Not answered" value={count(activity?.unansweredCalls)} />
      <Detail label="Average call" value={averageCall(activity)} />
      <Detail label="AI minutes" value={Number(used?.aiConnectedCallMinutes || 0).toLocaleString()} />
    </dl>
  )
}

function SummaryCards({ overview }) {
  const { locations, trial, nextPayment, timeZone } = overview
  const count = (...plans) => locations.filter((location) => plans.includes(location.plan)).length
  const cards = [
    { label: 'Locations', value: locations.length },
    trial
      ? { label: 'On trial', value: count('trial') }
      : { label: 'With a subscription', value: count('core', 'core_kira') },
    { label: 'Without a subscription', value: count('none') },
    trial
      ? { label: 'Estimated after trial', value: `${formatMoney(overview.afterTrial, { cents: true })}/mo` }
      : { label: 'Next renewal', value: formatTermDate(nextPayment.at, timeZone) },
  ]
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-md border border-[#e5e8eb] px-3 py-2">
          <p className="text-xs text-[#516f90]">{card.label}</p>
          <p className="mt-1 text-lg font-semibold text-[#33475b]">{card.value}</p>
        </div>
      ))}
    </div>
  )
}

export default function LocationBillingList({
  terms = [],
  subscription = {},
  catalog,
  loading = false,
  error = '',
  usage = null,
  overview = null,
}) {
  const [open, setOpen] = useState(null)
  const usageByLocation = new Map((usage?.locations || []).map((row) => [String(row.locationID), row]))
  const corePrice = catalog?.core?.pricePerLocation ?? 399
  const kiraPrice = catalog?.kira?.pricePerLocation ?? 299
  const timeZone = subscription.billingTimezone
  const visible = terms.filter((term) => term.termStatus !== 'ended' || term.includedInBilling)
  const total = visible.reduce((sum, term) => sum + Number(term.charge?.total || 0), 0)
  const hasInactivePending = visible.some((term) => term.inactiveLocationDecisionPending)

  return (
    <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#33475b]">Locations</h2>
          <p className="mt-1 text-sm text-[#516f90]">
            Core {formatMoney(corePrice)} and optional Kira {formatMoney(kiraPrice)} per location / month.
            {subscription.discountType === 'percentage' && Number(subscription.discountValue) > 0
              ? ` This organisation has a ${Number(subscription.discountValue)}% discount on Core and Kira.`
              : subscription.discountType === 'fixed' && Number(subscription.discountValue) > 0
                ? ` This organisation has $${Number(subscription.discountValue).toFixed(2)} off each billed location.`
                : ''}
            {' '}Each location renews on its own date.
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-[#516f90]">{terms.length === 1 ? 'Studio total' : 'Organisation total'}</p>
          {loading ? (
            <Bone className="ml-auto mt-2 h-6 w-28" />
          ) : (
            <p className="text-[22px] font-semibold tabular-nums text-[#33475b]">{error ? '—' : formatMoney(total, { cents: true })}</p>
          )}
        </div>
      </div>

      {overview && !loading && !error ? <SummaryCards overview={overview} /> : null}

      {subscription.status === 'trial' && subscription.trialEndsAt ? (
        <p className="mt-3 text-sm text-[#516f90]">
          Trial ends {formatTermDate(subscription.trialEndsAt, timeZone)}. Trial locations are not charged.
        </p>
      ) : null}

      {subscription.cancelAtPeriodEnd ? (
        <p className="mt-3 text-sm text-[#516f90]">
          Cancellation is scheduled. Access and charges continue through {formatTermDate(subscription.currentCycleEnd, timeZone)}.
        </p>
      ) : null}

      {subscription.kiraCancelAtPeriodEnd ? (
        <p className="mt-3 text-sm text-[#516f90]">
          Kira stays on through {formatTermDate(subscription.kiraRenewsAt, timeZone)}.
        </p>
      ) : null}

      {error ? (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : null}

      {loading ? (
        <div className="mt-4">
          <StatsSkeleton />
          <TableSkeleton label="Loading locations" columns={8} />
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-4 text-sm text-[#516f90]">No locations to show.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-md border border-[#e5e8eb]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-[#e5e8eb] bg-[#f5f8fa] text-[#516f90]">
              <tr>
                <th className="px-3 py-2 font-medium">Location</th>
                <th className="px-3 py-2 font-medium">Location status</th>
                <th className="px-3 py-2 font-medium">Subscription</th>
                <th className="px-3 py-2 font-medium">Billing term</th>
                <th className="px-3 py-2 font-medium">Started</th>
                <th className="px-3 py-2 font-medium">Renews</th>
                <th className="px-3 py-2 font-medium">Outbound SMS</th>
                <th className="px-3 py-2 font-medium">Call minutes</th>
                <th className="px-3 py-2 font-medium">Core</th>
                <th className="px-3 py-2 font-medium">Kira</th>
                <th className="px-3 py-2 font-medium">Charge</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((term) => (
                <Fragment key={String(term.locationID)}>
                <tr className="border-b border-[#e5e8eb] last:border-0">
                  <td className="px-3 py-2.5 font-medium text-[#33475b]">
                    <button
                      type="button"
                      onClick={() => setOpen(open === String(term.locationID) ? null : String(term.locationID))}
                      aria-expanded={open === String(term.locationID)}
                      className={`flex items-center gap-1 text-left hover:underline ${nameCaseClass(term.name)}`}
                    >
                      {open === String(term.locationID) ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                      <span>{term.name || 'Location'}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5 capitalize text-[#516f90]">
                    {term.locationDeleted ? 'removed' : term.locationStatus || 'active'}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-[#33475b]">
                    {term.subscriptionLabel || '—'}
                  </td>
                  <td className="px-3 py-2.5 text-[#516f90]">
                    {termLabel(term)}
                    {term.subscription === 'none' ? null : (
                      <span className="block text-xs capitalize">{term.billingInterval || 'monthly'}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-[#516f90]">{formatTermDate(term.startedAt, timeZone)}</td>
                  <td className="px-3 py-2.5 text-[#516f90]">
                    {term.subscription === 'none'
                      ? 'Not billed'
                      : term.renewsAt
                      ? term.termStatus === 'trial'
                        ? `Trial ends ${formatTermDate(term.renewsAt, timeZone)}`
                        : formatTermDate(term.renewsAt, timeZone)
                      : term.termStatus === 'cancel_at_period_end'
                        ? `Ends ${formatTermDate(term.currentPeriodEnd, timeZone)}`
                        : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-[#33475b]">
                    {Number(usageByLocation.get(String(term.locationID))?.outboundSmsSegments || 0).toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-[#33475b]">
                    {Number(usageByLocation.get(String(term.locationID))?.connectedCallMinutes || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-3 py-2.5 text-[#33475b]">{formatMoney(term.charge?.core || 0, { cents: true })}</td>
                  <td className="px-3 py-2.5 text-[#33475b]">{formatMoney(term.charge?.kira || 0, { cents: true })}</td>
                  <td className="px-3 py-2.5 font-medium text-[#33475b]">{formatMoney(term.charge?.total || 0, { cents: true })}</td>
                </tr>
                {open === String(term.locationID) ? (
                  <tr className="border-b border-[#e5e8eb] bg-[#f9fbfc]">
                    <td colSpan={11} className="px-4 py-4">
                      <LocationDetails
                        term={term}
                        used={usageByLocation.get(String(term.locationID))}
                        usage={usage}
                        timeZone={timeZone}
                        catalog={catalog}
                      />
                    </td>
                  </tr>
                ) : null}
                </Fragment>
              ))}
              {usage?.unassigned ? (
                <tr className="border-b border-[#e5e8eb] last:border-0">
                  <td className="px-3 py-2.5 font-medium text-[#33475b]">Unassigned</td>
                  <td className="px-3 py-2.5 text-[#516f90]">—</td>
                  <td className="px-3 py-2.5 text-[#516f90]">—</td>
                  <td className="px-3 py-2.5 text-[#516f90]">—</td>
                  <td className="px-3 py-2.5 text-[#516f90]">—</td>
                  <td className="px-3 py-2.5 text-[#516f90]">—</td>
                  <td className="px-3 py-2.5 text-[#33475b]">{Number(usage.unassigned.outboundSmsSegments || 0).toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-[#33475b]">
                    {Number(usage.unassigned.connectedCallMinutes || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-3 py-2.5 text-[#33475b]">—</td>
                  <td className="px-3 py-2.5 text-[#33475b]">—</td>
                  <td className="px-3 py-2.5 text-[#33475b]">—</td>
                </tr>
              ) : null}
            </tbody>
            <tfoot>
              <tr className="bg-[#f5f8fa]">
                <td className="px-3 py-2.5 font-semibold text-[#33475b]" colSpan={6}>
                  {terms.length === 1 ? 'Studio total' : 'Organisation total'}
                </td>
                <td className="px-3 py-2.5 font-semibold text-[#33475b]">
                  {usage ? Number(usage.organisation?.outboundSmsSegments || 0).toLocaleString() : '—'}
                </td>
                <td className="px-3 py-2.5 font-semibold text-[#33475b]">
                  {usage ? Number(usage.organisation?.connectedCallMinutes || 0).toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—'}
                </td>
                <td colSpan={2} />
                <td className="px-3 py-2.5 font-semibold text-[#33475b]">{formatMoney(total, { cents: true })}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {hasInactivePending ? (
        <p className="mt-3 text-xs text-[#516f90]">
          Inactive locations are still included in billing until the inactive-location rule is confirmed.
        </p>
      ) : null}
      {timeZone ? <p className="mt-3 text-xs text-[#516f90]">Billing dates use {timeZone}.</p> : null}
    </section>
  )
}
