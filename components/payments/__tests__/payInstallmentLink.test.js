import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PayInstallmentDialog from '../PayInstallmentDialog'

// A payment link is sent from inside Pay Installment, like Pay Now on a balance. On a
// flexible schedule it can ask for part of the payment; the rest moves to later payments.

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, data: [] })),
    post: vi.fn(async (url) => ({ success: true, data: url === '/api/payment-request' ? { amount: 1000 } : {} })),
    patch: vi.fn(async () => ({ success: true, data: {} })),
  },
}))
vi.mock('@/lib/wallet', () => ({ fetchWalletBalance: vi.fn(async () => 0) }))
const processor = vi.hoisted(() => ({ ready: true }))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ ready: processor.ready, provider: processor.ready ? 'stripe' : null, loading: false }) }))
vi.mock('@/components/ui/toast', () => {
  const toast = { success: vi.fn(), error: vi.fn() }
  return { useToast: () => toast, toast }
})
import api from '@/lib/api'

// Yegor: Open Bronze, payment 2 of 2 is $3,730 and overdue.
const plan = {
  _id: 'plan1',
  customerID: 'c1',
  numberOfInstallments: 2,
  installments: [
    { amount: 620, status: 'paid', dueDate: '2026-11-17T00:00:00.000Z' },
    { amount: 3730, status: 'pending', dueDate: '2026-12-01T00:00:00.000Z' },
  ],
}
const open = (billingType = 'flexible') => {
  const onSuccess = vi.fn()
  const onClose = vi.fn()
  render(<PayInstallmentDialog open onClose={onClose} plan={plan} installmentIndex={1} billingType={billingType} locationID="loc1" onSuccess={onSuccess} />)
  fireEvent.click(screen.getByRole('button', { name: 'Share Link' }))
  return { onSuccess, onClose }
}
const amountInput = () => screen.getByRole('spinbutton')
const calls = () => [
  ...api.post.mock.calls.map(([url, body]) => ['post', url, body]),
  ...api.patch.mock.calls.map(([url, body]) => ['patch', url, body]),
]

describe('Pay Installment: Share Link', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    processor.ready = true
  })

  it('sends a link for the whole payment, with no date and no schedule change', async () => {
    const { onClose } = open()
    expect(screen.queryByText('Payment date')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(calls()).toEqual([
      ['post', '/api/payment-request', { customerID: 'c1', target: { kind: 'installment', paymentPlanID: 'plan1', installmentIndex: 1 }, channel: 'sms' }],
    ])
  })

  it('a smaller amount sends a partial link and leaves the remainder on the same installment', async () => {
    const { onClose } = open()
    fireEvent.change(amountInput(), { target: { value: '1000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    // Do not invent a third installment or shrink the row before send.
    expect(api.post).not.toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/payment-plan\/.+\/installment$/),
      expect.anything(),
    )
    expect(api.patch).not.toHaveBeenCalled()
    expect(api.post).toHaveBeenCalledWith('/api/payment-request', {
      customerID: 'c1',
      target: {
        kind: 'installment',
        paymentPlanID: 'plan1',
        installmentIndex: 1,
        amount: 1000,
      },
      channel: 'sms',
    })
  })

  it('will not send a link for more than the payment', () => {
    open()
    fireEvent.change(amountInput(), { target: { value: '5000' } })
    expect(screen.getByRole('button', { name: 'Send link' })).toBeDisabled()
    expect(screen.getByText(/can't ask for more than this payment's \$3730\.00/)).toBeTruthy()
  })

  it('a fixed plan sends the scheduled amount', async () => {
    const { onClose } = open('payment_plan')
    expect(amountInput()).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.patch).not.toHaveBeenCalled()
    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it('is shown greyed out, with a note, when the studio has no card processor', () => {
    processor.ready = false
    render(<PayInstallmentDialog open onClose={() => {}} plan={plan} installmentIndex={1} billingType="flexible" locationID="loc1" onSuccess={() => {}} />)
    const link = screen.getByRole('button', { name: 'Share Link' })
    expect(link).toBeDisabled()
    expect(screen.getAllByText(/Connect Stripe, Clover or Square in Settings → Integrations to send payment links/).length).toBeGreaterThan(0)
    fireEvent.click(link)
    expect(screen.queryByRole('button', { name: 'Send link' })).toBeNull()
  })
})
