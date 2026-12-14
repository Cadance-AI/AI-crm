import { describe, expect, it } from 'vitest'
import { capabilityLocked, priceLabel } from '../billing'

describe('studio billing display rules', () => {
  it('keeps AI pages open while enforcement is off', () => {
    expect(
      capabilityLocked(
        { enforcement: false, legacy: false, capabilities: { messagingAi: false } },
        'messagingAi',
      ),
    ).toBe(false)
  })

  it('keeps legacy studios open even when a capability is off', () => {
    expect(
      capabilityLocked(
        { enforcement: true, legacy: true, capabilities: { phoneAi: false } },
        'phoneAi',
      ),
    ).toBe(false)
  })

  it('locks a capability only when enforcement is on and the plan turns it off', () => {
    expect(
      capabilityLocked(
        { enforcement: true, legacy: false, capabilities: { messagingAi: false, phoneAi: true } },
        'messagingAi',
      ),
    ).toBe(true)
    expect(
      capabilityLocked(
        { enforcement: true, legacy: false, capabilities: { messagingAi: false, phoneAi: true } },
        'phoneAi',
      ),
    ).toBe(false)
  })

  it('does not present an unapproved catalog price', () => {
    expect(priceLabel({ pricesApproved: false, monthlyPrice: null })).toBe('Price not set')
    expect(priceLabel({ pricesApproved: false, monthlyPrice: 199 })).toBe('Price not set')
  })

  it('shows a price only after it is approved', () => {
    expect(priceLabel({ pricesApproved: true, monthlyPrice: 449 })).toBe('$449')
  })
})
