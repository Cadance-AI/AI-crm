import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import LocationBillingList from '../LocationBillingList'
import UsageByLocation from '../UsageByLocation'
import { averageCall, dailyUsage, daysLeft, formatDuration, shareText } from '../usageDetails'

vi.mock('../DailyUsageChart', () => ({ default: ({ rows }) => <p>{`${rows.length} days charted`}</p> }))

const detail = {
  outboundMessages: 6,
  inboundMessages: 0,
  failedMessages: 1,
  connectedCallSeconds: 130,
  answeredCalls: 2,
  unansweredCalls: 3,
  aiCalls: 0,
  longestCallSeconds: 107,
  lastActivityAt: '2026-12-23T10:00:00.000Z',
}
const usage = {
  cycle: { trial: false, start: '2026-12-22T05:00:00.000Z', end: '2027-01-22T05:00:00.000Z' },
  allowance: { outboundSmsSegments: 3000 },
  organisation: { outboundSmsSegments: 8, connectedCallMinutes: 2.17 },
  locations: [
    { locationID: 'a', name: 'midtown', outboundSmsSegments: 8, connectedCallMinutes: 2.17 },
    { locationID: 'b', name: 'quiet', outboundSmsSegments: 0 },
  ],
  alerts: [],
  activity: {
    timezone: 'America/New_York',
    organisation: detail,
    locations: { a: detail },
    contacts: { a: { phoneNumber: '+15550100', city: 'New York', state: 'NY' } },
    days: [
      { date: '2026-12-22', locationKey: 'a', outboundSmsSegments: 3 },
      { date: '2026-12-24', locationKey: 'a', outboundSmsSegments: 5, connectedCallSeconds: 130 },
    ],
  },
}
const now = new Date('2026-12-24T17:00:00.000Z')

describe('usage details', () => {
  it('fills days without usage and stops at today', () => {
    const rows = dailyUsage(usage, { now })
    expect(rows.map((row) => row.outbound)).toEqual([3, 0, 5])
    expect(rows[2]).toMatchObject({ label: 'Dec 24', minutes: 2.17 })
    expect(dailyUsage(usage, { now, locationKey: 'b' }).every((row) => row.outbound === 0)).toBe(true)
    expect(dailyUsage({ cycle: {} })).toEqual([])
  })

  it('formats durations, averages, shares, and days left', () => {
    expect(formatDuration(23)).toBe('23s')
    expect(formatDuration(3700)).toBe('1h 1m')
    expect(averageCall(detail)).toBe('1m 5s')
    expect(averageCall({ answeredCalls: 0 })).toBe('—')
    expect(shareText(1, 0)).toBe('—')
    expect(daysLeft(usage.cycle, now)).toBe(29)
  })

  it('shows message and call details, and still works without them', () => {
    const { rerender } = render(<UsageByLocation usage={usage} mode="sms" />)
    expect(screen.getAllByText('Failed or undelivered').length).toBe(1)
    expect(screen.getByText('100%')).toBeTruthy()
    rerender(<UsageByLocation usage={usage} mode="calls" />)
    expect(screen.getByText('1m 47s')).toBeTruthy()
    rerender(<UsageByLocation usage={{ ...usage, activity: null }} mode="calls" />)
    expect(screen.queryByText(/days charted/)).toBeNull()
    expect(screen.getByRole('cell', { name: 'midtown' })).toBeTruthy()
  })

  it('opens the details of one location', () => {
    render(
      <LocationBillingList
        terms={[{ locationID: 'a', name: 'midtown', termStatus: 'active', subscription: 'core', charge: { core: 399, total: 399 } }]}
        subscription={{ status: 'active' }}
        usage={usage}
      />,
    )
    expect(screen.queryByText('+15550100')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /midtown/ }))
    expect(screen.getByText('+15550100')).toBeTruthy()
    expect(screen.getByText('3,000 outbound segments')).toBeTruthy()
  })
})
