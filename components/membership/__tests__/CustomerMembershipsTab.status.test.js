import { act, render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import api from '@/lib/api'
import { TERMINAL_CHARGE_SETTLED_EVENT } from '@/lib/terminalCharge'
import CustomerMembershipsTab from '../CustomerMembershipsTab'

const row = (id, status, extra = {}) => ({
  _id: id, membershipName: `Plan ${id}`, status, totalPaid: 199, amountCollected: 0, services: [], ...extra,
})

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => ({
      success: true,
      data: url.startsWith('/api/customer-membership/')
        ? [row('a', 'active'), row('b', 'cancelled'), row('c', 'cancelled')]
        : [],
    })),
  },
}))
vi.mock('@/lib/hooks/useStudioTimezone', () => ({ useStudioTimezone: () => 'America/Chicago' }))
vi.mock('@/components/payments/PaymentDueCard', () => ({ default: () => null }))
vi.mock('@/components/payments/AutopayControl', () => ({ default: () => null }))
vi.mock('@/components/payments/PayInstallmentDialog', () => ({ default: () => null }))

describe('CustomerMembershipsTab status picker', () => {
  it('shows one membership of the chosen status at a time', async () => {
    render(<CustomerMembershipsTab customerID="cust" />)
    const status = await screen.findByLabelText('Membership status')
    expect(screen.getByLabelText('Membership').options).toHaveLength(1)
    expect(screen.getByText('Assign Membership')).toBeTruthy()

    fireEvent.change(status, { target: { value: 'cancelled' } })
    expect(screen.getByLabelText('Membership').options).toHaveLength(2)
    expect(screen.queryByText('Assign Membership')).toBeNull()
    // Nothing is outstanding on a cancelled membership.
    expect(screen.getByText('Outstanding').nextSibling.textContent).toBe('$0.00')

    fireEvent.change(status, { target: { value: 'expired' } })
    expect(screen.getByText('No expired memberships.')).toBeTruthy()
  })

  it('reloads in place once a card-reader charge finishes', async () => {
    render(<CustomerMembershipsTab customerID="cust" />)
    const picker = await screen.findByLabelText('Membership status')
    const before = api.get.mock.calls.length
    await act(async () => { window.dispatchEvent(new Event(TERMINAL_CHARGE_SETTLED_EVENT)) })
    expect(api.get.mock.calls.length).toBeGreaterThan(before)
    expect(screen.getByLabelText('Membership status')).toBe(picker) // never replaced by the spinner
  })
})
