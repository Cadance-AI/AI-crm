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
import UsageByLocation from './components/UsageByLocation'
import BillingOverview from './components/BillingOverview'
import { buildBillingOverview, usagePeriodText } from './components/overviewData'
import { averageCall, daysLeft } from './components/usageDetails'
import CadanceInvoices from './components/CadanceInvoices'
import { Bone, CardSkeleton, MeterSkeleton } from './components/BillingSkeletons'
import { BouncedCheckFeeSettings } from './components/OverviewTab'
import {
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
  const [invoices, setInvoices] = useState({ rows: [], total: 0, loading: true, error: '' })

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
        if (cadanceRes.data?.name) setAccount((current) => ({ ...current, name: cadanceRes.data.name }))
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

      // Listing invoices also issues any that are due, so it runs after the subscription is settled.
      const invoiceRes = await api.get('/api/organisation/cadance-invoices?limit=100')
      const rows = Array.isArray(invoiceRes.data?.invoices) ? invoiceRes.data.invoices : []
      setInvoices({
        rows: invoiceRes.success ? rows : [],
        total: invoiceRes.data?.total ?? rows.length,
        loading: false,
        error: invoiceRes.success ? '' : invoiceRes.error || 'Unable to load invoices',
      })
    }
    loadBillingData()
  }, [])

  const locationCount = locationsUsed == null ? 1 : Math.max(1, locationsUsed)
  const smsAllowance = usage?.allowance?.outboundSmsSegments ?? outboundSmsAllowance({ kiraEnabled }) * locationCount
  const invoicePreview = useMemo(
    () => {
      const preview = buildCadanceInvoicePreview({
        locationCount,
        kiraEnabled,
        outboundSmsUsed: outboundSmsUsed ?? 0,
      })
      const mixed = cadanceStatus !== 'trial' && locationTerms.some(
        (term) => term.subscriptionOverride && term.subscriptionOverride !== 'inherit',
      )
      if (!mixed) return preview

      const visible = locationTerms.filter((term) => term.termStatus !== 'ended' || term.includedInBilling)
      const coreLocations = visible.filter((term) => Number(term.charge?.core || 0) > 0).length
      const kiraLocations = visible.filter((term) => Number(term.charge?.kira || 0) > 0).length
      const overageLine = preview.lines.find((line) => line.id === 'sms-overage')
      const lines = [
        {
          id: 'core',
          label: `Core subscription × ${coreLocations} location${coreLocations === 1 ? '' : 's'}`,
          amount: visible.reduce((sum, term) => sum + Number(term.charge?.core || 0), 0),
        },
      ]
      if (kiraLocations > 0) {
        lines.push({
          id: 'kira',
          label: `Kira add-on × ${kiraLocations} location${kiraLocations === 1 ? '' : 's'}`,
          amount: visible.reduce((sum, term) => sum + Number(term.charge?.kira || 0), 0),
        })
      }
      if (overageLine) lines.push(overageLine)
      return {
        ...preview,
        lines,
        total: Number(lines.reduce((sum, line) => sum + line.amount, 0).toFixed(2)),
        coreLocations,
        kiraLocations,
        mixed: true,
      }
    },
    [locationCount, kiraEnabled, outboundSmsUsed, locationTerms, cadanceStatus],
  )

  const overview = useMemo(
    () => buildBillingOverview({
      subscription: billingSubscription,
      terms: locationTerms,
      usage,
      catalog: billingCatalog,
      locationCount: locationsUsed ?? 0,
    }),
    [billingSubscription, locationTerms, usage, billingCatalog, locationsUsed],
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
          <BillingOverview
            account={account}
            overview={overview}
            subscription={billingSubscription}
            usage={usage}
            invoices={invoices}
            loading={loadingBilling}
            error={billingError}
            usageError={usageError}
            familyPayments={
              loadingBilling ? (
                <Bone className="mx-auto h-5 w-80 max-w-full" />
              ) : (
                <div className="flex flex-wrap justify-center gap-x-8 gap-y-1 text-center">
                  <span>
                    Family payments this month{' '}
                    <span className="ml-1 font-medium text-[#33475b]">{formatMoney(totalCollected, { cents: true })}</span>
                  </span>
                  <span>
                    Outstanding from families{' '}
                    <span className="ml-1 font-medium text-[#33475b]">{formatMoney(outstanding, { cents: true })}</span>
                  </span>
                </div>
              )
            }
            onNavigate={setActive}
          />
        )}

        {active === 'plans' && (
          <PlansTab
            kiraEnabled={kiraEnabled}
            locationCount={locationCount}
            coreLocations={invoicePreview.mixed ? invoicePreview.coreLocations : null}
            kiraLocations={invoicePreview.mixed ? invoicePreview.kiraLocations : null}
            locations={overview.locations}
            timeZone={overview.timeZone}
            loading={loadingBilling}
            error={billingError}
          />
        )}

        {active === 'locations' && (
          <LocationBillingList
            terms={locationTerms}
            subscription={billingSubscription}
            catalog={billingCatalog}
            loading={loadingBilling}
            error={billingError}
            usage={usage}
            overview={overview}
          />
        )}
        {active === 'sms' && (
          <div className="space-y-4">
            {usageLoading ? <MeterSkeleton label="Loading SMS usage" /> : <UsageMeter
              title="SMS segments"
              used={outboundSmsUsed}
              limit={smsAllowance}
              unit="outbound segments"
              tier={`${smsAllowance.toLocaleString()} outbound included ${overview.trial ? 'for the whole trial' : 'this cycle'}`}
              stats={usage ? [
                { label: 'Remaining', value: overview.sms.remaining.toLocaleString() },
                { label: 'Usage period', value: usagePeriodText(usage.cycle, overview.timeZone) },
                { label: 'Days left', value: daysLeft(usage.cycle) ?? '—' },
              ] : []}
              note="Track all inbound and outbound segments (staff, workflows, agents). Only outbound draws from the shared allowance. Overage is $0.03 per outbound segment."
            />}
            <UsageByLocation usage={usage} mode="sms" loading={usageLoading} error={usageError} />
          </div>
        )}
        {active === 'call-minutes' && (
          <div className="space-y-4">
            {usageLoading ? <MeterSkeleton label="Loading call usage" /> : <UsageMeter
              title="Call minutes"
              used={callMinutesUsed}
              limit={null}
              unit="minutes"
              tier="No voice pricing in V1"
              stats={usage ? [
                {
                  label: overview.calls.aiLimit != null ? 'AI minutes in trial' : 'AI minutes',
                  value: overview.calls.aiLimit != null
                    ? `${overview.calls.aiMinutes} of ${overview.calls.aiLimit}`
                    : overview.calls.aiMinutes.toLocaleString(),
                },
                { label: 'Average call', value: averageCall(usage.activity?.organisation) },
                { label: 'Usage period', value: usagePeriodText(usage.cycle, overview.timeZone) },
              ] : []}
              note="Track all connected inbound and outbound minutes by location — staff and AI. Shown on the account for visibility; $0 on the Cadance invoice."
            />}
            <UsageByLocation usage={usage} mode="calls" loading={usageLoading} error={usageError} />
          </div>
        )}

        {active === 'transactions' && (
          <div className="space-y-4">
            {loadingBilling ? <CardSkeleton label="Loading invoice preview" className="h-56" /> : <CadanceInvoicePreview
              preview={invoicePreview.mixed ? invoicePreview : null}
              locationCount={locationCount}
              kiraEnabled={kiraEnabled}
              outboundSmsUsed={outboundSmsUsed ?? 0}
              callMinutesUsed={callMinutesUsed}
              trial={overview.trial}
            />}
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
