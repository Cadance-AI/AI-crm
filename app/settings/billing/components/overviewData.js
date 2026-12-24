import { CORE, KIRA } from './billingData'

const MIX = [
  { id: 'trial', name: 'Trial' },
  { id: 'core', name: 'Core only' },
  { id: 'core_kira', name: 'Core + Kira' },
  { id: 'none', name: 'No subscription' },
  { id: 'ended', name: 'Ended' },
]

const money = (value) => Number(Number(value || 0).toFixed(2))

export function formatBillingDate(value, timeZone) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const options = { month: 'short', day: 'numeric', year: 'numeric' }
  try {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: timeZone || undefined }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-US', options).format(date)
  }
}

/** Monthly price of one location at its own subscription, ignoring any trial. */
function monthlyPrice(term, subscription, prices) {
  const override = term.subscriptionOverride || 'inherit'
  if (override === 'none') return 0
  const kira = override === 'core_kira' || (override === 'inherit' && Boolean(subscription.kiraEnabled))
  const list = prices.core + (kira ? prices.kira : 0)
  if (subscription.discountType === 'percentage' && Number(subscription.discountValue) > 0) {
    return money(list * (1 - Math.min(100, Number(subscription.discountValue)) / 100))
  }
  if (subscription.discountType === 'fixed' && Number(subscription.discountValue) > 0) {
    return money(Math.max(0, list - Number(subscription.discountValue)))
  }
  return list
}

/** What a location is charged when it renews. A scheduled Kira removal is not renewed. */
function renewalCharge(term, subscription) {
  const inherits = (term.subscriptionOverride || 'inherit') === 'inherit'
  const kiraEnds = subscription.kiraCancelAtPeriodEnd && inherits
  return Number(term.charge?.core || 0) + (kiraEnds ? 0 : Number(term.charge?.kira || 0))
}

/** Numbers shown on the Account & Billing overview. */
export function buildBillingOverview({ subscription = {}, terms = [], usage = null, catalog = null, locationCount = 0 } = {}) {
  const status = subscription.status || 'trial'
  const trial = status === 'trial'
  const timeZone = subscription.billingTimezone
  const prices = {
    core: catalog?.core?.pricePerLocation ?? CORE.pricePerLocation,
    kira: catalog?.kira?.pricePerLocation ?? KIRA.pricePerLocation,
  }
  const usageByLocation = new Map((usage?.locations || []).map((row) => [String(row.locationID), row]))

  const locations = terms
    .filter((term) => term.termStatus !== 'ended' || term.includedInBilling)
    .map((term) => {
      const used = usageByLocation.get(String(term.locationID))
      return {
        id: String(term.locationID),
        name: term.name || 'Location',
        plan: term.subscription || (term.termStatus === 'trial' ? 'trial' : 'none'),
        label: term.subscriptionLabel || '—',
        charge: money(term.charge?.total),
        afterTrial: money(monthlyPrice(term, subscription, prices)),
        onTrial: term.termStatus === 'trial' || trial,
        renewsAt: term.renewsAt || null,
        endsAt: term.termStatus === 'cancel_at_period_end' ? term.currentPeriodEnd : null,
        outboundSms: Number(used?.outboundSmsSegments || 0),
        callMinutes: Number(used?.connectedCallMinutes || 0),
        callCount: Number(used?.callCount || 0),
      }
    })

  const mix = MIX.map(({ id, name }) => ({
    name,
    value: locations.filter((location) => location.plan === id).length,
  })).filter((row) => row.value > 0)

  // Locations can renew on different days, so the next payment covers only the earliest one.
  const renewing = trial
    ? []
    : terms.filter((term) => term.renewsAt && term.termStatus !== 'trial' && renewalCharge(term, subscription) > 0)
  const nextPaymentAt = renewing.length
    ? renewing.map((term) => term.renewsAt).sort((a, b) => new Date(a) - new Date(b))[0]
    : null
  const nextDay = formatBillingDate(nextPaymentAt, timeZone)
  const dueNext = renewing.filter((term) => formatBillingDate(term.renewsAt, timeZone) === nextDay)

  const afterTrial = locations.length
    ? locations.reduce((sum, location) => sum + location.afterTrial, 0)
    : locationCount * monthlyPrice({ subscriptionOverride: subscription.kiraEnabled ? 'core_kira' : 'core' }, subscription, prices)

  const used = Number(usage?.organisation?.outboundSmsSegments || 0)
  const allowance = Number(usage?.allowance?.outboundSmsSegments || 0)

  return {
    status,
    trial,
    timeZone,
    locations,
    mix,
    prices: {
      core: prices.core,
      kira: prices.kira,
      smsOverageRate: catalog?.smsOverageRate ?? usage?.prices?.smsOverageRate ?? null,
      callMinuteRate: catalog?.callMinuteRate ?? usage?.prices?.callMinuteRate ?? null,
    },
    discountLabel:
      subscription.discountType === 'percentage' && Number(subscription.discountValue) > 0
        ? `${Number(subscription.discountValue)}% off Core and Kira${subscription.discountReason ? ` · ${subscription.discountReason}` : ''}`
        : subscription.discountType === 'fixed' && Number(subscription.discountValue) > 0
          ? `$${Number(subscription.discountValue).toFixed(2)} off each location${subscription.discountReason ? ` · ${subscription.discountReason}` : ''}`
          : '',
    monthlyTotal: money(locations.reduce((sum, location) => sum + location.charge, 0)),
    afterTrial: money(afterTrial),
    nextPayment: {
      at: nextPaymentAt,
      amount: money(dueNext.reduce((sum, term) => sum + renewalCharge(term, subscription), 0)),
      locations: dueNext.length,
      splitDates: dueNext.length < renewing.length,
    },
    sms: {
      remaining: usage?.organisation?.remainingSmsSegments ?? Math.max(0, allowance - used),
      inbound: Number(usage?.organisation?.inboundSmsSegments || 0),
      overageSegments: Number(usage?.organisation?.overageSegments || 0),
      overageAmount: money(usage?.organisation?.overageAmount),
    },
    calls: {
      count: Number(usage?.organisation?.callCount || 0),
      aiMinutes: Number(usage?.organisation?.aiConnectedCallMinutes || 0),
      aiLimit: usage?.allowance?.trialAiCallMinutes ?? null,
    },
  }
}

/** Paid cycles end at the start of the next one, so show the last included day. */
export function usagePeriodText(cycle, timeZone) {
  if (!cycle?.start || !cycle?.end) return '—'
  const end = cycle.trial ? cycle.end : new Date(new Date(cycle.end).getTime() - 1)
  return `${formatBillingDate(cycle.start, timeZone)} – ${formatBillingDate(end, timeZone)}`
}
