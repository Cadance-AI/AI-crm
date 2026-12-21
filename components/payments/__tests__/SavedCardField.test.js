import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import SavedCardField from '../SavedCardField'
import { useManualCardMode } from '@/lib/manualCardMode'
import { act } from '@testing-library/react'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
import api from '@/lib/api'
// Stripe.js is never loaded in tests: the card form is stubbed (see ManualCardEntry.test).
vi.mock('@/lib/stripeJs', () => ({ getStripeInstance: vi.fn(() => new Promise(() => {})) }))

const CARDS = [
  { id: 'pm_1', brand: 'visa', last4: '4242', expMonth: 4, expYear: 2029, savedAt: '2026-09-12T10:00:00.000Z' },
  { id: 'pm_2', brand: 'mastercard', last4: '8210', expMonth: 11, expYear: 2027, savedAt: null },
]

const props = {
  method: 'saved_card',
  locationID: 'loc-1',
  customerID: 'cust-1',
  cardToken: '',
  onCardChange: vi.fn(),
}

describe('SavedCardField', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    act(() => useManualCardMode.setState({ manual: false }))
  })

  it('renders nothing unless the saved-card method is chosen', () => {
    const { container } = render(<SavedCardField {...props} method="cash" />)
    expect(container).toBeEmptyDOMElement()
    expect(api.get).not.toHaveBeenCalled()
  })

  it('lists the customer saved cards for this location', async () => {
    api.get.mockResolvedValue({ success: true, data: CARDS })
    render(<SavedCardField {...props} />)

    await waitFor(() => expect(screen.getByRole('option', { name: /VISA •••• 4242/ })).toBeInTheDocument())
    expect(screen.getByRole('option', { name: /exp 04\/29/ })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /MASTERCARD •••• 8210/ })).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith(
      '/api/payments/stripe/customers/cust-1/cards?locationID=loc-1',
    )
  })

  // Otherwise staff face a blank dropdown with no clue why, and no way to fix it.
  // With no card on file, typing one in from the phone call is the way forward.
  it('with no saved cards, offers manual card entry straight away', async () => {
    api.get.mockImplementation(async (url) =>
      url.includes('/card-entry/config')
        ? { success: true, data: { publishableKey: 'pk_test', stripeAccountId: 'acct_1' } }
        : { success: true, data: [] },
    )
    render(<SavedCardField {...props} />)

    await waitFor(() => expect(screen.getByText(/No saved cards for this customer/)).toBeInTheDocument())
    expect(screen.getByText(/Enter the card they give you over the phone/)).toBeInTheDocument()
    expect(screen.getByTestId('manual-card-entry')).toBeInTheDocument()
  })

  it('offers "Enter card manually" alongside existing cards, and clears the pick while typing', async () => {
    const onCardChange = vi.fn()
    api.get.mockImplementation(async (url) =>
      url.includes('/card-entry/config')
        ? { success: true, data: { publishableKey: 'pk_test', stripeAccountId: 'acct_1' } }
        : { success: true, data: CARDS },
    )
    render(<SavedCardField {...props} cardToken="pm_1" onCardChange={onCardChange} />)

    const option = await screen.findByRole('option', { name: /Enter card manually/ })
    expect(screen.queryByTestId('manual-card-entry')).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: option.value } })

    expect(onCardChange).toHaveBeenCalledWith('')
    expect(screen.getByTestId('manual-card-entry')).toBeInTheDocument()

    // Cancelling goes back to the picker without charging anything new.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByTestId('manual-card-entry')).not.toBeInTheDocument()
  })

  it('asks for a customer first instead of loading forever', () => {
    render(<SavedCardField {...props} customerID={null} />)
    expect(screen.getByText(/Choose a customer first/)).toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()
  })

  // A single card is not a choice — preselect it so the charge cannot be submitted
  // with nothing attached.
  it('auto-selects when there is exactly one card', async () => {
    const onCardChange = vi.fn()
    api.get.mockResolvedValue({ success: true, data: [CARDS[0]] })
    render(<SavedCardField {...props} onCardChange={onCardChange} />)

    await waitFor(() => expect(onCardChange).toHaveBeenCalledWith('pm_1'))
  })

  // Two cards can read identically without it; the date is what tells them apart.
  it('shows when a card was saved', async () => {
    api.get.mockResolvedValue({ success: true, data: CARDS })
    render(<SavedCardField {...props} />)

    await waitFor(() => expect(screen.getByRole('option', { name: /saved 12 Sep/ })).toBeInTheDocument())
  })

  it('omits the date for a card that has none, rather than printing Invalid Date', async () => {
    api.get.mockResolvedValue({ success: true, data: [CARDS[1]] })
    render(<SavedCardField {...props} />)

    const option = await screen.findByRole('option', { name: /MASTERCARD/ })
    expect(option.textContent).not.toMatch(/saved|Invalid/)
  })

  it('does not auto-select when there is a real choice to make', async () => {
    const onCardChange = vi.fn()
    api.get.mockResolvedValue({ success: true, data: CARDS })
    render(<SavedCardField {...props} onCardChange={onCardChange} />)

    await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument())
    expect(onCardChange).not.toHaveBeenCalled()
  })

  it('says so when the customer has no location to charge against', () => {
    render(<SavedCardField {...props} locationID={null} />)
    expect(screen.getByText(/No location on this customer/)).toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()
  })

  describe('when staff picked the "Manual card" tile', () => {
    const CONFIG = { success: true, data: { publishableKey: 'pk_test', stripeAccountId: 'acct_1' } }
    const routes = (cards) => async (url) => (url.includes('/card-entry/config') ? CONFIG : { success: true, data: cards })
    beforeEach(() => act(() => useManualCardMode.setState({ manual: true })))

    it('shows the card entry form straight away, not the saved-card list', async () => {
      api.get.mockImplementation(routes(CARDS))
      render(<SavedCardField {...props} />)

      expect(await screen.findByTestId('manual-card-entry')).toBeInTheDocument()
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })

    // Otherwise the form could quietly charge an older card while staff are still typing.
    it('drops a saved card that was already picked', async () => {
      const onCardChange = vi.fn()
      api.get.mockImplementation(routes(CARDS))
      render(<SavedCardField {...props} cardToken="pm_1" onCardChange={onCardChange} />)

      await waitFor(() => expect(onCardChange).toHaveBeenCalledWith(''))
    })

    it('never auto-picks the only saved card', async () => {
      const onCardChange = vi.fn()
      api.get.mockImplementation(routes([CARDS[0]]))
      render(<SavedCardField {...props} onCardChange={onCardChange} />)

      await screen.findByTestId('manual-card-entry')
      expect(onCardChange).not.toHaveBeenCalledWith('pm_1')
    })

    it('autopay card pickers (followPicker={false}) ignore it', async () => {
      api.get.mockImplementation(routes(CARDS))
      render(<SavedCardField {...props} followPicker={false} />)

      expect(await screen.findByRole('combobox')).toBeInTheDocument()
      expect(screen.queryByTestId('manual-card-entry')).not.toBeInTheDocument()
    })
  })
})
