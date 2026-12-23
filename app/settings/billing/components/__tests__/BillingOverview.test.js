import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import BillingOverview from '../BillingOverview'
import { buildBillingOverview, usagePeriodText } from '../overviewData'

vi.mock('@/components/dashboard/widgets/DonutChart', () => ({ default: () => null }))

const zone = 'America/New_York'
const jan = '2027-01-22T05:00:00.000Z'
const feb = '2027-02-10T05:00:00.000Z'

function term(id, plan, extra = {}) {
  const core = plan === 'core' || plan === 'core_kira' ? 399 : 0
  const kira = plan === 'core_kira' ? 299 : 0
  return {
    locationID: id,
    name: `studio ${id}`,
    subscription: plan,
    subscriptionLabel: plan,
    subscriptionOverride: plan === 'trial' ? 'inherit' : plan,
    termStatus: plan === 'trial' ? 'trial' : 'active',
    renewsAt: jan,
    currentPeriodEnd: jan,
    includedInBilling: plan !== 'none',
    charge: { core, kira, total: core + kira },
    ...extra,
  }
}

const trialSub = {
  status: 'trial',
  billingTimezone: zone,
  trialStartedAt: '2026-12-22T08:00:00.000Z',
  trialEndsAt: '2027-01-05T08:00:00.000Z',
}
const paidSub = { status: 'active', billingTimezone: zone, kiraEnabled: true }

describe('buildBillingOverview', () => {
  it('charges nothing in a trial and estimates the price afterwards', () => {
    const result = buildBillingOverview({ subscription: trialSub, terms: ['a', 'b', 'c'].map((id) => term(id, 'trial')) })
    expect(result.nextPayment.amount).toBe(0)
    expect(result.afterTrial).toBe(1197)
    expect(result.mix).toEqual([{ name: 'Trial', value: 3 }])
  })

  it('adds up mixed location subscriptions', () => {
    const terms = [term('a', 'core'), term('b', 'core_kira'), term('c', 'core_kira'), term('d', 'none')]
    const result = buildBillingOverview({ subscription: paidSub, terms })
    expect(result.monthlyTotal).toBe(1795)
    expect(result.nextPayment).toMatchObject({ amount: 1795, locations: 3, splitDates: false })
    expect(result.mix.map((row) => row.value)).toEqual([1, 2, 1])
  })

  it('counts only the earliest renewal when locations renew on different days', () => {
    const terms = [term('a', 'core', { renewsAt: feb }), term('b', 'core_kira')]
    const result = buildBillingOverview({ subscription: paidSub, terms })
    expect(result.nextPayment).toMatchObject({ at: jan, amount: 698, locations: 1, splitDates: true })
    expect(result.monthlyTotal).toBe(1097)
  })

  it('leaves out ending locations and a scheduled Kira removal from the next payment', () => {
    const terms = [
      term('a', 'core_kira', { subscriptionOverride: 'inherit' }),
      term('b', 'core', { termStatus: 'cancel_at_period_end', renewsAt: null }),
    ]
    const result = buildBillingOverview({ subscription: { ...paidSub, kiraCancelAtPeriodEnd: true }, terms })
    expect(result.nextPayment.amount).toBe(399)
  })

  it('shows the last included day of a paid usage cycle', () => {
    expect(usagePeriodText({ start: '2026-12-22T05:00:00.000Z', end: jan, trial: false }, zone)).toBe(
      'Dec 22, 2026 – Jan 21, 2027',
    )
    expect(usagePeriodText(null, zone)).toBe('—')
  })
})

describe('BillingOverview', () => {
  const usage = {
    cycle: { trial: true, start: trialSub.trialStartedAt, end: trialSub.trialEndsAt },
    allowance: { outboundSmsSegments: 100, trialAiCallMinutes: 15 },
    organisation: { outboundSmsSegments: 2, inboundSmsSegments: 0, connectedCallMinutes: 0.38, callCount: 1 },
    locations: [{ locationID: 'a', outboundSmsSegments: 2, connectedCallMinutes: 0.38, callCount: 1 }],
    alerts: [],
  }
  const base = {
    account: { name: 'dance studio', contact: 'Sneha', email: 's@x.test' },
    subscription: trialSub,
    usage,
    invoices: { rows: [], total: 0, loading: false, error: '' },
    familyPayments: 'Family payments',
    onNavigate: () => {},
  }
  const overview = buildBillingOverview({ subscription: trialSub, terms: [term('a', 'trial')], usage })

  it('shows trial dates, amounts, and usage', () => {
    const onNavigate = vi.fn()
    render(<BillingOverview {...base} overview={overview} onNavigate={onNavigate} />)
    expect(screen.getByText('Due during trial')).toBeTruthy()
    expect(screen.getByText('$399.00/mo')).toBeTruthy()
    expect(screen.getByText('Jan 5, 2027')).toBeTruthy()
    expect(screen.getByText('Started').nextSibling.textContent).toBe('Dec 22, 2026')
    expect(screen.getByText('98')).toBeTruthy()
    expect(screen.getByText('0 of 15')).toBeTruthy()
    fireEvent.click(screen.getByText('View invoices'))
    expect(onNavigate).toHaveBeenCalledWith('transactions')
  })

  it('does not show amounts while loading or after an error', () => {
    const { rerender } = render(<BillingOverview {...base} overview={overview} loading />)
    expect(screen.queryByText('Due during trial')).toBeNull()
    expect(screen.getByRole('status', { name: 'Loading billing details' })).toBeTruthy()
    expect(screen.getByRole('status', { name: 'Loading SMS usage' })).toBeTruthy()
    expect(screen.queryByText('SMS Segments')).toBeNull()
    rerender(<BillingOverview {...base} overview={overview} error="Unable to load billing details" />)
    expect(screen.getByText('Unable to load billing details')).toBeTruthy()
    expect(screen.queryByText('Due during trial')).toBeNull()
  })
})
