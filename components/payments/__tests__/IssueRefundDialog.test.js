import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import IssueRefundDialog from '../IssueRefundDialog'

vi.mock('@/lib/api', () => ({ default: { post: vi.fn() } }))
const toast = { success: vi.fn(), error: vi.fn() }
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }))
import api from '@/lib/api'

// Mark Stevenson's $5,940 cash entry and his Austin AODC Stripe charge (Woodlands, Dec 2026).
const CASH_ENTRY = { _id: 'pay-cash', type: 'event_purchase', amount: 5940, method: 'cash', status: 'completed', createdAt: '2026-12-07T18:00:00Z', refundableRemaining: 5940 }
const STRIPE_CHARGE = { _id: 'pay-austin', type: 'event_purchase', amount: 3970, method: 'terminal', status: 'completed', createdAt: '2026-12-04T19:48:07Z', stripePaymentIntentId: 'pi_austin', refundableRemaining: 3135 }
const WALLET_PAY = { _id: 'pay-wallet', type: 'event_purchase', amount: 699, method: 'wallet', status: 'completed', createdAt: '2026-12-05T20:23:00Z', refundableRemaining: 699 }

function open(payment) {
  const onSuccess = vi.fn()
  const onClose = vi.fn()
  render(<IssueRefundDialog open payment={payment} customerID="cust-1" onSuccess={onSuccess} onClose={onClose} />)
  return { onSuccess, onClose }
}

describe('IssueRefundDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.post.mockResolvedValue({ success: true, data: {} })
  })

  it('a cash entry offers no card option, and nothing is pre-selected', () => {
    open(CASH_ENTRY)
    const radios = screen.getAllByRole('radio')
    expect(radios.map((r) => r.value)).toEqual(['cash', 'wallet', 'correction'])
    expect(radios.every((r) => !r.checked)).toBe(true)
    expect(screen.queryByText(/Back to the card/)).toBeNull()
    expect(screen.getByText(/recorded, no card charge/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Issue Refund' })).toBeDisabled()
  })

  it('reversing the mistaken cash entry: shows the outcome, then sends entryCorrection for that payment only', async () => {
    const user = userEvent.setup()
    const { onSuccess } = open(CASH_ENTRY)
    await user.click(screen.getByRole('radio', { name: /Entered by mistake/ }))

    expect(screen.getByRole('status')).toHaveTextContent(
      'The $5940.00 cash payment will be reversed by $5940.00 as entered by mistake. No money moves.',
    )
    await user.click(screen.getByRole('button', { name: 'Reverse $5940.00 entry' }))

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1))
    expect(api.post).toHaveBeenCalledWith('/api/payment/refund', {
      customerID: 'cust-1',
      paymentID: 'pay-cash',
      entryCorrection: true,
      amount: 5940,
      notes: undefined,
    })
    expect(onSuccess).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('Entry reversed.')
  })

  it('cash handed back on a cash entry sends method cash and says nothing goes to a card', async () => {
    const user = userEvent.setup()
    open(CASH_ENTRY)
    await user.click(screen.getByRole('radio', { name: /Cash handed back/ }))
    expect(screen.getByRole('status')).toHaveTextContent(/Nothing is sent to any card/)
    await user.click(screen.getByRole('button', { name: 'Record $5940.00 cash handed back' }))
    await waitFor(() => expect(api.post).toHaveBeenCalled())
    expect(api.post.mock.calls[0][1]).toMatchObject({ paymentID: 'pay-cash', method: 'cash' })
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('enrollmentID')
  })

  it('a Stripe charge: card refund names Stripe, defaults to what is left, and posts method card for that payment', async () => {
    const user = userEvent.setup()
    open(STRIPE_CHARGE)
    expect(screen.getAllByRole('radio').map((r) => r.value)).toEqual(['card', 'wallet', 'cash'])
    expect(screen.getByRole('spinbutton')).toHaveValue(3135)

    await user.click(screen.getByRole('radio', { name: /Back to the card \(Stripe\)/ }))
    expect(screen.getByRole('status')).toHaveTextContent(
      '$3135.00 will be refunded through Stripe to the card used for the $3970.00 card terminal payment. No other payment is touched.',
    )
    await user.click(screen.getByRole('button', { name: 'Refund $3135.00 to card' }))
    await waitFor(() => expect(api.post).toHaveBeenCalled())
    expect(api.post.mock.calls[0][1]).toEqual({ customerID: 'cust-1', paymentID: 'pay-austin', method: 'card', amount: 3135, notes: undefined })
  })

  it('choosing cash on a Stripe charge warns that the card is NOT refunded', async () => {
    const user = userEvent.setup()
    open(STRIPE_CHARGE)
    await user.click(screen.getByRole('radio', { name: /Cash handed back/ }))
    expect(screen.getByText(/The card is NOT refunded/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/Nothing is sent to Stripe/)
  })

  it('a wallet payment can only go back to the wallet', () => {
    open(WALLET_PAY)
    expect(screen.getAllByRole('radio').map((r) => r.value)).toEqual(['wallet'])
  })

  it('an amount above what is left blocks submission and hides the outcome', async () => {
    const user = userEvent.setup()
    open(STRIPE_CHARGE)
    await user.click(screen.getByRole('radio', { name: /Back to the card/ }))
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.type(input, '3136')
    expect(screen.getByText(/Only \$3135.00 is left to refund/)).toBeInTheDocument()
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('button', { name: 'Issue Refund' })).toBeDisabled()
  })

  it('a server refusal is shown and the dialog stays open', async () => {
    const user = userEvent.setup()
    api.post.mockResolvedValue({ success: false, error: 'This payment has already been fully refunded' })
    const { onClose } = open(CASH_ENTRY)
    await user.click(screen.getByRole('radio', { name: /Cash handed back/ }))
    await user.click(screen.getByRole('button', { name: /Record/ }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This payment has already been fully refunded'))
    expect(onClose).not.toHaveBeenCalled()
  })
})
