import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CancelRefundDialog from '../CancelRefundDialog'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
import api from '@/lib/api'

const MIXED_PLAN = {
  totals: { card: 300, wallet: 50, cash_out: 70 },
  legs: [
    { paymentID: 'p-card', paidAt: '2026-11-10T00:00:00Z', paidWith: 'terminal', kind: 'card', processor: 'Stripe', amount: 300 },
    { paymentID: 'p-wallet', paidAt: '2026-11-20T00:00:00Z', paidWith: 'wallet', kind: 'wallet', processor: null, amount: 50 },
    { paymentID: 'p-cash', paidAt: '2026-11-01T00:00:00Z', paidWith: 'cash', kind: 'cash_out', processor: null, amount: 70 },
  ],
}

function renderDialog(props = {}) {
  const onConfirm = vi.fn()
  render(
    <CancelRefundDialog
      open
      onClose={vi.fn()}
      title="Cancel Purchase"
      itemName="Austin AODC"
      maxRefundable={420}
      planScope={{ scope: 'purchase', id: 'purchase-1' }}
      submitting={false}
      onConfirm={onConfirm}
      {...props}
    />,
  )
  return { onConfirm }
}

const confirmButton = () => screen.getByRole('button', { name: 'Confirm Cancellation' })

describe('CancelRefundDialog refund breakdown', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.post.mockResolvedValue({ success: true, data: MIXED_PLAN })
  })

  it('shows where each payment goes before anything is confirmed', async () => {
    renderDialog()
    const breakdown = await screen.findByRole('status', { name: 'Refund breakdown' })
    expect(api.post).toHaveBeenCalledWith('/api/payment/refund-plan', { scope: 'purchase', id: 'purchase-1', amount: 420 })
    expect(breakdown).toHaveTextContent('Back to the card (Stripe)')
    expect(breakdown).toHaveTextContent('$300.00')
    expect(breakdown).toHaveTextContent('Back to the wallet')
    expect(breakdown).toHaveTextContent('Hand back yourself (paid cash)')
    expect(breakdown).toHaveTextContent('$70.00 is not sent anywhere automatically')
    expect(confirmButton()).toBeEnabled()
  })

  it('a cash-only item says plainly that nothing goes to a card', async () => {
    api.post.mockResolvedValue({
      success: true,
      data: { totals: { card: 0, wallet: 0, cash_out: 420 }, legs: [{ paymentID: 'p', paidAt: null, paidWith: 'cash', kind: 'cash_out', processor: null, amount: 420 }] },
    })
    renderDialog()
    const breakdown = await screen.findByRole('status', { name: 'Refund breakdown' })
    expect(breakdown).not.toHaveTextContent('card')
    expect(breakdown).toHaveTextContent('$420.00 is not sent anywhere automatically')
  })

  it('confirm waits for the breakdown, then sends the choice and amount', async () => {
    let resolve
    api.post.mockReturnValue(new Promise((r) => (resolve = r)))
    const { onConfirm } = renderDialog()
    expect(await screen.findByText('Checking where the money goes…')).toBeInTheDocument()
    expect(confirmButton()).toBeDisabled()
    resolve({ success: true, data: MIXED_PLAN })
    await waitFor(() => expect(confirmButton()).toBeEnabled())
    await userEvent.setup().click(confirmButton())
    expect(onConfirm).toHaveBeenCalledWith('refund', 420)
  })

  it('a refused plan blocks the cancellation and shows why', async () => {
    api.post.mockResolvedValue({ success: false, error: 'Only $100.00 of these payments can still be refunded' })
    const { onConfirm } = renderDialog()
    expect(await screen.findByRole('alert')).toHaveTextContent('Only $100.00 of these payments can still be refunded')
    expect(confirmButton()).toBeDisabled()
    await userEvent.setup().click(confirmButton())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('re-plans for the new amount after it is edited', async () => {
    const user = userEvent.setup()
    renderDialog()
    await screen.findByRole('status', { name: 'Refund breakdown' })
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.type(input, '100')
    await waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/api/payment/refund-plan', { scope: 'purchase', id: 'purchase-1', amount: 100 }))
  })

  it('wallet credit and no-refund do not ask for a plan', async () => {
    const user = userEvent.setup()
    renderDialog()
    await screen.findByRole('status', { name: 'Refund breakdown' })
    api.post.mockClear()
    await user.click(screen.getByRole('radio', { name: /Credit to wallet/ }))
    expect(screen.queryByRole('status', { name: 'Refund breakdown' })).toBeNull()
    await user.click(screen.getByRole('radio', { name: /Cancel without refund/ }))
    await new Promise((r) => setTimeout(r, 350))
    expect(api.post).not.toHaveBeenCalled()
    expect(confirmButton()).toBeEnabled()
  })

  it('without a planScope it behaves as before (no preview request)', async () => {
    renderDialog({ planScope: null })
    await new Promise((r) => setTimeout(r, 350))
    expect(api.post).not.toHaveBeenCalled()
    expect(confirmButton()).toBeEnabled()
  })
})

describe('CancelRefundDialog cancelling without a refund', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.post.mockResolvedValue({ success: true, data: MIXED_PLAN })
  })

  it('warns that the money paid stays with the studio', async () => {
    const user = userEvent.setup()
    renderDialog({ planScope: null })
    expect(screen.queryByText(/stays with the studio/)).toBeNull()
    await user.click(screen.getByRole('radio', { name: /Cancel without refund/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('$420.00 the student paid stays with the studio')
    await user.click(screen.getByRole('radio', { name: /Credit to wallet/ }))
    expect(screen.queryByText(/stays with the studio/)).toBeNull()
  })

  it('says nothing when there was nothing to refund', () => {
    renderDialog({ planScope: null, maxRefundable: 0 })
    expect(screen.getByRole('radio', { name: /Cancel without refund/ })).toBeChecked()
    expect(screen.queryByText(/stays with the studio/)).toBeNull()
  })
})
