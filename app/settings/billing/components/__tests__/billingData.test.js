import { describe, expect, it } from 'vitest'
import {
  CORE,
  KIRA,
  SMS_OVERAGE_RATE,
  buildCadanceInvoicePreview,
  outboundSmsAllowance,
  creditQuote,
} from '../billingData'

describe('Cadance Billing V1 catalog', () => {
  it('prices Core and Kira per location from the SS', () => {
    expect(CORE.pricePerLocation).toBe(399)
    expect(KIRA.pricePerLocation).toBe(299)
    expect(CORE.outboundSmsIncluded).toBe(3000)
    expect(KIRA.outboundSmsIncluded).toBe(1000)
    expect(SMS_OVERAGE_RATE).toBe(0.03)
    expect(CORE.callMinutesIncluded).toBe(1000)
    expect(KIRA.callMinutesIncluded).toBe(500)
  })

  it('SMS allowance is 3000 on Core and 4000 with Kira', () => {
    expect(outboundSmsAllowance({ kiraEnabled: false })).toBe(3000)
    expect(outboundSmsAllowance({ kiraEnabled: true })).toBe(4000)
  })

  it('$10 buys 334 SMS segments so the charge meets the minimum, and 200 call minutes', () => {
    expect(creditQuote('sms', 10)).toMatchObject({ quantity: 334, charge: 10.02 })
    expect(creditQuote('minutes', 10)).toMatchObject({ quantity: 200, charge: 10 })
  })

  it('rounds down above the minimum and never rounds up past the maximum', () => {
    expect(creditQuote('sms', 20)).toMatchObject({ quantity: 666, charge: 19.98 })
    expect(creditQuote('sms', 10, { minimum: 10, maximum: 10 })).toMatchObject({ quantity: 333, charge: 9.99 })
    expect(creditQuote('sms', 5)).toMatchObject({ quantity: 166, charge: 4.98 })
  })
})

describe('buildCadanceInvoicePreview', () => {
  it('takes a percentage discount off Core and Kira only', () => {
    const preview = buildCadanceInvoicePreview({
      locationCount: 1, kiraEnabled: true, overageSegments: 100, discountType: 'percentage', discountValue: 10,
    })
    expect(preview.lines.find((l) => l.id === 'discount').amount).toBe(-69.8)
    expect(preview.total).toBe(631.2)
  })

  it('takes a fixed discount off each location, up to its price', () => {
    const preview = buildCadanceInvoicePreview({ locationCount: 2, discountType: 'fixed', discountValue: 50 })
    expect(preview.total).toBe(698)
    expect(buildCadanceInvoicePreview({ locationCount: 1, discountType: 'fixed', discountValue: 1000 }).total).toBe(0)
  })

  it('matches the SS example: 1 location, Core + Kira, 4500 outbound SMS → $713', () => {
    const preview = buildCadanceInvoicePreview({
      locationCount: 1,
      kiraEnabled: true,
      outboundSmsUsed: 4500,
    })
    expect(preview.lines.map((l) => l.id)).toEqual(['core', 'kira', 'sms-overage'])
    expect(preview.lines[0].amount).toBe(399)
    expect(preview.lines[1].amount).toBe(299)
    expect(preview.overageSegments).toBe(500)
    expect(preview.overageAmount).toBe(15)
    expect(preview.total).toBe(713)
    expect(preview.voiceCharge).toBe(0)
  })

  it('Core only with no overage has a single line', () => {
    const preview = buildCadanceInvoicePreview({
      locationCount: 2,
      kiraEnabled: false,
      outboundSmsUsed: 1000,
    })
    expect(preview.lines).toHaveLength(1)
    expect(preview.lines[0].amount).toBe(798)
    expect(preview.total).toBe(798)
    expect(preview.overageSegments).toBe(0)
  })

  it('never adds a voice charge even when minutes are tracked elsewhere', () => {
    const preview = buildCadanceInvoicePreview({
      locationCount: 1,
      kiraEnabled: false,
      outboundSmsUsed: 0,
    })
    expect(preview.voiceCharge).toBe(0)
    expect(preview.lines.every((l) => l.id !== 'voice')).toBe(true)
  })
})
