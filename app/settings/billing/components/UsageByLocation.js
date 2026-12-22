'use client'

import { useMemo, useState } from 'react'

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
  const [selected, setSelected] = useState('all')

  const options = useMemo(() => {
    const list = [{ id: 'all', name: 'All locations' }]
    for (const location of usage?.locations || []) {
      list.push({ id: String(location.locationID), name: location.name })
    }
    if (usage?.unassigned) list.push({ id: 'unassigned', name: 'Unassigned' })
    return list
  }, [usage])

  if (loading) return <p className="text-sm text-[#516f90]">Loading usage…</p>
  if (error) return <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
  if (!usage) return null

  const rows = [
    ...(usage.locations || []).map((location) => ({ ...location, key: String(location.locationID) })),
    ...(usage.unassigned ? [{ ...usage.unassigned, key: 'unassigned', status: '' }] : []),
  ]
  const visibleRows = selected === 'all' ? rows : rows.filter((row) => row.key === selected)
  const selectedUsage =
    selected === 'all'
      ? usage.organisation
      : rows.find((row) => row.key === selected) || usage.organisation

  const sms = mode === 'sms'
  const allowance = usage.allowance?.outboundSmsSegments || 0

  return (
    <section className="space-y-4 rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#33475b]">{sms ? 'SMS usage by location' : 'Call minutes by location'}</h2>
          <p className="mt-1 text-sm text-[#516f90]">
            {sms
              ? usage.cycle?.trial
                ? `Trial limit: ${number(allowance)} outbound SMS segments for the organisation.`
                : `${number(allowance)} outbound SMS segments included this cycle. Extra outbound segments cost $${Number(usage.prices?.smsOverageRate || 0.03).toFixed(2)} each.`
              : 'Connected inbound and outbound minutes for staff and AI calls. Voice is charged at $0.'}
          </p>
        </div>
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
                {option.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {showAlerts ? <AlertList alerts={usage.alerts} /> : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {sms ? (
          <>
            <Stat label="Outbound segments" value={number(selectedUsage.outboundSmsSegments)} />
            <Stat label="Inbound segments" value={number(selectedUsage.inboundSmsSegments)} />
            <Stat label="Outbound MMS" value={number(selectedUsage.outboundMmsMessages)} />
            <Stat label="Inbound MMS" value={number(selectedUsage.inboundMmsMessages)} />
          </>
        ) : (
          <>
            <Stat label="Connected minutes" value={number(selectedUsage.connectedCallMinutes, 2)} />
            <Stat label="AI minutes" value={number(selectedUsage.aiConnectedCallMinutes, 2)} />
            <Stat label="Calls" value={number(selectedUsage.callCount)} />
            <Stat label="Voice charge" value="$0.00" />
          </>
        )}
      </div>

      <div className="overflow-x-auto rounded-md border border-[#e5e8eb]">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[#e5e8eb] bg-[#f5f8fa] text-[#516f90]">
            <tr>
              <th className="px-3 py-2 font-medium">Location</th>
              {sms ? (
                <>
                  <th className="px-3 py-2 font-medium">Outbound segments</th>
                  <th className="px-3 py-2 font-medium">Inbound segments</th>
                  <th className="px-3 py-2 font-medium">Outbound MMS</th>
                  <th className="px-3 py-2 font-medium">Inbound MMS</th>
                </>
              ) : (
                <>
                  <th className="px-3 py-2 font-medium">Connected minutes</th>
                  <th className="px-3 py-2 font-medium">AI minutes</th>
                  <th className="px-3 py-2 font-medium">Inbound minutes</th>
                  <th className="px-3 py-2 font-medium">Outbound minutes</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td className="px-3 py-3 text-[#516f90]" colSpan={5}>
                  No usage to show.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr key={row.key} className="border-b border-[#e5e8eb] last:border-0">
                  <td className="px-3 py-2.5 font-medium capitalize text-[#33475b]">{row.name}</td>
                  {sms ? (
                    <>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.outboundSmsSegments)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.inboundSmsSegments)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.outboundMmsMessages)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.inboundMmsMessages)}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.connectedCallMinutes, 2)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number(row.aiConnectedCallMinutes, 2)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number((row.inboundCallSeconds || 0) / 60, 2)}</td>
                      <td className="px-3 py-2.5 text-[#33475b]">{number((row.outboundCallSeconds || 0) / 60, 2)}</td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
          {selected === 'all' ? (
            <tfoot>
              <tr className="bg-[#f5f8fa] font-semibold text-[#33475b]">
                <td className="px-3 py-2.5">Organisation total</td>
                {sms ? (
                  <>
                    <td className="px-3 py-2.5">{number(usage.organisation.outboundSmsSegments)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.inboundSmsSegments)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.outboundMmsMessages)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.inboundMmsMessages)}</td>
                  </>
                ) : (
                  <>
                    <td className="px-3 py-2.5">{number(usage.organisation.connectedCallMinutes, 2)}</td>
                    <td className="px-3 py-2.5">{number(usage.organisation.aiConnectedCallMinutes, 2)}</td>
                    <td className="px-3 py-2.5">{number((usage.organisation.inboundCallSeconds || 0) / 60, 2)}</td>
                    <td className="px-3 py-2.5">{number((usage.organisation.outboundCallSeconds || 0) / 60, 2)}</td>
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
          Inbound messages and MMS are tracked separately. Only outbound SMS segments use the allowance. Usage that cannot be matched to a location is shown as Unassigned and is included in the organisation total.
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
