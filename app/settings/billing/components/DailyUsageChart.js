'use client'

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const SERIES = {
  sms: [
    { key: 'outbound', name: 'Outbound segments', color: 'var(--chart-1)' },
    { key: 'inbound', name: 'Inbound segments', color: 'var(--chart-2)' },
  ],
  calls: [{ key: 'minutes', name: 'Connected minutes', color: 'var(--chart-1)' }],
}

/** Usage for each day of the current cycle. */
export default function DailyUsageChart({ rows = [], mode = 'sms' }) {
  const series = SERIES[mode]
  const empty = rows.every((row) => series.every((item) => !row[item.key]))

  return (
    <div className="rounded-md border border-[#e5e8eb] p-4">
      <h3 className="text-sm font-semibold text-[#33475b]">{mode === 'sms' ? 'SMS segments per day' : 'Call minutes per day'}</h3>
      {empty ? (
        <p className="mt-3 text-sm text-[#516f90]">No usage recorded in this period.</p>
      ) : (
        <div className="mt-3 h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid vertical={false} stroke="#eaf0f6" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#516f90' }} tickLine={false} axisLine={false} minTickGap={16} />
              <YAxis allowDecimals={mode !== 'sms'} tick={{ fontSize: 11, fill: '#516f90' }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: '#f5f8fa' }} />
              {series.length > 1 ? <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} /> : null}
              {series.map((item) => (
                <Bar key={item.key} dataKey={item.key} name={item.name} fill={item.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
