import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PaymentDueCard from '../PaymentDueCard'

// A payment link is sent from inside Pay Now, for whatever part of the balance is typed.

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, data: [] })),
    post: vi.fn(async () => ({ success: true, data: { amount: 200 } })),
  },
}))
vi.mock('@/lib/wallet', () => ({ fetchWalletBalance: vi.fn(async () => 0) }))
const processor = vi.hoisted(() => ({ ready: true }))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ ready: processor.ready, provider: processor.ready ? 'stripe' : null, loading: false }) }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }), toast: { success: vi.fn(), error: vi.fn() } }))
import api from '@/lib/api'

const target = { kind: 'package', enrollmentID: 'e1' }
const open = () => {
  render(<PaymentDueCard itemName="Silver" amountDue={713} customerID="c1" locationID="loc1" paymentType="package_purchase" paymentTarget={{ enrollmentID: 'e1' }} sendLinkTarget={target} onSuccess={() => {}} />)
  expect(screen.queryByRole('button', { name: /send link/i })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Pay Now' }))
  fireEvent.click(screen.getByRole('button', { name: 'Share Link' }))
}

describe('PaymentDueCard payment link', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    processor.ready = true
  })

  it('sends a link for the typed part of the balance and records no payment', async () => {
    open()
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '200' } })
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }))

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1))
    expect(api.post).toHaveBeenCalledWith('/api/payment-request', { customerID: 'c1', target: { ...target, amount: 200 }, channel: 'sms' })
  })

  it('will not send a link for more than is due', () => {
    open()
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '800' } })
    expect(screen.getByRole('button', { name: 'Send link' })).toBeDisabled()
    expect(screen.getByText(/can't ask for more than the \$713\.00 due/)).toBeTruthy()
  })

  it('is shown greyed out, with a note, when the studio has no card processor', () => {
    processor.ready = false
    render(<PaymentDueCard itemName="Silver" amountDue={713} customerID="c1" locationID="loc1" paymentType="package_purchase" paymentTarget={{ enrollmentID: 'e1' }} sendLinkTarget={target} onSuccess={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pay Now' }))
    expect(screen.getByRole('button', { name: 'Share Link' })).toBeDisabled()
    expect(screen.getByText(/Connect Stripe, Clover or Square in Settings → Integrations to send payment links/)).toBeTruthy()
  })
})
