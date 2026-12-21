import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import { useState } from 'react'
import ManualCardEntry from '../ManualCardEntry'
import SavedCardField from '../SavedCardField'
import { useManualCardMode } from '@/lib/manualCardMode'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('@/lib/stripeJs', () => ({ getStripeInstance: vi.fn() }))
import api from '@/lib/api'
import { getStripeInstance } from '@/lib/stripeJs'

// A stand-in for Stripe.js: the real card field is an iframe from js.stripe.com that
// cannot run in jsdom, and there is no Stripe test environment to hit.
function fakeStripe({ createPaymentMethod } = {}) {
  const handlers = {}
  const card = {
    on: vi.fn((event, fn) => { handlers[event] = fn }),
    mount: vi.fn(),
    destroy: vi.fn(),
    clear: vi.fn(),
    // What Stripe fires as staff type: complete once number, expiry, CVC and ZIP are valid.
    type: (e) => act(() => handlers.change(e)),
  }
  const elementsCreate = vi.fn(() => card)
  const stripe = {
    elements: vi.fn(() => ({ create: elementsCreate })),
    createPaymentMethod: vi.fn(createPaymentMethod || (async () => ({ paymentMethod: { id: 'pm_new' } }))),
  }
  return { stripe, card, elementsCreate }
}

const CONFIG = { success: true, data: { publishableKey: 'pk_test_1', stripeAccountId: 'acct_studio' } }
const SAVED = { id: 'pm_new', brand: 'visa', last4: '4242', expMonth: 12, expYear: 2030, savedAt: '2026-12-21T10:00:00.000Z' }

async function renderReady(props = {}, stripeOpts) {
  const fake = fakeStripe(stripeOpts)
  getStripeInstance.mockResolvedValue(fake.stripe)
  const onSaved = vi.fn()
  const utils = render(<ManualCardEntry locationID="loc-1" customerID="cust-1" onSaved={onSaved} {...props} />)
  await waitFor(() => expect(fake.card.mount).toHaveBeenCalled())
  return { ...fake, onSaved, ...utils }
}

