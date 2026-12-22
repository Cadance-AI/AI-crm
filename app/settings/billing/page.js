'use client'

import { useEffect, useMemo, useState } from 'react'
import MainLayout from '@/components/layout/MainLayout'
import { getCurrentUser } from '@/lib/auth'
import api from '@/lib/api'
import AccountBillingShell from './components/AccountBillingShell'
import UsageMeter from './components/UsageMeter'
import InvoicesTab from './components/InvoicesTab'
import PlansTab from './components/PlansTab'
import TipsTab from './components/TipsTab'
import CadanceInvoicePreview from './components/CadanceInvoicePreview'
import LocationBillingList from './components/LocationBillingList'
import UsageByLocation, { AlertList } from './components/UsageByLocation'
import CadanceInvoices from './components/CadanceInvoices'
import { BouncedCheckFeeSettings } from './components/OverviewTab'
import {
  CORE,
  KIRA,
  SMS_OVERAGE_RATE,
  buildCadanceInvoicePreview,
  formatMoney,
  outboundSmsAllowance,
} from './components/billingData'

function countFrom(payload) {
  if (Array.isArray(payload)) return payload.length
  if (Array.isArray(payload?.data)) return payload.data.length
  if (Array.isArray(payload?.users)) return payload.users.length
  if (Array.isArray(payload?.locations)) return payload.locations.length
  return null
}

function ReservedSlot({ title, children }) {
  return (
    <section className="rounded-2xl border border-dashed border-border bg-card p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cadance Billing V1</p>
      <h2 className="mt-1 text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{children}</p>
    </section>
  )
}

