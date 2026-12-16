import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PayInstallmentDialog from '../PayInstallmentDialog'

// Issue 2: a partial Flexible pay must schedule the shortfall as its own installment.
// Never fold the remainder into another pending payment ($400 pay $200 → keep $1000, add $200).

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, data: [] })),
    post: vi.fn(async (url) => ({
      success: true,
      // sendPaymentLink formats result.data.amount in the success toast
      data: url === '/api/payment-request' ? { amount: 200 } : {},
    })),
    patch: vi.fn(async () => ({ success: true, data: {} })),
  },
}))
vi.mock('@/lib/wallet', () => ({ fetchWalletBalance: vi.fn(async () => 0) }))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({
  useCardProcessor: () => ({ ready: true, provider: 'stripe', loading: false }),
}))
vi.mock('@/components/ui/toast', () => {
  const toast = { success: vi.fn(), error: vi.fn() }
  return { useToast: () => toast, toast }
})
import api from '@/lib/api'
import { toast } from '@/components/ui/toast'

const twoPendingPlan = {
  _id: 'plan-flex',
  customerID: 'c1',
  numberOfInstallments: 2,
  installments: [
    { amount: 400, status: 'pending', dueDate: '2026-12-21T00:00:00.000Z' },
    { amount: 1000, status: 'pending', dueDate: '2026-12-28T00:00:00.000Z' },
  ],
}

const singlePendingPlan = {
  _id: 'plan-one',
  customerID: 'c1',
  numberOfInstallments: 1,
  installments: [
    { amount: 400, status: 'pending', dueDate: '2026-12-21T00:00:00.000Z' },
  ],
}

function openPay({ plan = twoPendingPlan, installmentIndex = 0, billingType = 'flexible' } = {}) {
  const onSuccess = vi.fn()
  const onClose = vi.fn()
  render(
    <PayInstallmentDialog
      open
      onClose={onClose}
      plan={plan}
      installmentIndex={installmentIndex}
      billingType={billingType}
      locationID="loc1"
      onSuccess={onSuccess}
    />,
  )
  return { onSuccess, onClose }
}

async function payCash(amount) {
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: String(amount) } })
  fireEvent.click(screen.getByRole('button', { name: 'Cash' }))
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`Pay \\$${Number(amount).toFixed(2)}`) }))
}

describe('Pay Installment: Flexible shortfall (Issue 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.post.mockImplementation(async (url) => ({
      success: true,
      data: url === '/api/payment-request' ? { amount: 200 } : {},
    }))
    api.patch.mockImplementation(async () => ({ success: true, data: {} }))
  })

  it('partial pay with another pending installment posts a new shortfall row and does not bump the other pending amount', async () => {
    const { onSuccess, onClose } = openPay()
    await payCash(200)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.post).toHaveBeenCalledWith('/api/payment-plan/plan-flex/installment', {
      dueDate: '2026-12-21',
      amount: 200,
    })
    expect(api.post).toHaveBeenCalledWith(
      '/api/payment-plan/plan-flex/pay-installment',
      expect.objectContaining({ installmentIndex: 0, amount: 200 }),
    )
    // Old bug: patched installment 1 from $1000 → $1200. Must never happen.
    expect(api.patch).not.toHaveBeenCalled()
    const installmentPosts = api.post.mock.calls.filter(([url]) => url.endsWith('/installment'))
    expect(installmentPosts).toHaveLength(1)
    expect(toast.success).toHaveBeenCalledWith(
      'Installment payment recorded — $200.00 shortfall scheduled as a new payment.',
    )
    expect(onSuccess).toHaveBeenCalled()
  })

  it('partial pay on a single-installment plan still creates a new shortfall installment before paying', async () => {
    const { onClose } = openPay({ plan: singlePendingPlan })
    await payCash(150)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.post).toHaveBeenCalledWith('/api/payment-plan/plan-one/installment', {
      dueDate: '2026-12-21',
      amount: 250,
    })
    expect(api.post).toHaveBeenCalledWith(
      '/api/payment-plan/plan-one/pay-installment',
      expect.objectContaining({ installmentIndex: 0, amount: 150 }),
    )
  })

  it('full installment pay does not create a shortfall installment', async () => {
    const { onClose } = openPay()
    await payCash(400)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      '/api/payment-plan/plan-flex/pay-installment',
    ])
    expect(toast.success).toHaveBeenCalledWith('Installment payment recorded.')
  })

  it('sub-cent shortfall is ignored (floating-point noise)', async () => {
    const plan = {
      ...singlePendingPlan,
      installments: [{ amount: 100.005, status: 'pending', dueDate: '2026-12-21T00:00:00.000Z' }],
    }
    const { onClose } = openPay({ plan })
    await payCash(100)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      '/api/payment-plan/plan-one/pay-installment',
    ])
  })

  it('fixed payment_plan billing never reschedules a shortfall', async () => {
    const { onClose } = openPay({ billingType: 'payment_plan' })
    // Amount is locked on fixed plans — submit the scheduled $400.
    fireEvent.click(screen.getByRole('button', { name: 'Cash' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pay $400.00' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      '/api/payment-plan/plan-flex/pay-installment',
    ])
  })

  it('aborts the payment when shortfall reschedule fails', async () => {
    api.post.mockImplementation(async (url) => {
      if (url.endsWith('/installment')) return { success: false, error: 'boom' }
      return { success: true, data: {} }
    })
    const { onSuccess, onClose } = openPay()
    await payCash(200)

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Couldn't reschedule the remaining balance — payment not recorded.",
      ),
    )
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      '/api/payment-plan/plan-flex/installment',
    ])
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('Share Link with another pending installment also adds a new shortfall row instead of bumping the next payment', async () => {
    const { onClose } = openPay()
    fireEvent.click(screen.getByRole('button', { name: 'Share Link' }))
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '200' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.post).toHaveBeenCalledWith('/api/payment-plan/plan-flex/installment', {
      dueDate: '2026-12-21',
      amount: 200,
    })
    expect(api.patch).toHaveBeenCalledWith('/api/payment-plan/plan-flex/installment/0/due-date', {
      dueDate: '2026-12-21',
      amount: 200,
    })
    // Must not patch installment 1's $1000.
    expect(api.patch).not.toHaveBeenCalledWith(
      '/api/payment-plan/plan-flex/installment/1/due-date',
      expect.anything(),
    )
  })
})
