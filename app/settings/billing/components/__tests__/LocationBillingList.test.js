import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import LocationBillingList from '../LocationBillingList'

const catalog = {
  core: { pricePerLocation: 399 },
  kira: { pricePerLocation: 299 },
}

const paidTerms = [
  {
    locationID: 'loc-1',
    name: 'midtown',
    locationStatus: 'active',
    termStatus: 'active',
    billingInterval: 'monthly',
    startedAt: '2026-01-10T05:00:00.000Z',
    renewsAt: '2026-02-10T05:00:00.000Z',
    currentPeriodEnd: '2026-02-10T05:00:00.000Z',
    includedInBilling: true,
    charge: { core: 399, kira: 299, total: 698 },
  },
  {
    locationID: 'loc-2',
    name: 'downtown',
    locationStatus: 'inactive',
    termStatus: 'active',
    billingInterval: 'monthly',
    startedAt: '2026-01-19T05:00:00.000Z',
    renewsAt: '2026-02-19T05:00:00.000Z',
    currentPeriodEnd: '2026-02-19T05:00:00.000Z',
    includedInBilling: true,
    inactiveLocationDecisionPending: true,
    charge: { core: 399, kira: 299, total: 698 },
  },
  {
    locationID: 'loc-3',
    name: 'closed studio',
    locationStatus: 'active',
    locationDeleted: true,
    termStatus: 'cancel_at_period_end',
    billingInterval: 'monthly',
    startedAt: '2026-01-10T05:00:00.000Z',
    renewsAt: null,
    currentPeriodEnd: '2026-02-10T05:00:00.000Z',
    includedInBilling: true,
    charge: { core: 399, kira: 299, total: 698 },
  },
  {
    locationID: 'loc-4',
    name: 'old studio',
    locationDeleted: true,
    termStatus: 'ended',
    includedInBilling: false,
    charge: { core: 0, kira: 0, total: 0 },
  },
]

describe('LocationBillingList', () => {
  it('lists each location with its own renewal date and the organisation total', () => {
    render(
      <LocationBillingList
        terms={paidTerms}
        subscription={{ status: 'active', billingTimezone: 'America/New_York', kiraEnabled: true }}
        catalog={catalog}
      />,
    )

    const midtown = screen.getByText('midtown').closest('tr')
    expect(within(midtown).getByText('Feb 10, 2026')).toBeTruthy()
    expect(within(midtown).getByText('$698.00')).toBeTruthy()

    const downtown = screen.getByText('downtown').closest('tr')
    expect(within(downtown).getByText('Feb 19, 2026')).toBeTruthy()
    expect(within(downtown).getByText('inactive')).toBeTruthy()

    const removed = screen.getByText('closed studio').closest('tr')
    expect(within(removed).getByText('Removed · paid through period end')).toBeTruthy()
    expect(within(removed).getByText('Ends Feb 10, 2026')).toBeTruthy()

    expect(screen.queryByText('old studio')).toBeNull()
    expect(screen.getAllByText('$2,094.00').length).toBe(2)
    expect(screen.getByText(/Inactive locations are still included/)).toBeTruthy()
    expect(screen.getByText('Billing dates use America/New_York.')).toBeTruthy()
  })

  it('shows trial locations without a charge', () => {
    render(
      <LocationBillingList
        terms={[
          {
            locationID: 'loc-1',
            name: 'trial studio',
            locationStatus: 'active',
            termStatus: 'trial',
            billingInterval: 'monthly',
            startedAt: '2026-12-22T05:00:00.000Z',
            renewsAt: '2027-01-05T05:00:00.000Z',
            currentPeriodEnd: '2027-01-05T05:00:00.000Z',
            includedInBilling: true,
            charge: { core: 0, kira: 0, total: 0 },
          },
        ]}
        subscription={{ status: 'trial', trialEndsAt: '2027-01-05T05:00:00.000Z', billingTimezone: 'America/New_York' }}
        catalog={catalog}
      />,
    )

    expect(screen.getByText(/Trial ends Jan 5, 2027\. Trial locations are not charged/)).toBeTruthy()
    expect(within(screen.getByText('trial studio').closest('tr')).getByText('Trial ends Jan 5, 2027')).toBeTruthy()
    expect(within(screen.getByText('trial studio').closest('tr')).getAllByText('$0.00').length).toBe(3)
  })

  it('shows loading, empty, and error states', () => {
    const { rerender } = render(<LocationBillingList loading />)
    expect(screen.getByRole('status', { name: 'Loading locations' })).toBeTruthy()

    rerender(<LocationBillingList terms={[]} />)
    expect(screen.getByText('No locations to show.')).toBeTruthy()

    rerender(<LocationBillingList terms={[]} error="Unable to load billing details" />)
    expect(screen.getByText('Unable to load billing details')).toBeTruthy()
  })
})
