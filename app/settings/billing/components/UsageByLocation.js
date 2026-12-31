'use client'

import { useMemo, useState } from 'react'
import { displayName, nameCaseClass } from '@/lib/displayName'
import DailyUsageChart from './DailyUsageChart'
import { formatBillingDate } from './overviewData'
import { activityFor, averageCall, dailyUsage, formatDuration, shareText } from './usageDetails'
import { UsageSkeleton } from './BillingSkeletons'

function number(value, digits = 0) {
  return Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: digits })
}

function AlertList({ alerts = [] }) {
  if (!alerts.length) return null
  return (
    <div className="space-y-2">
      {alerts.map((alert) => (
        <div
          key={alert.id || alert.kind}
          role="status"
          className={`rounded-md border px-3 py-2 text-sm ${
            alert.thresholdPercent >= 100
              ? 'border-[#f5c2c4] bg-[#fdecec] text-[#a1262b]'
              : 'border-[#f6d7a7] bg-[#fff6e8] text-[#8a5300]'
          }`}
        >
          {alert.message}
        </div>
      ))}
    </div>
  )
}

export default function UsageByLocation({ usage, mode = 'sms', loading = false, error = '', showAlerts = true }) {
  const scoped = usage?.scope?.type === 'location'
  const onlyLocation = (usage?.locations || []).length === 1 && !usage?.unassigned
  const [selected, setSelected] = useState('all')

  const options = useMemo(() => {
    const list = scoped || onlyLocation ? [] : [{ id: 'all', name: 'All locations' }]
    for (const location of usage?.locations || []) {
      list.push({ id: String(location.locationID), name: location.name })
    }
    if (usage?.unassigned) list.push({ id: 'unassigned', name: 'Unassigned' })
    return list
  }, [usage, scoped, onlyLocation])

  const activeKey = scoped || onlyLocation
    ? String(usage?.locations?.[0]?.locationID || selected)
    : selected

  if (loading) return <UsageSkeleton />
  if (error) return <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
  if (!usage) return null

  const rows = [
    ...(usage.locations || []).map((location) => ({ ...location, key: String(location.locationID) })),
    ...(usage.unassigned ? [{ ...usage.unassigned, key: 'unassigned', status: '' }] : []),
  ]
  const visibleRows = activeKey === 'all' ? rows : rows.filter((row) => row.key === activeKey)
  const selectedUsage =
    activeKey === 'all'
      ? usage.organisation
      : rows.find((row) => row.key === activeKey) || usage.organisation

  const sms = mode === 'sms'
  const allowance = usage.allowance?.outboundSmsSegments || 0
  const detail = activityFor(usage, activeKey)
  const timeZone = usage.activity?.timezone
  const count = (activity, field) => (activity ? number(activity[field]) : '—')
  const lastActivity = (activity) => formatBillingDate(activity?.lastActivityAt, timeZone)
  const staffMinutes = Math.max(0, (selectedUsage.connectedCallMinutes || 0) - (selectedUsage.aiConnectedCallMinutes || 0))

  return (
    <section className="space-y-4 rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#33475b]">{sms ? (scoped || onlyLocation ? 'SMS usage' : 'SMS usage by location') : (scoped || onlyLocation ? 'Call minutes' : 'Call minutes by location')}</h2>
          <p className="mt-1 text-sm text-[#516f90]">
            {sms
              ? usage.cycle?.trial
                ? `Trial limit: ${number(allowance)} outbound SMS segments for the organisation.`
                : `Each studio has its own outbound SMS limit. One studio cannot use another studio’s segments. Extra credits cost $${Number(usage.prices?.smsOverageRate || 0.03).toFixed(2)} each.`
              : usage.cycle?.trial
                ? 'Trial AI calls stop at 15 minutes. Other connected minutes are tracked.'
                : 'Each studio has its own connected-minute limit. New outbound and AI calls stop for that studio at its limit. Voice stays $0 on the invoice.'}
          </p>
        </div>
        {!scoped && ((usage.locations || []).length > 1 || usage.unassigned) ? (
          <label className="text-sm text-[#516f90]">
            <span className="mr-2">Location</span>
            <select
              aria-label="Location"
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
              className="rounded-md border border-[#cbd6e2] bg-white px-3 py-1.5 text-sm text-[#33475b]"
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {displayName(option.name)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {showAlerts ? <AlertList alerts={usage.alerts} /> : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {sms ? (
          <>
            <Stat label="Outbound segments" value={number(selectedUsage.outboundSmsSegments)} />
            <Stat label="Inbound segments" value={number(selectedUsage.inboundSmsSegments)} />
            <Stat label="Outbound MMS" value={number(selectedUsage.outboundMmsMessages)} />
            <Stat label="Inbound MMS" value={number(selectedUsage.inboundMmsMessages)} />
            <Stat label="Messages sent" value={count(detail, 'outboundMessages')} />
            <Stat label="Messages received" value={count(detail, 'inboundMessages')} />
            <Stat label="Failed or undelivered" value={count(detail, 'failedMessages')} />
            <Stat label="Last activity" value={lastActivity(detail)} />
          </>
        ) : (
          <>
            <Stat label="Connected minutes" value={number(selectedUsage.connectedCallMinutes, 2)} />
            <Stat label="AI minutes" value={number(selectedUsage.aiConnectedCallMinutes, 2)} />
            <Stat label="Staff minutes" value={number(staffMinutes, 2)} />
            <Stat label="Voice charge" value="$0.00" />
            <Stat label="Answered calls" value={count(detail, 'answeredCalls')} />
            <Stat label="Not answered" value={count(detail, 'unansweredCalls')} />
            <Stat label="Average call" value={averageCall(detail)} />
            <Stat label="Longest call" value={detail?.longestCallSeconds ? formatDuration(detail.longestCallSeconds) : '—'} />
          </>
        )}
      </div>

      {usage.activity ? (
        <DailyUsageChart rows={dailyUsage(usage, { locationKey: activeKey })} mode={sms ? 'sms' : 'calls'} />
      ) : null}

      <div className="overflow-x-auto rounded-md border border-[#e5e8eb]">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-b border-[#e5e8eb] bg-[#f5f8fa] text-[#516f90]">
            <tr>
              <th className="px-3 py-2 font-medium">Location</th>
              {sms ? (
                <>
                  <th className="px-3 py-2 font-medium">Outbound segments</th>
                  <th className="px-3 py-2 font-medium">Inbound segments</th>
                  <th className="px-3 py-2 font-medium">Outbound MMS</th>
                  <th className="px-3 py-2 font-medium">Inbound MMS</th>
                  <th className="px-3 py-2 font-medium">Messages sent</th>
                  <th className="px-3 py-2 font-medium">Failed</th>
                  <th className="px-3 py-2 font-medium">Share of outbound</th>
                  <th className="px-3 py-2 font-medium">Last activity</th>
                </>
              ) : (
                <>
                  <th className="px-3 py-2 font-medium">Connected minutes</th>
                  <th className="px-3 py-2 font-medium">AI minutes</th>
                  <th className="px-3 py-2 font-medium">Inbound minutes</th>
                  <th className="px-3 py-2 font-medium">Outbound minutes</th>
                  <th className="px-3 py-2 font-medium">Answered</th>
                  <th className="px-3 py-2 font-medium">Missed</th>
                  <th className="px-3 py-2 font-medium">Average</th>
                  <th className="px-3 py-2 font-medium">Last activity</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td className="px-3 py-3 text-[#516f90]" colSpan={9}>
                  No usage to show.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr key={row.key} className="border-b border-[#e5e8eb] last:border-0">
                  <td className={`px-3 py-2.5 font-medium text-[#33475b] ${nameCaseClass(row.name)}`}>{row.name}</td>
                  {sms ? (
                    <>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.outboundSmsSegments)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.inboundSmsSegments)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.outboundMmsMessages)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.inboundMmsMessages)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{count(activityFor(usage, row.key), 'outboundMessages')}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{count(activityFor(usage, row.key), 'failedMessages')}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{shareText(row.outboundSmsSegments, usage.organisation.outboundSmsSegments)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{lastActivity(activityFor(usage, row.key))}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.connectedCallMinutes, 2)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.aiConnectedCallMinutes, 2)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number((row.inboundCallSeconds || 0) / 60, 2)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number((row.outboundCallSeconds || 0) / 60, 2)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{count(activityFor(usage, row.key), 'answeredCalls')}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{count(activityFor(usage, row.key), 'unansweredCalls')}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{averageCall(activityFor(usage, row.key))}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{lastActivity(activityFor(usage, row.key))}</td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
          {activeKey === 'all' ? (
            <tfoot>
              <tr className="bg-[#f5f8fa] font-semibold text-[#33475b]">
                <td className="px-3 py-2.5">Organisation total</td>
                {sms ? (
                  <>
                    <td className="px-3 py-2.5">{number(usage.organisation.outboundSmsSegments)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.inboundSmsSegments)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.outboundMmsMessages)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.inboundMmsMessages)}</td>
                    <td className="px-3 py-2.5">{count(activityFor(usage, 'all'), 'outboundMessages')}</td>
                    <td className="px-3 py-2.5">{count(activityFor(usage, 'all'), 'failedMessages')}</td>
                    <td className="px-3 py-2.5">{''}</td>
                    <td className="px-3 py-2.5">{lastActivity(activityFor(usage, 'all'))}</td>
                  </>
                ) : (
                  <>
                    <td className="px-3 py-2.5">{number(usage.organisation.connectedCallMinutes, 2)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.aiConnectedCallMinutes, 2)}</td>
                    <td className="px-3 py-2.5">{number((usage.organisation.inboundCallSeconds || 0) / 60, 2)}</td>
                    <td className="px-3 py-2.5">{number((usage.organisation.outboundCallSeconds || 0) / 60, 2)}</td>
                    <td className="px-3 py-2.5">{count(activityFor(usage, 'all'), 'answeredCalls')}</td>
                    <td className="px-3 py-2.5">{count(activityFor(usage, 'all'), 'unansweredCalls')}</td>
                    <td className="px-3 py-2.5">{averageCall(activityFor(usage, 'all'))}</td>
                    <td className="px-3 py-2.5">{lastActivity(activityFor(usage, 'all'))}</td>
                  </>
                )}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      {sms && !usage.cycle?.trial && usage.organisation.overageSegments > 0 ? (
        <p className="text-sm text-[#516f90]">
          SMS overage so far: {number(usage.organisation.overageSegments)} segments, $
          {Number(usage.organisation.overageAmount || 0).toFixed(2)}.
        </p>
      ) : null}
      {sms ? (
        <p className="text-xs text-[#516f90]">
          {scoped || onlyLocation
            ? 'Inbound messages and MMS are tracked separately. Only outbound SMS segments use the allowance.'
            : 'Inbound messages and MMS are tracked separately. Only outbound SMS segments use the allowance. Usage that cannot be matched to a location is shown as Unassigned and is included in the organisation total.'}
        </p>
      ) : null}
    </section>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-md border border-[#e5e8eb] px-3 py-2">
      <p className="text-xs text-[#516f90]">{label}</p>
      <p className="mt-1 text-lg font-semibold text-[#33475b]">{value}</p>
    </div>
  )
}

export { AlertList }
