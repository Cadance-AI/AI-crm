/**
 * Cadance Billing V1 — catalog and invoice math from the product SS.
 * One Core subscription + optional Kira add-on, priced per location.
 * This powers the Account & Billing UI and counters.
 */

export const CORE = {
  id: 'core',
  name: 'Core',
  kind: 'subscription',
  pricePerLocation: 399,
  outboundSmsIncluded: 3000,
  callMinutesIncluded: 1000,
  description: 'The CRM. Includes 3,000 outbound SMS segments per billing cycle.',
  includes: [
    'Full CRM for the studio',
    '3,000 outbound SMS segments per location / cycle',
    'Inbound + outbound SMS tracked',
    'Call minutes tracked (no voice charge in V1)',
  ],
}

export const KIRA = {
  id: 'kira',
  name: 'Kira',
  kind: 'add_on',
  pricePerLocation: 299,
  outboundSmsIncluded: 1000,
  callMinutesIncluded: 500,
  description:
    'Optional AI texting and calling. Adds 1,000 outbound SMS segments per cycle, for 4,000 total with Core.',
  includes: [
    'AI texting and calling (Kira)',
    '+1,000 outbound SMS segments per location / cycle',
    'Same add-on structure for future agents',
  ],
}

/** @deprecated use CORE / KIRA — kept so older imports do not break */
export const PLAN_CATALOG = [CORE, KIRA]

export const SMS_OVERAGE_RATE = 0.03
/** Temporary purchase price until the owner can edit the catalog. */
export const CALL_MINUTE_RATE = 0.05
export const CREDIT_PURCHASE_MIN = 10
export const CREDIT_PURCHASE_MAX = 10000

/** Mirrors the backend quote: a charge that would fall below the minimum gets one more credit. */
export function creditQuote(kind, amount, rates = {}) {
  const paid = Math.round(Number(amount) * 100) / 100
  if (!Number.isFinite(paid)) return null
  if (kind !== 'sms' && kind !== 'minutes') return null
  const rate = kind === 'sms'
    ? Number(rates.smsSegment ?? rates.smsOverageRate ?? SMS_OVERAGE_RATE)
    : Number(rates.callMinute ?? rates.callMinuteRate ?? CALL_MINUTE_RATE)
  if (!(rate > 0)) return null
  const minimum = Number(rates.minimum ?? rates.creditPurchaseMin ?? CREDIT_PURCHASE_MIN)
  const maximum = Number(rates.maximum ?? rates.creditPurchaseMax ?? CREDIT_PURCHASE_MAX)
  const chargeFor = (count) => Math.round(count * rate * 100) / 100
  let quantity = Math.floor((paid + 1e-9) / rate)
  if (quantity > 0 && paid >= minimum && chargeFor(quantity) < minimum) {
    const next = Math.max(quantity + 1, Math.ceil(minimum / rate - 1e-9))
    if (chargeFor(next) <= maximum) quantity = next
  }
  return { kind, quantity, unit: kind === 'sms' ? 'segments' : 'minutes', rate, charge: chargeFor(quantity) }
}

const roundMoney = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100

/** Same discount rules as the backend: a fixed discount comes off Core first, then Kira. */
export function locationDiscount({ core = 0, kira = 0, discountType, discountValue } = {}) {
  const value = Number(discountValue) || 0
  if (value <= 0) return 0
  if (discountType === 'percentage') {
    const keep = 1 - Math.min(100, value) / 100
    return roundMoney(core - roundMoney(core * keep) + kira - roundMoney(kira * keep))
  }
  if (discountType === 'fixed') return roundMoney(Math.min(core + kira, value))
  return 0
}

export function discountLine({ amount, discountType, discountValue }) {
  const label = discountType === 'percentage'
    ? `Discount (${Math.min(100, Number(discountValue))}% off Core and Kira)`
    : `Discount ($${Number(discountValue).toFixed(2)} off each location)`
  return { id: 'discount', label, amount: -roundMoney(amount) }
}

export function outboundSmsAllowance({ kiraEnabled = false, catalog = null } = {}) {
  const core = catalog?.core?.outboundSmsIncluded ?? CORE.outboundSmsIncluded
  const kira = catalog?.kira?.outboundSmsIncluded ?? KIRA.outboundSmsIncluded
  return core + (kiraEnabled ? kira : 0)
}

/**
 * Invoice lines for one billing cycle, per the V1 SS.
 * Voice minutes are tracked elsewhere; they never appear as a charge here.
 */
export function buildCadanceInvoicePreview({
  locationCount = 1,
  kiraEnabled = false,
  outboundSmsUsed = 0,
  catalog = null,
  overageSegments = null,
  discountType = 'none',
  discountValue = 0,
} = {}) {
  const locations = Math.max(0, Number(locationCount) || 0)
  const smsUsed = Math.max(0, Number(outboundSmsUsed) || 0)
  const corePrice = Number(catalog?.core?.pricePerLocation ?? CORE.pricePerLocation)
  const kiraPrice = Number(catalog?.kira?.pricePerLocation ?? KIRA.pricePerLocation)
  const smsRate = Number(catalog?.smsOverageRate ?? SMS_OVERAGE_RATE)
  const perLocationAllowance = outboundSmsAllowance({ kiraEnabled, catalog })
  // Spec example is per location; N locations get N × the cycle allowance.
  const totalAllowance = perLocationAllowance * Math.max(locations, 1)
  // The backend counts overage per studio, so its figure wins when it is available.
  const overage = overageSegments != null ? Math.max(0, Number(overageSegments) || 0) : Math.max(0, smsUsed - totalAllowance)
  const overageAmount = Number((overage * smsRate).toFixed(2))

  const lines = [
    {
      id: 'core',
      label: `Core subscription × ${locations} location${locations === 1 ? '' : 's'}`,
      amount: Number((corePrice * locations).toFixed(2)),
    },
  ]
  if (kiraEnabled) {
    lines.push({
      id: 'kira',
      label: `Kira add-on × ${locations} location${locations === 1 ? '' : 's'}`,
      amount: Number((kiraPrice * locations).toFixed(2)),
    })
  }
  const discount = roundMoney(locations * locationDiscount({
    core: corePrice,
    kira: kiraEnabled ? kiraPrice : 0,
    discountType,
    discountValue,
  }))
  if (discount > 0) lines.push(discountLine({ amount: discount, discountType, discountValue }))
  if (overage > 0) {
    lines.push({
      id: 'sms-overage',
      label: `SMS overage (${overage.toLocaleString()} segments × $${smsRate.toFixed(2)})`,
      amount: overageAmount,
    })
  }

  const total = Number(lines.reduce((sum, line) => sum + line.amount, 0).toFixed(2))

  return {
    lines,
    total,
    discount,
    totalAllowance,
    overageSegments: overage,
    overageAmount,
    voiceCharge: 0,
  }
}

export const INITIAL_CUSTOMERS = []
export const INVOICES = []

export function formatMoney(value, { cents = false } = {}) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents ? 2 : 0,
    minimumFractionDigits: cents ? 2 : 0,
  }).format(Number(value) || 0)
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

export function statusClass(status) {
  if (status === 'Active' || status === 'Paid') return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
  if (status === 'Trial') return 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400'
  return 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400'
}
