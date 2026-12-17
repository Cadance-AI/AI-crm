import {
  paymentProcessor,
  refundDestinationsFor,
  refundOutcome,
  refundActionLabel,
  refundRowLabel,
} from '@/lib/refund-destinations'

const values = (p) => refundDestinationsFor(p).map((d) => d.value)

describe('refundDestinationsFor', () => {
  it('a cash entry can be handed back, credited, or reversed as a mistake — never sent to a card', () => {
    expect(values({ method: 'cash', amount: 5940 })).toEqual(['cash', 'wallet', 'correction'])
  })

  it('cheque / other manual entries get the same choices as cash', () => {
    expect(values({ method: 'cheque', amount: 10 })).toEqual(['cash', 'wallet', 'correction'])
    expect(values({ method: 'other', amount: 10 })).toEqual(['cash', 'wallet', 'correction'])
  })

  it('a manually recorded "card" payment with no processor charge cannot go back to a card', () => {
    expect(values({ method: 'card', amount: 10 })).not.toContain('card')
  })

  it('a Stripe charge offers its own card first, and cash says the card is not refunded', () => {
    const p = { method: 'terminal', amount: 305, stripePaymentIntentId: 'pi_1' }
    const opts = refundDestinationsFor(p)
    expect(opts.map((d) => d.value)).toEqual(['card', 'wallet', 'cash'])
    expect(opts[0].label).toMatch(/Stripe/)
    expect(opts[2].hint).toMatch(/NOT refunded/)
    expect(opts.map((d) => d.value)).not.toContain('correction')
  })

  it('a Clover charge names Clover', () => {
    expect(refundDestinationsFor({ method: 'terminal', amount: 5, cloverChargeId: 'c' })[0].label).toMatch(/Clover/)
  })

  it('a wallet payment can only go back to the wallet', () => {
    expect(values({ method: 'wallet', amount: 699 })).toEqual(['wallet'])
  })

  it('each choice maps to the request the server expects', () => {
    const cash = refundDestinationsFor({ method: 'cash', amount: 1 })
    expect(cash.find((d) => d.value === 'correction').request).toEqual({ entryCorrection: true })
    expect(cash.find((d) => d.value === 'cash').request).toEqual({ method: 'cash' })
    const card = refundDestinationsFor({ method: 'terminal', amount: 1, stripePaymentIntentId: 'pi' })
    expect(card.find((d) => d.value === 'card').request).toEqual({ method: 'card' })
  })

  it('no payment, no choices', () => {
    expect(refundDestinationsFor(null)).toEqual([])
  })
})

describe('refundOutcome / refundActionLabel', () => {
  const cash = { method: 'cash', amount: 5940 }
  const card = { method: 'terminal', amount: 3970, stripePaymentIntentId: 'pi' }

  it('spells out the payment and where the money goes', () => {
    expect(refundOutcome(card, 'card', 835)).toBe(
      '$835.00 will be refunded through Stripe to the card used for the $3970.00 card terminal payment. No other payment is touched.',
    )
    expect(refundOutcome(card, 'cash', 10)).toMatch(/Nothing is sent to Stripe/)
    expect(refundOutcome(cash, 'correction', 5940)).toBe(
      'The $5940.00 cash payment will be reversed by $5940.00 as entered by mistake. No money moves.',
    )
    expect(refundOutcome(cash, 'wallet', 5)).toMatch(/wallet/)
    expect(refundOutcome(cash, null, 5)).toBeNull()
  })

  it('the button names the outcome', () => {
    expect(refundActionLabel('card', 835)).toBe('Refund $835.00 to card')
    expect(refundActionLabel('correction', 5940)).toBe('Reverse $5940.00 entry')
    expect(refundActionLabel('cash', 1)).toBe('Record $1.00 cash handed back')
    expect(refundActionLabel('', 1)).toBe('Issue Refund')
  })
})

describe('refundRowLabel', () => {
  it('labels new refunds by what happened', () => {
    expect(refundRowLabel({ type: 'refund', refundKind: 'correction', method: 'cash' }).label).toMatch(/no money moved/)
    expect(refundRowLabel({ type: 'refund', refundKind: 'cash_out', method: 'cash' }).label).toBe('cash handed back')
    expect(refundRowLabel({ type: 'refund', refundKind: 'card', method: 'card' }).label).toBe('Refunded to card')
  })

  it('flags a legacy "cash" refund that actually went to a card', () => {
    const row = { type: 'refund', method: 'cash', stripeRefunds: [{ paymentIntentId: 'pi', amount: 199 }] }
    expect(refundRowLabel(row)).toEqual({ label: 'Went to card (recorded as cash)', warning: true })
  })

  it('leaves legacy rows without card legs as their method, and ignores non-refunds', () => {
    expect(refundRowLabel({ type: 'refund', method: 'cash' })).toEqual({ label: 'cash' })
    expect(refundRowLabel({ type: 'refund', method: 'card', stripeRefunds: [{ amount: 1 }] })).toEqual({ label: 'card' })
    expect(refundRowLabel({ type: 'package_purchase', method: 'cash' })).toBeNull()
  })
})

describe('paymentProcessor', () => {
  it('reads the processor from the payment', () => {
    expect(paymentProcessor({ stripePaymentIntentId: 'pi' })).toBe('Stripe')
    expect(paymentProcessor({ cloverChargeId: 'c' })).toBe('Clover')
    expect(paymentProcessor({ method: 'cash' })).toBeNull()
  })
})
