'use client'

import { formatMoney } from './billingData'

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
  if (term.termStatus === 'active') return 'Active'
  return term.termStatus || '—'
}

export default function LocationBillingList({ terms = [], subscription = {}, catalog, loading = false, error = '', usage = null }) {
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
            Each location renews on its own date.
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-[#516f90]">Organisation total</p>
          <p className="text-[22px] font-semibold text-[#33475b]">{formatMoney(total, { cents: true })}</p>
        </div>
      </div>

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
        <p className="mt-4 text-sm text-[#516f90]">Loading locations…</p>
      ) : visible.length === 0 ? (
        <p className="mt-4 text-sm text-[#516f90]">No locations to show.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-md border border-[#e5e8eb]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-[#e5e8eb] bg-[#f5f8fa] text-[#516f90]">
              <tr>
                <th className="px-3 py-2 font-medium">Location</th>
                <th className="px-3 py-2 font-medium">Location status</th>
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
                <tr key={String(term.locationID)} className="border-b border-[#e5e8eb] last:border-0">
                  <td className="px-3 py-2.5 font-medium capitalize text-[#33475b]">{term.name || 'Location'}</td>
                  <td className="px-3 py-2.5 capitalize text-[#516f90]">
                    {term.locationDeleted ? 'removed' : term.locationStatus || 'active'}
                  </td>
                  <td className="px-3 py-2.5 text-[#516f90]">
                    {termLabel(term)}
                    <span className="block text-xs capitalize">{term.billingInterval || 'monthly'}</span>
                  </td>
                  <td className="px-3 py-2.5 text-[#516f90]">{formatTermDate(term.startedAt, timeZone)}</td>
                  <td className="px-3 py-2.5 text-[#516f90]">
                    {term.renewsAt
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
              ))}
              {usage?.unassigned ? (
                <tr className="border-b border-[#e5e8eb] last:border-0">
                  <td className="px-3 py-2.5 font-medium text-[#33475b]">Unassigned</td>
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
                <td className="px-3 py-2.5 font-semibold text-[#33475b]" colSpan={5}>
                  Organisation total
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
