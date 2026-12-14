import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import CadancePlans from '../CadancePlans'

vi.mock('@/components/billing/BillingProvider', () => ({
  useBilling: () => ({
    loading: false,
    error: null,
    entitlements: {
      planCode: 'studio',
      usage: { aiRepliesUsed: 2 },
      trialActive: false,
    },
    plans: [
      {
        code: 'studio',
        name: 'Studio',
        monthlyPrice: null,
        pricesApproved: false,
        seats: 5,
        locations: 1,
        summary: 'Full CRM.',
        adds: ['5 staff seats'],
      },
      {
        code: 'growth',
        name: 'Growth',
        monthlyPrice: null,
        pricesApproved: false,
        seats: 15,
        locations: 3,
        summary: 'Adds AI texts.',
        adds: ['AI text replies and follow-ups'],
      },
    ],
  }),
}))

describe('CadancePlans', () => {
  it('shows catalog plans without sample prices or an active upgrade', () => {
    render(<CadancePlans />)
    expect(screen.getByText('Studio')).toBeTruthy()
    expect(screen.getByText('Growth')).toBeTruthy()
    expect(screen.getByText('Your plan')).toBeTruthy()
    expect(screen.getAllByText('Price not set').length).toBeGreaterThan(0)
    expect(screen.queryByText('$299')).toBeNull()
    expect(screen.queryByText('Starter')).toBeNull()
    expect(screen.getByRole('button', { name: 'Contact Cadance to change plan' })).toBeDisabled()
  })
})
