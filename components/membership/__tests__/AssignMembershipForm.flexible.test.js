import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AssignMembershipForm from '../AssignMembershipForm'

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/wallet/')) return { success: true, data: { balance: 0 } }
      if (url.startsWith('/api/membership')) {
        return { success: true, data: [{ _id: 'm1', membershipName: 'Flex 1400', price: 1400, durationDays: 30 }] }
      }
      return { success: true, data: [] }
    }),
    post: vi.fn(),
  },
}))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ ready: true, provider: null }) }))
vi.mock('@/components/ui/toast', () => {
  const toast = { success: vi.fn(), error: vi.fn() }
  return { toast, useToast: () => toast }
})

async function openFlexible() {
  render(<AssignMembershipForm customerID="c1" locationID="loc1" onSuccess={() => {}} onCancel={() => {}} />)
  const option = await screen.findByRole('option', { name: /Flex 1400/ })
  fireEvent.change(option.closest('select'), { target: { value: 'm1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Flexible' }))
  await screen.findByText('Future payments')
}

describe('Assign membership: flexible payment amounts stay as typed', () => {
  beforeEach(() => vi.clearAllMocks())

  it('keeps the first payment at $200 when the second payment is changed to $600', async () => {
    await openFlexible()
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))
    const amounts = screen.getAllByPlaceholderText('0.00')
    fireEvent.change(amounts[1], { target: { value: '200' } })
    fireEvent.change(amounts[2], { target: { value: '600' } })
    expect(amounts[1]).toHaveValue(200)
    expect(amounts[2]).toHaveValue(600)
    expect(screen.getByText('$600.00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Assign Membership' })).toBeDisabled()
  })

  it('keeps a typed $600 when another payment is added', async () => {
    await openFlexible()
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[1], { target: { value: '600' } })
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))
    const amounts = screen.getAllByPlaceholderText('0.00')
    expect(amounts[1]).toHaveValue(600)
    expect(amounts[2]).toHaveValue(800)
  })

  it('puts the leftover on a blank future payment when the initial payment changes', async () => {
    await openFlexible()
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[0], { target: { value: '700' } })
    expect(screen.getAllByPlaceholderText('0.00')[1]).toHaveValue(700)
    expect(screen.getByText('$0.00')).toBeInTheDocument()
  })

  it('does not rewrite a typed future payment when the initial payment changes', async () => {
    await openFlexible()
    const amounts = screen.getAllByPlaceholderText('0.00')
    fireEvent.change(amounts[1], { target: { value: '600' } })
    fireEvent.change(amounts[0], { target: { value: '200' } })
    expect(screen.getAllByPlaceholderText('0.00')[1]).toHaveValue(600)
    expect(screen.getByText('$600.00')).toBeInTheDocument()
  })

  it('removes one row and keeps the remaining typed amounts', async () => {
    await openFlexible()
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))
    let amounts = screen.getAllByPlaceholderText('0.00')
    fireEvent.change(amounts[1], { target: { value: '200' } })
    fireEvent.change(amounts[2], { target: { value: '600' } })
    fireEvent.change(amounts[3], { target: { value: '600' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove payment' })[1])
    amounts = screen.getAllByPlaceholderText('0.00')
    expect(amounts[1]).toHaveValue(200)
    expect(amounts[2]).toHaveValue(600)
  })
})
