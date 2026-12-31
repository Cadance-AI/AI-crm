import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import PaymentMethods from '../PaymentMethods'

const api = { post: vi.fn(), patch: vi.fn(), delete: vi.fn() }
vi.mock('@/lib/api', () => ({
  default: {
    post: (...args) => api.post(...args),
    patch: (...args) => api.patch(...args),
    delete: (...args) => api.delete(...args),
  },
}))

const card = { brand: 'visa', last4: '4242', expMonth: 12, expYear: 2034 }
const data = {
  cardCheckout: true,
  scope: 'organisation',
  organisation: { eligible: true, profile: { card, autopay: true } },
  studios: [
    { locationID: 'a', name: 'Alpha', eligible: true, profile: null, paidBy: 'organisation' },
    { locationID: 'b', name: 'Beta', eligible: false, profile: null, paidBy: 'manual' },
  ],
  failures: [],
}

describe('PaymentMethods', () => {
  beforeEach(() => Object.values(api).forEach((fn) => fn.mockReset()))

  it('shows the organisation card and which studios can add one', () => {
    render(<PaymentMethods state={{ data }} onReload={() => {}} />)
    expect(screen.getByText(/Visa •••• 4242/)).toBeTruthy()
    expect(screen.getByText('Paid automatically with the organisation card')).toBeTruthy()
    expect(screen.getAllByText('Add card')).toHaveLength(1)
    expect(screen.getByText('Needs an active subscription')).toBeTruthy()
  })

  it('asks before turning automatic payments off', async () => {
    api.patch.mockResolvedValue({ success: true, data: {} })
    const onReload = vi.fn()
    render(<PaymentMethods state={{ data }} onReload={onReload} />)
    fireEvent.click(screen.getByRole('switch'))
    expect(api.patch).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }))
    await waitFor(() => expect(onReload).toHaveBeenCalled())
    expect(api.patch).toHaveBeenCalledWith('/api/organisation/cadance-payment-methods/autopay', { locationID: undefined, enabled: false })
  })

  it('shows failed automatic payments', () => {
    const failures = [{ invoiceID: 'i', invoiceNumber: 'CAD-1', amount: 399, message: 'The saved card was declined.', nextAttemptAt: null }]
    render(<PaymentMethods state={{ data: { ...data, failures } }} onReload={() => {}} />)
    expect(screen.getByText(/The saved card was declined/)).toBeTruthy()
  })
})
