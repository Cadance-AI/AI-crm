/**
 * Cadance Billing V1 — catalog and invoice math from the product SS.
 * One Core subscription + optional Kira add-on, priced per location.
 * Live card checkout is off; this powers Account & Billing UI and counters.
 */

export const CORE = {
  id: 'core',
  name: 'Core',
  kind: 'subscription',
  pricePerLocation: 399,
  outboundSmsIncluded: 3000,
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

export function outboundSmsAllowance({ kiraEnabled = false } = {}) {
  return CORE.outboundSmsIncluded + (kiraEnabled ? KIRA.outboundSmsIncluded : 0)
}

/**
 * Invoice lines for one billing cycle, per the V1 SS.
 * Voice minutes are tracked elsewhere; they never appear as a charge here.
 */
export function buildCadanceInvoicePreview({
  locationCount = 1,
  kiraEnabled = false,
  outboundSmsUsed = 0,
} = {}) {
  const locations = Math.max(0, Number(locationCount) || 0)
  const smsUsed = Math.max(0, Number(outboundSmsUsed) || 0)
  const perLocationAllowance = outboundSmsAllowance({ kiraEnabled })
  // Spec example is per location; N locations get N × the cycle allowance.
  const totalAllowance = perLocationAllowance * Math.max(locations, 1)
  const overage = Math.max(0, smsUsed - totalAllowance)
  const overageAmount = Number((overage * SMS_OVERAGE_RATE).toFixed(2))

  const lines = [
    {
      id: 'core',
      label: `Core subscription × ${locations} location${locations === 1 ? '' : 's'}`,
      amount: Number((CORE.pricePerLocation * locations).toFixed(2)),
    },
  ]
  if (kiraEnabled) {
    lines.push({
      id: 'kira',
      label: `Kira add-on × ${locations} location${locations === 1 ? '' : 's'}`,
      amount: Number((KIRA.pricePerLocation * locations).toFixed(2)),
    })
  }
  if (overage > 0) {
    lines.push({
      id: 'sms-overage',
      label: `SMS overage (${overage.toLocaleString()} segments × $${SMS_OVERAGE_RATE.toFixed(2)})`,
      amount: overageAmount,
    })
  }

  const total = Number(lines.reduce((sum, line) => sum + line.amount, 0).toFixed(2))

  return {
    lines,
    total,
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