export default function BillingPage() {
  const [active, setActive] = useState('overview')
  const [payments, setPayments] = useState([])
  const [activePackages, setActivePackages] = useState([])
  const [loadingBilling, setLoadingBilling] = useState(true)
  const [locationsUsed, setLocationsUsed] = useState(null)
  // Driven by Cadance owner admin (org.cadanceSubscription). Meters stay null until set/metered.
  const [kiraEnabled, setKiraEnabled] = useState(false)
  const [outboundSmsUsed, setOutboundSmsUsed] = useState(null)
  const [callMinutesUsed, setCallMinutesUsed] = useState(null)
  const [cadanceStatus, setCadanceStatus] = useState('trial')
  const [account, setAccount] = useState({ name: 'Studio', email: '', contact: '' })
  const [locationTerms, setLocationTerms] = useState([])
  const [billingSubscription, setBillingSubscription] = useState({})
  const [billingCatalog, setBillingCatalog] = useState(null)
  const [billingError, setBillingError] = useState('')
  const [usage, setUsage] = useState(null)
  const [usageError, setUsageError] = useState('')
  const [usageLoading, setUsageLoading] = useState(true)

  useEffect(() => {
    const user = getCurrentUser()
    setAccount({
      name: user?.organisationID?.name || user?.organisationName || user?.name || 'Studio',
      email: user?.email || '',
      contact: user?.name || '',
    })

    async function loadBillingData() {
      const [payRes, pkgRes, locationRes, cadanceRes, usageRes] = await Promise.all([
        api.get('/api/payment?limit=50'),
        api.get('/api/customer-package?status=active&limit=100'),
        api.get('/api/location?limit=200'),
        api.get('/api/organisation/cadance-subscription'),
        api.get('/api/organisation/cadance-usage'),
      ])
      if (usageRes.success) {
        setUsage(usageRes.data)
        const meteredSms = usageRes.data?.organisation?.outboundSmsSegments
        const meteredMinutes = usageRes.data?.organisation?.connectedCallMinutes
        if (meteredSms != null) setOutboundSmsUsed(meteredSms)
        if (meteredMinutes != null) setCallMinutesUsed(meteredMinutes)
      } else {
        setUsageError(usageRes.error || usageRes.message || 'Unable to load billing usage')
      }
      setUsageLoading(false)
      if (payRes.success) setPayments(payRes.data || [])
      if (pkgRes.success) setActivePackages(pkgRes.data || [])
      if (locationRes.success) setLocationsUsed(locationRes.pagination?.total ?? countFrom(locationRes.data))
      if (cadanceRes.success) {
        const sub = cadanceRes.data?.subscription || {}
        setKiraEnabled(Boolean(sub.kiraEnabled))
        setOutboundSmsUsed(sub.outboundSmsUsed ?? null)
        setCallMinutesUsed(sub.callMinutesUsed ?? null)
        setCadanceStatus(sub.status || 'trial')
        setBillingSubscription(sub)
        setLocationTerms(Array.isArray(cadanceRes.data?.locationTerms) ? cadanceRes.data.locationTerms : [])
        setBillingCatalog(cadanceRes.data?.catalog || null)
        if (cadanceRes.data?.locationCount != null) {
          setLocationsUsed(cadanceRes.data.locationCount)
        }
      } else {
        setBillingError(cadanceRes.error || cadanceRes.message || 'Unable to load billing details')
      }
      if (usageRes.success) {
        const meteredSms = usageRes.data?.organisation?.outboundSmsSegments
        const meteredMinutes = usageRes.data?.organisation?.connectedCallMinutes
        if (meteredSms != null) setOutboundSmsUsed(meteredSms)
        if (meteredMinutes != null) setCallMinutesUsed(meteredMinutes)
      }
      setLoadingBilling(false)
    }
    loadBillingData()
  }, [])

  const locationCount = locationsUsed == null ? 1 : Math.max(1, locationsUsed)
  const smsAllowance = usage?.allowance?.outboundSmsSegments ?? outboundSmsAllowance({ kiraEnabled }) * locationCount
  const invoicePreview = useMemo(
    () =>
      buildCadanceInvoicePreview({
        locationCount,
        kiraEnabled,
        outboundSmsUsed: outboundSmsUsed ?? 0,
      }),
    [locationCount, kiraEnabled, outboundSmsUsed],
  )

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  const totalCollected = payments
    .filter((p) => p.type !== 'refund' && p.status === 'completed' && new Date(p.createdAt) >= monthStart)
    .reduce((sum, p) => sum + Number(p.amount), 0)

  const outstanding = activePackages
    .filter((cp) => cp.paymentStatus !== 'paid')
    .reduce((sum, cp) => sum + Math.max(0, (cp.totalPaid ?? 0) - (cp.amountCollected ?? 0)), 0)

  return (
    <MainLayout title="Account & Billing" subtitle="Cadance Core, Kira, usage, and family payments">
      <AccountBillingShell active={active} onChange={setActive}>
        {active === 'overview' && (
          <>
            <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#ff7a59] text-sm font-semibold text-white">
                    {(account.name || 'S').slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-[22px] font-semibold leading-none text-[#33475b]">{account.name}</h2>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActive('plans')}
                    className="h-9 rounded-full border border-[#cbd6e2] bg-white px-4 text-sm font-medium text-[#33475b] hover:bg-[#f5f8fa]"
                  >
                    Manage subscriptions
                  </button>
                  <button
                    type="button"
                    onClick={() => setActive('locations')}
                    className="h-9 rounded-full border border-[#cbd6e2] bg-white px-4 text-sm font-medium text-[#33475b] hover:bg-[#f5f8fa]"
                  >
                    Manage locations
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Live Cadance checkout is off in V1"
                    className="h-9 rounded-full bg-[#ff7a59] px-4 text-sm font-semibold text-white"
                  >
                    Talk to Sales
                  </button>
                </div>
              </div>

              <p className="mt-4 text-sm text-[#516f90]">
                Primary contact: <span className="text-[#33475b]">{account.contact || '—'}</span>
                {account.email ? <span className="text-[#33475b]"> · {account.email}</span> : null}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
                <div>
                  <p className="text-sm text-[#516f90]">Your subscription</p>
                  <ul className="mt-3 space-y-2 text-sm text-[#33475b]">
                    <li className="capitalize">Status — {cadanceStatus}</li>
                    <li>
                      Core — {formatMoney(CORE.pricePerLocation)}/location/mo
                    </li>
                    <li>
                      Kira — {kiraEnabled ? 'enabled' : 'not enabled'} ({formatMoney(KIRA.pricePerLocation)}/location/mo)
                    </li>
                    <li>
                      {locationsUsed == null ? '—' : locationsUsed} location
                      {locationsUsed === 1 ? '' : 's'}
                    </li>
                  </ul>
                </div>
                <div>
                  <p className="text-sm text-[#516f90]">Your Next Payment</p>
                  <p className="mt-2 text-[28px] font-semibold leading-none text-[#33475b]">
                    {formatMoney(invoicePreview.total, { cents: true })}
                  </p>
                  <p className="mt-2 text-sm text-[#516f90]">
                    Preview: Core{kiraEnabled ? ' + Kira' : ''}
                    {invoicePreview.overageSegments > 0 ? ' + SMS overage' : ''}. Checkout is off.
                  </p>
                  <p className="mt-3 text-sm text-[#33475b]">No card on file</p>
                  <button
                    type="button"
                    onClick={() => setActive('transactions')}
                    className="mt-2 text-sm font-medium text-[#0091ae] hover:underline"
                  >
                    View invoices
                  </button>
                  <p className="mt-2 text-xs text-[#516f90]">
                    Family payments this month: {loadingBilling ? '—' : formatMoney(totalCollected)}. Outstanding:{' '}
                    {loadingBilling ? '—' : formatMoney(outstanding)}.
                  </p>
                </div>
                <div>
                  <p className="text-sm text-[#516f90]">Next Renewal</p>
                  <p className="mt-2 text-[28px] font-semibold leading-none text-[#33475b]">
                    {billingSubscription.nextRenewalAt
                      ? new Intl.DateTimeFormat('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          timeZone: billingSubscription.billingTimezone || undefined,
                        }).format(new Date(billingSubscription.nextRenewalAt))
                      : '—'}
                  </p>
                  <p className="mt-2 text-sm text-[#516f90]">Billed monthly per location once Cadance checkout is on.</p>
                  <p className="mt-1 text-sm text-[#516f90]">
                    SMS overage at ${SMS_OVERAGE_RATE.toFixed(2)}/outbound segment after the allowance.
                  </p>
                </div>
              </div>
            </section>

            <AlertList alerts={usage?.alerts} />

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <UsageMeter
                title="SMS Segments"
                used={outboundSmsUsed}
                limit={smsAllowance}
                unit="outbound segments"
                tier={
                  usage?.cycle?.trial
                    ? `${smsAllowance.toLocaleString()} outbound segments for the organisation during the trial`
                    : `${smsAllowance.toLocaleString()} outbound included (${kiraEnabled ? 'Core + Kira' : 'Core only'}) × locations`
                }
                primaryLabel="View usage"
                onPrimary={() => setActive('sms')}
                secondaryLabel="Manage usage"
                onSecondary={() => setActive('sms')}
                note="Inbound and outbound are tracked. Only outbound draws the allowance. Extra outbound segments cost $0.03 each."
              />
              <UsageMeter
                title="Call Minutes"
                used={callMinutesUsed}
                limit={null}
                unit="connected minutes"
                tier="Tracked for every connected call — staff and AI"
                primaryLabel="View usage"
                onPrimary={() => setActive('call-minutes')}
                secondaryLabel="Manage usage"
                onSecondary={() => setActive('call-minutes')}
                note="No voice charge in V1. A transfer from AI to staff counts as one call; connected time is counted once."
              />
            </div>
          </>
        )}

        {active === 'plans' && (
          <PlansTab kiraEnabled={kiraEnabled} locationCount={locationCount} />
        )}

        {active === 'locations' && (
          <LocationBillingList
            terms={locationTerms}
            subscription={billingSubscription}
            catalog={billingCatalog}
            loading={loadingBilling}
            error={billingError}
            usage={usage}
          />
        )}
        {active === 'sms' && (
          <div className="space-y-4">
            <UsageMeter
              title="SMS segments"
              used={outboundSmsUsed}
              limit={smsAllowance}
              unit="outbound segments"
              tier={`${smsAllowance.toLocaleString()} outbound included this cycle`}
              note="Track all inbound and outbound segments (staff, workflows, agents). Only outbound draws from the shared allowance. Overage is $0.03 per outbound segment."
            />
            <UsageByLocation usage={usage} mode="sms" loading={usageLoading} error={usageError} />
          </div>
        )}
        {active === 'call-minutes' && (
          <div className="space-y-4">
            <UsageMeter
              title="Call minutes"
              used={callMinutesUsed}
              limit={null}
              unit="minutes"
              tier="No voice pricing in V1"
              note="Track all connected inbound and outbound minutes by location — staff and AI. Shown on the account for visibility; $0 on the Cadance invoice."
            />
            <UsageByLocation usage={usage} mode="calls" loading={usageLoading} error={usageError} />
          </div>
        )}

        {active === 'transactions' && (
          <div className="space-y-4">
            <CadanceInvoicePreview
              locationCount={locationCount}
              kiraEnabled={kiraEnabled}
              outboundSmsUsed={outboundSmsUsed ?? 0}
              callMinutesUsed={callMinutesUsed}
            />
            <CadanceInvoices />
            <InvoicesTab payments={payments} loading={loadingBilling} />
          </div>
        )}
        {active === 'tips' && <TipsTab />}
        {active === 'payment-methods' && (
          <ReservedSlot title="Payment methods">
            Live Cadance card checkout is off in V1. This panel is reserved for the studio&apos;s saved card and Cadance invoices when charging is turned on. Family card charges stay on the student payment screens.
          </ReservedSlot>
        )}
        {active === 'company' && <BouncedCheckFeeSettings />}
      </AccountBillingShell>
    </MainLayout>
  )
}