describe('ManualCardEntry', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockResolvedValue(CONFIG)
  })

  it("mounts Stripe's card field on the studio's connected account, with ZIP", async () => {
    const { elementsCreate } = await renderReady()

    expect(api.get).toHaveBeenCalledWith('/api/payments/stripe/card-entry/config?locationID=loc-1')
    expect(getStripeInstance).toHaveBeenCalledWith('pk_test_1', 'acct_studio')
    expect(elementsCreate).toHaveBeenCalledWith('card', expect.objectContaining({ hidePostalCode: false }))
  })

  it('keeps Save disabled until the card details are complete', async () => {
    const { card } = await renderReady()
    const save = screen.getByRole('button', { name: 'Save card' })
    expect(save).toBeDisabled()

    card.type({ complete: false, error: { message: 'Your card number is incomplete.' } })
    expect(save).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('Your card number is incomplete.')

    card.type({ complete: true })
    expect(save).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('saves the card and hands it back — sending only the pm_ id, never card details', async () => {
    api.post.mockResolvedValue({ success: true, data: SAVED })
    const { stripe, card, onSaved } = await renderReady()

    card.type({ complete: true })
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(SAVED))
    expect(stripe.createPaymentMethod).toHaveBeenCalledWith({ type: 'card', card })
    expect(api.post).toHaveBeenCalledWith('/api/payments/stripe/customers/cust-1/cards', {
      locationID: 'loc-1',
      paymentMethodId: 'pm_new',
    })
    expect(card.clear).toHaveBeenCalled()
  })

  it("shows Stripe's own message when the card is rejected before it reaches us", async () => {
    const { card, onSaved } = await renderReady({}, {
      createPaymentMethod: async () => ({ error: { message: 'Your card number is invalid.' } }),
    })

    card.type({ complete: true })
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Your card number is invalid.')
    expect(api.post).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    // Staff can fix the typo and try again.
    expect(screen.getByRole('button', { name: 'Save card' })).toBeEnabled()
  })

  it('shows the decline / 3D Secure reason from the server and lets staff retry', async () => {
    api.post.mockResolvedValue({ success: false, error: "This card's bank requires the cardholder to verify it (3D Secure)…" })
    const { card, onSaved } = await renderReady()

    card.type({ complete: true })
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/3D Secure/)
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Save card' })).toBeEnabled()
  })

  it('cannot be saved twice while the first save is in flight', async () => {
    let finish
    api.post.mockReturnValue(new Promise((r) => { finish = r }))
    const { card, stripe } = await renderReady()

    card.type({ complete: true })
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    const busy = await screen.findByRole('button', { name: 'Saving card…' })
    expect(busy).toBeDisabled()
    fireEvent.click(busy)
    expect(stripe.createPaymentMethod).toHaveBeenCalledTimes(1)

    await act(async () => finish({ success: true, data: SAVED }))
  })

  it('explains why when the location cannot take manual entry (no Stripe, no key)', async () => {
    api.get.mockResolvedValue({ success: false, error: 'No active Stripe connection for this location' })
    render(<ManualCardEntry locationID="loc-1" customerID="cust-1" onSaved={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('No active Stripe connection for this location')
    expect(screen.queryByRole('button', { name: 'Save card' })).not.toBeInTheDocument()
    expect(getStripeInstance).not.toHaveBeenCalled()
  })

  it('says so when Stripe.js cannot load', async () => {
    getStripeInstance.mockRejectedValue(new Error("Couldn't load Stripe's card form — check your connection and try again."))
    render(<ManualCardEntry locationID="loc-1" customerID="cust-1" onSaved={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(/Couldn't load Stripe's card form/)
  })

  it('tears the card field down when closed', async () => {
    const { card, unmount } = await renderReady()
    unmount()
    expect(card.destroy).toHaveBeenCalled()
  })
})

// The whole "Manual card" path as a form sees it: the tile puts SavedCardField in manual
// mode, staff type and save the card, and the form ends up holding its pm_ id as the card
// to charge with method "saved_card".
describe('Manual card inside a payment form', () => {
  function Form({ onCard }) {
    const [card, setCard] = useState('')
    return (
      <SavedCardField
        method="saved_card"
        locationID="loc-1"
        customerID="cust-1"
        cardToken={card}
        onCardChange={(id) => { setCard(id); onCard(id) }}
      />
    )
  }

  beforeEach(() => {
    vi.clearAllMocks()
    act(() => useManualCardMode.setState({ manual: true }))
    api.get.mockImplementation(async (url) => (url.includes('/card-entry/config') ? CONFIG : { success: true, data: [] }))
  })

  it('saves the typed card, selects it for the charge, and shows it back to staff', async () => {
    const fake = fakeStripe()
    getStripeInstance.mockResolvedValue(fake.stripe)
    api.post.mockResolvedValue({ success: true, data: SAVED })
    const onCard = vi.fn()
    const before = useManualCardMode.getState().savedVersion
    render(<Form onCard={onCard} />)

    await waitFor(() => expect(fake.card.mount).toHaveBeenCalled())
    fake.card.type({ complete: true })
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))

    expect(await screen.findByTestId('manual-card-saved')).toHaveTextContent(/VISA •••• 4242 — exp 12\/30/)
    expect(onCard).toHaveBeenLastCalledWith('pm_new')
    // Other card pickers on screen (e.g. autopay) are told to refresh.
    expect(useManualCardMode.getState().savedVersion).toBe(before + 1)

    // Staff can still change their mind and type another card.
    fireEvent.click(screen.getByRole('button', { name: 'Use a different card' }))
    expect(onCard).toHaveBeenLastCalledWith('')
    expect(await screen.findByTestId('manual-card-entry')).toBeInTheDocument()
  })
})

