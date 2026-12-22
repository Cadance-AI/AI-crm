import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import AssignMembershipForm from '../AssignMembershipForm'

// A membership can be charged on the studio's Stripe card reader, as on every other
// payment screen: a one-time sale or a schedule's first payment, and what the wallet
// leaves of either.

const state = vi.hoisted(() => ({ provider: 'stripe', wallet: 0 }))
vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/wallet/')) return { success: true, data: { balance: state.wallet } }
      if (url.startsWith('/api/membership')) {
        return { success: true, data: [{ _id: 'm1', membershipName: 'Recurring Monthly Membership', price: 199, durationDays: 30 }] }
      }
      if (url.startsWith('/api/payments/stripe/readers')) {
        return { success: true, data: [{ _id: 'r1', label: 'Front desk' }, { _id: 'r2', label: 'Studio B' }] }
      }
      return { success: true, data: [] }
    }),
    post: vi.fn(async () => ({ success: true, data: { pending: true, terminalPayment: { _id: 'pay1' } } })),
  },
}))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ ready: true, provider: state.provider }) }))
vi.mock('@/app/settings/payments/clover/useCloverConnection', () => ({ resolveLocationID: (id) => id }))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ toast: toasts, useToast: () => toasts }))

async function pickMembership(onSuccess = () => {}) {
  render(<AssignMembershipForm customerID="c1" locationID="loc1" onSuccess={onSuccess} onCancel={() => {}} />)
  const option = await screen.findByRole('option', { name: /Recurring Monthly Membership/ })
  fireEvent.change(option.closest('select'), { target: { value: 'm1' } })
}
const chooseReader = async () => {
  const option = await screen.findByRole('option', { name: /Studio B/ })
  fireEvent.change(option.closest('select'), { target: { value: 'r2' } })
}
const sentBody = async () => {
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/customer-membership', expect.anything()))
  return api.post.mock.calls.find(([url]) => url === '/api/customer-membership')[1]
}

describe('AssignMembershipForm: terminal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.provider = 'stripe'
    state.wallet = 0
  })

  it('a one-time sale needs a reader chosen, then sends it', async () => {
    await pickMembership()
    fireEvent.click(await screen.findByRole('button', { name: 'Terminal' }))
    await screen.findByRole('option', { name: /Studio B/ })
    const submit = screen.getByRole('button', { name: 'Assign Membership' })
    expect(submit).toBeDisabled()
    // Charged on the spot, so there is no payment date to back-date.
    expect(screen.queryByLabelText('Payment date')).toBeNull()

    await chooseReader()
    expect(submit).toBeEnabled()
    fireEvent.click(submit)
    const body = await sentBody()
    expect(body.billingType).toBe('one_time')
    expect(body.billing).toMatchObject({ method: 'terminal', deviceID: 'r2' })
  })

  it('the wallet pays part and the reader collects the rest', async () => {
    state.wallet = 50
    await pickMembership()
    fireEvent.click(await screen.findByRole('button', { name: 'Wallet' }))
    const rest = await screen.findByLabelText('Collect the rest by')
    expect(Array.from(rest.querySelectorAll('option')).map((o) => o.textContent)).toContain('Terminal')
    fireEvent.change(rest, { target: { value: 'terminal' } })
    await chooseReader()
    fireEvent.click(screen.getByRole('button', { name: 'Assign Membership' }))
    const body = await sentBody()
    expect(body.billing).toMatchObject({ method: 'terminal', deviceID: 'r2', walletAmount: 50 })
  })

  it("a flexible schedule's first payment can go to the reader", async () => {
    await pickMembership()
    fireEvent.click(screen.getByRole('button', { name: 'Flexible' }))
    // The initial-payment field (the first of the two amount fields).
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[0], { target: { value: '199' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Terminal' }))
    await chooseReader()
    fireEvent.click(screen.getByRole('button', { name: 'Assign Membership' }))
    const body = await sentBody()
    expect(body.billingType).toBe('flexible')
    expect(body.billing).toMatchObject({ method: 'terminal', deviceID: 'r2', collectNow: true })
    expect(body.billing.customInstallments[0].amount).toBe(199)
  })

  it('is not offered when the studio takes cards on Clover', async () => {
    state.provider = 'clover'
    await pickMembership()
    await screen.findByRole('button', { name: 'Cash' })
    expect(screen.queryByRole('button', { name: 'Terminal' })).toBeNull()
  })

  it('closes with a warning when the membership was saved but the reader failed', async () => {
    api.post.mockResolvedValueOnce({ success: true, data: { readerError: 'The reader is offline', customerMembership: { _id: 'cm1' } } })
    const onSuccess = vi.fn()
    await pickMembership(onSuccess)
    fireEvent.click(await screen.findByRole('button', { name: 'Terminal' }))
    await chooseReader()
    fireEvent.click(screen.getByRole('button', { name: 'Assign Membership' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(toasts.error).toHaveBeenCalledWith(
      "Membership assigned, but the reader couldn't take the payment",
      { description: 'The reader is offline. Collect it from Payment Due.' },
    )
    expect(toasts.success).not.toHaveBeenCalled()
  })
})
