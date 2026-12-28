import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import CadanceInvoices, { downloadInvoicePdf } from '../CadanceInvoices'

const get = vi.fn()

const post = vi.fn()

vi.mock('@/lib/api', () => ({
  default: { get: (...args) => get(...args), post: (...args) => post(...args) },
  getApiBaseUrl: () => 'http://api.test',
}))

vi.mock('@/lib/auth', () => ({
  getToken: () => 'token-1',
  getEffectiveBranch: () => 'studio-1',
}))

const invoices = [
  {
    _id: 'inv-1',
    invoiceNumber: 'CAD-000001',
    type: 'subscription',
    issuedAt: '2026-11-12T00:00:00.000Z',
    periodStart: '2026-11-12T00:00:00.000Z',
    periodEnd: '2026-12-12T00:00:00.000Z',
    locationName: 'midtown',
    tax: 0,
    taxRate: 0,
    total: 399,
    snapshot: { billingTimezone: 'UTC' },
    lineItems: [{ code: 'core', description: 'Core subscription - midtown', amount: 399 }],
    linkedDocuments: [{ id: 'inv-3', invoiceNumber: 'CAD-000003', type: 'credit', total: -50 }],
  },
  {
    _id: 'inv-2',
    invoiceNumber: 'CAD-000002',
    type: 'overage',
    issuedAt: '2026-12-12T00:00:00.000Z',
    periodStart: '2026-11-12T00:00:00.000Z',
    periodEnd: '2026-12-12T00:00:00.000Z',
    tax: 0,
    total: 15,
    snapshot: { billingTimezone: 'UTC' },
    lineItems: [{ code: 'sms-overage', description: 'SMS overage (500 outbound segments over 4,000 included)', amount: 15 }],
  },
  {
    _id: 'inv-3',
    invoiceNumber: 'CAD-000003',
    type: 'credit',
    issuedAt: '2026-12-13T00:00:00.000Z',
    relatedInvoiceNumber: 'CAD-000001',
    reason: 'Goodwill credit',
    tax: 0,
    total: -50,
    lineItems: [{ code: 'credit', description: 'Credit for CAD-000001: Goodwill credit', amount: -50 }],
  },
]

