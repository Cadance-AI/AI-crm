import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CreateEventPurchaseDialog } from '../EventsPurchases'

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/wallet/')) return { success: true, data: { balance: 700 } }
      if (String(url).includes('/api/customer')) {
        return { success: true, data: [{ _id: 'kaley', name: 'Kaley' }] }
      }
      return { success: true, data: [] }
    }),
    post: vi.fn(),
  },
}))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ provider: null }) }))

async function openFlexible1400() {
  render(<CreateEventPurchaseDialog open onClose={() => {}} initialCustomerID="kaley" initialCustomerName="Kaley" />)
  fireEvent.change(screen.getByPlaceholderText('e.g. AODC New Jersey 2026'), { target: { value: 'Flex edge check' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add custom item' }))
  fireEvent.change(screen.getByPlaceholderText('Custom item name'), { target: { value: 'Flex 1400' } })
  const price = screen.getAllByRole('spinbutton').find((el) => el.value === '0')
  fireEvent.change(price, { target: { value: '1400' } })
  fireEvent.click(screen.getByRole('button', { name: /Next: Payment/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Flexible' }))
  await screen.findByText('Future payments')
}

describe('Events & Products: flexible payment amounts stay as typed', () => {
  beforeEach(() => vi.clearAllMocks())

  it('keeps the first payment at $200 when the second payment is changed to $600', async () => {
    await openFlexible1400()
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))
    const amounts = screen.getAllByPlaceholderText('0.00')
    fireEvent.change(amounts[1], { target: { value: '200' } })
    fireEvent.change(amounts[2], { target: { value: '600' } })
    expect(amounts[1]).toHaveValue(200)
    expect(amounts[2]).toHaveValue(600)
    expect(screen.getByText('$600.00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create schedule' })).toBeDisabled()
  })

  it('keeps a typed $600 when another payment is added', async () => {
    await openFlexible1400()
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[1], { target: { value: '600' } })
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))
    const amounts = screen.getAllByPlaceholderText('0.00')
    expect(amounts[1]).toHaveValue(600)
    expect(amounts[2]).toHaveValue(800)
  })

  it('does not rewrite a typed future payment when the initial payment changes', async () => {
    await openFlexible1400()
    const amounts = screen.getAllByPlaceholderText('0.00')
    fireEvent.change(amounts[1], { target: { value: '600' } })
    fireEvent.change(amounts[0], { target: { value: '200' } })
    expect(screen.getAllByPlaceholderText('0.00')[1]).toHaveValue(600)
    expect(screen.getByText('$600.00')).toBeInTheDocument()
  })

  it('puts the leftover on a blank future payment when the initial payment changes', async () => {
    await openFlexible1400()
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[0], { target: { value: '700' } })
    expect(screen.getAllByPlaceholderText('0.00')[1]).toHaveValue(700)
    expect(screen.getByText('$0.00')).toBeInTheDocument()
  })

  it('keeps Create schedule disabled when a balanced future payment has no due date', async () => {
    await openFlexible1400()
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[1], { target: { value: '1400' } })
    expect(screen.getByText('$0.00')).toBeInTheDocument()
    expect(screen.getByText('Every future payment needs a due date.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create schedule' })).toBeDisabled()
  })

  it('keeps typed amounts when wallet fills the initial payment', async () => {
    await openFlexible1400()
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[1], { target: { value: '600' } })
    fireEvent.click(screen.getByRole('button', { name: 'Wallet' }))
    const amounts = screen.getAllByPlaceholderText('0.00')
    expect(amounts[0]).toHaveValue(700)
    expect(amounts[1]).toHaveValue(600)
  })
})
