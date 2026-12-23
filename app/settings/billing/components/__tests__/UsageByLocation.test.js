import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import UsageByLocation from '../UsageByLocation'
import LocationBillingList from '../LocationBillingList'

const usage = {
  cycle: { key: '2026-12-01T06:00:00.000Z', trial: false },
  allowance: { outboundSmsSegments: 4000 },
  prices: { smsOverageRate: 0.03 },
  organisation: {
    outboundSmsSegments: 15,
    inboundSmsSegments: 7,
    outboundMmsMessages: 1,
    inboundMmsMessages: 2,
    connectedCallMinutes: 4.5,
    aiConnectedCallMinutes: 3,
    inboundCallSeconds: 90,
    outboundCallSeconds: 180,
    callCount: 3,
    overageSegments: 0,
    overageAmount: 0,
  },
  locations: [
    {
      locationID: 'loc-1',
      name: 'midtown',
      outboundSmsSegments: 10,
      inboundSmsSegments: 5,
      outboundMmsMessages: 1,
      inboundMmsMessages: 0,
      connectedCallMinutes: 3,
      aiConnectedCallMinutes: 2,
      inboundCallSeconds: 60,
      outboundCallSeconds: 120,
    },
    {
      locationID: 'loc-2',
      name: 'downtown',
      outboundSmsSegments: 2,
      inboundSmsSegments: 2,
      outboundMmsMessages: 0,
      inboundMmsMessages: 2,
      connectedCallMinutes: 1.5,
      aiConnectedCallMinutes: 1,
      inboundCallSeconds: 30,
      outboundCallSeconds: 60,
    },
  ],
  unassigned: {
    name: 'Unassigned',
    outboundSmsSegments: 3,
    inboundSmsSegments: 0,
    outboundMmsMessages: 0,
    inboundMmsMessages: 0,
    connectedCallMinutes: 0,
    aiConnectedCallMinutes: 0,
    inboundCallSeconds: 0,
    outboundCallSeconds: 0,
  },
  alerts: [
    { id: 'a1', kind: 'sms_90', thresholdPercent: 90, message: 'You have used 3,600 of 4,000 outbound SMS segments (90%) this cycle.' },
  ],
}

describe('UsageByLocation', () => {
  it('shows SMS usage for each location, unassigned usage, and the organisation total', () => {
    render(<UsageByLocation usage={usage} mode="sms" />)
    expect(within(screen.getByRole('cell', { name: 'midtown' }).closest('tr')).getByText('10')).toBeTruthy()
    expect(within(screen.getByRole('cell', { name: 'downtown' }).closest('tr')).getAllByText('2')).toHaveLength(3)
    expect(within(screen.getByRole('cell', { name: 'Unassigned' }).closest('tr')).getByText('3')).toBeTruthy()
    expect(within(screen.getByText('Organisation total').closest('tr')).getByText('15')).toBeTruthy()
    expect(screen.getByText(/3,600 of 4,000 outbound SMS segments/)).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Unassigned' })).toBeTruthy()
  })

  it('filters the table to one selected location', () => {
    render(<UsageByLocation usage={usage} mode="sms" />)
    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'loc-2' } })
    expect(screen.queryByRole('cell', { name: 'midtown' })).toBeNull()
    expect(screen.queryByRole('cell', { name: 'Unassigned' })).toBeNull()
    expect(screen.getByRole('cell', { name: 'downtown' })).toBeTruthy()
    expect(screen.queryByText('Organisation total')).toBeNull()
  })

  it('shows connected call minutes by location', () => {
    render(<UsageByLocation usage={usage} mode="calls" />)
    expect(within(screen.getByRole('cell', { name: 'midtown' }).closest('tr')).getByText('3')).toBeTruthy()
    expect(within(screen.getByText('Organisation total').closest('tr')).getByText('4.5')).toBeTruthy()
    expect(screen.getByText('$0.00')).toBeTruthy()
  })

  it('shows loading and error states', () => {
    const { rerender } = render(<UsageByLocation usage={null} loading />)
    expect(screen.getByRole('status', { name: 'Loading usage' })).toBeTruthy()
    rerender(<UsageByLocation usage={null} error="Unable to load billing usage" />)
    expect(screen.getByText('Unable to load billing usage')).toBeTruthy()
  })

  it('adds location usage and unassigned usage to the locations list', () => {
    render(
      <LocationBillingList
        terms={[
          {
            locationID: 'loc-1',
            name: 'midtown',
            locationStatus: 'active',
            termStatus: 'active',
            includedInBilling: true,
            charge: { core: 399, kira: 299, total: 698 },
          },
        ]}
        subscription={{ status: 'active' }}
        usage={usage}
      />,
    )
    const midtown = screen.getByText('midtown').closest('tr')
    expect(within(midtown).getByText('10')).toBeTruthy()
    expect(screen.getByText('Unassigned')).toBeTruthy()
    const total = screen.getAllByText('Organisation total').find((node) => node.closest('tfoot')).closest('tr')
    expect(within(total).getByText('15')).toBeTruthy()
    expect(within(total).getByText('4.5')).toBeTruthy()
  })
})