describe('CadanceInvoices', () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
  })

  it('lists issued invoices with type, tax, totals, and linked corrections', async () => {
    get.mockResolvedValue({ success: true, data: { invoices } })
    render(<CadanceInvoices />)

    expect(await screen.findByText('CAD-000001')).toBeTruthy()
    expect(get).toHaveBeenCalledWith('/api/organisation/cadance-invoices?limit=100')
    const core = screen.getByText('CAD-000001').closest('tr')
    expect(within(core).getByText('Core subscription')).toBeTruthy()
    expect(within(core).getByText('$399.00')).toBeTruthy()
    expect(within(core).getByText('CAD-000003 linked')).toBeTruthy()
    expect(within(core).getByText('Nov 12, 2026 – Dec 11, 2026')).toBeTruthy()

    const overage = screen.getByText('CAD-000002').closest('tr')
    expect(within(overage).getByText('SMS usage')).toBeTruthy()
    expect(within(overage).getByText('$15.00')).toBeTruthy()
    expect(within(overage).getByText('All locations')).toBeTruthy()

    const credit = screen.getByText('CAD-000003').closest('tr')
    expect(within(credit).getByText('Credit note')).toBeTruthy()
    expect(within(credit).getByText('For CAD-000001')).toBeTruthy()
    expect(within(credit).getByText('-$50.00')).toBeTruthy()
  })

  it('locks the pay dialog while checkout is opening', async () => {
    get.mockResolvedValue({
      success: true,
      data: { invoices: [{ ...invoices[0], paymentStatus: 'unpaid' }] },
    })
    let finish
    post.mockImplementation(() => new Promise((resolve) => {
      finish = resolve
    }))
    const assign = vi.fn()
    const originalLocation = window.location
    Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, assign } })

    render(<CadanceInvoices cardCheckout />)
    fireEvent.click(await screen.findByText('Pay'))
    fireEvent.click(screen.getByText('Continue to payment'))

    expect(await screen.findAllByText('Opening checkout…')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Cancel' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Opening checkout…' }).disabled).toBe(true)

    finish({ success: true, data: { checkoutUrl: 'https://checkout.stripe.test/session' } })
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.stripe.test/session'))
    expect(screen.getByRole('button', { name: 'Opening checkout…' }).disabled).toBe(true)
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation })
  })

  it('shows Pay for unpaid invoices when sandbox checkout is on', async () => {
    get.mockResolvedValue({
      success: true,
      data: { invoices: [{ ...invoices[0], paymentStatus: 'unpaid' }, { ...invoices[2], paymentStatus: 'not_applicable' }] },
    })
    render(<CadanceInvoices cardCheckout />)
    const core = (await screen.findByText('CAD-000001')).closest('tr')
    expect(within(core).getByText('Unpaid')).toBeTruthy()
    expect(within(core).getByText('Pay')).toBeTruthy()
    const credit = screen.getByText('CAD-000003').closest('tr')
    expect(within(credit).queryByText('Pay')).toBeNull()
  })

  it('charges only what is due and hides Pay for credited or blocked invoices', async () => {
    get.mockResolvedValue({
      success: true,
      data: {
        invoices: [
          { ...invoices[0], paymentStatus: 'unpaid', amountDue: 349 },
          { ...invoices[1], paymentStatus: 'unpaid', amountDue: 0 },
          { ...invoices[1], _id: 'inv-4', invoiceNumber: 'CAD-000004', type: 'credit_purchase', paymentStatus: 'unpaid', amountDue: 15, paymentBlocked: 'unavailable' },
        ],
      },
    })
    render(<CadanceInvoices cardCheckout />)
    const core = (await screen.findByText('CAD-000001')).closest('tr')
    expect(within(core).getByText('Due $349.00')).toBeTruthy()
    const credited = screen.getByText('CAD-000002').closest('tr')
    expect(within(credited).getByText('Credited')).toBeTruthy()
    expect(within(credited).queryByText('Pay')).toBeNull()
    const blocked = screen.getByText('CAD-000004').closest('tr')
    expect(within(blocked).getByText('Unavailable')).toBeTruthy()
    expect(within(blocked).queryByText('Pay')).toBeNull()
    fireEvent.click(within(core).getByText('Pay'))
    expect(screen.getByText(/will charge \$349\.00/)).toBeTruthy()
  })

  it('shows line items and the tax line when an invoice is opened', async () => {
    get.mockResolvedValue({ success: true, data: { invoices } })
    render(<CadanceInvoices />)
    fireEvent.click(await screen.findByText('CAD-000002'))
    expect(screen.getByText('SMS overage (500 outbound segments over 4,000 included)')).toBeTruthy()
    expect(screen.getAllByText('Tax (0%)').length).toBe(1)
  })

  it('shows the empty state for trials', async () => {
    get.mockResolvedValue({ success: true, data: { invoices: [] } })
    render(<CadanceInvoices />)
    expect(await screen.findByText(/No Cadance invoices yet/)).toBeTruthy()
  })

  it('shows an error and retries', async () => {
    get.mockResolvedValueOnce({ success: false, error: 'Unable to load invoices' })
    get.mockResolvedValueOnce({ success: true, data: { invoices } })
    render(<CadanceInvoices />)
    expect(await screen.findByText('Unable to load invoices')).toBeTruthy()
    fireEvent.click(screen.getByText('Try again'))
    expect(await screen.findByText('CAD-000001')).toBeTruthy()
  })

  it('downloads the stored PDF with the signed-in token', async () => {
    const createObjectURL = vi.fn(() => 'blob:invoice')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true })
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
    })

    await downloadInvoicePdf(invoices[0], { fetchImpl })

    expect(fetchImpl).toHaveBeenCalledWith('http://api.test/api/organisation/cadance-invoices/inv-1/pdf', {
      headers: { Authorization: 'Bearer token-1', 'x-location-id': 'studio-1' },
      cache: 'no-store',
    })
    expect(click).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:invoice')
    click.mockRestore()
  })

  it('shows a download error from the server', async () => {
    get.mockResolvedValue({ success: true, data: { invoices } })
    const originalFetch = global.fetch
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ message: 'The invoice PDF is not available yet. Please try again shortly.' }),
    })
    render(<CadanceInvoices />)
    fireEvent.click(await screen.findByLabelText('Download CAD-000001'))
    await waitFor(() => expect(screen.getByText(/invoice PDF is not available yet/)).toBeTruthy())
    global.fetch = originalFetch
  })
})
