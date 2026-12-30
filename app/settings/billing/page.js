'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import MainLayout from '@/components/layout/MainLayout'
import { getCurrentUser, getEffectiveBranch, isAuthenticated } from '@/lib/auth'
import api from '@/lib/api'
import { displayName } from '@/lib/displayName'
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
import CreditPurchase from './components/CreditPurchase'
import CheckoutNotice from './components/CheckoutNotice'
import PaymentMethods, { cardLabel } from './components/PaymentMethods'
import { Bone, CardSkeleton, MeterSkeleton } from './components/BillingSkeletons'
import { BouncedCheckFeeSettings } from './components/OverviewTab'
import TrialBillingPanel from '@/components/trial/TrialBillingPanel'
import { useTrial } from '@/lib/hooks/useTrial'
import {
  buildCadanceInvoicePreview,
  discountLine,
  formatMoney,
  outboundSmsAllowance,
} from './components/billingData'

const DEMO_TRIAL_TABS = ['overview', 'plans', 'locations', 'sms', 'call-minutes']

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
  const [billingScope, setBillingScope] = useState(null)
  const [billingError, setBillingError] = useState('')
  const [usage, setUsage] = useState(null)
  const [usageError, setUsageError] = useState('')
  const [usageLoading, setUsageLoading] = useState(true)
  const [invoices, setInvoices] = useState({ rows: [], total: 0, loading: true, error: '' })
  const [credits, setCredits] = useState(null)
  const [creditLocation, setCreditLocation] = useState('')
  const [checkoutNotice, setCheckoutNotice] = useState(null)
  const [paymentMethods, setPaymentMethods] = useState({ data: null, loading: true, error: '' })
  const router = useRouter()
  const trialSession = useTrial()

  const loadPaymentMethods = async () => {
    const res = await api.get('/api/organisation/cadance-payment-methods')
    setPaymentMethods(res.success
      ? { data: res.data, loading: false, error: '' }
      : { data: null, loading: false, error: res.error || res.message || 'Unable to load payment methods' })
  }

  useEffect(() => {
    if (isAuthenticated()) loadPaymentMethods()
  }, [])

  useEffect(() => {
    const syncBranch = () => setCreditLocation(getEffectiveBranch() || '')
    syncBranch()
    window.addEventListener('branch-change', syncBranch)
    return () => window.removeEventListener('branch-change', syncBranch)
  }, [])

  useEffect(() => {
    if (!isAuthenticated()) return
    const user = getCurrentUser()
    setAccount({
      name: user?.organisationID?.name || user?.organisationName || user?.name || 'Studio',
      email: user?.email || '',
      contact: user?.name || '',
    })

    async function loadBillingData() {
      const [payRes, pkgRes, locationRes, cadanceRes, usageRes, creditRes] = await Promise.all([
        api.get('/api/payment?limit=50'),
        api.get('/api/customer-package?status=active&limit=100'),
        api.get('/api/location?limit=200'),
        api.get('/api/organisation/cadance-subscription'),
        api.get('/api/organisation/cadance-usage'),
        api.get('/api/organisation/cadance-credits'),
      ])
      if (creditRes.success) setCredits(creditRes.data)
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
        setBillingScope(cadanceRes.data?.scope || { type: 'organisation' })
        if (cadanceRes.data?.scope?.type === 'location' && cadanceRes.data.scope.locationName) {
          setAccount((current) => ({ ...current, name: cadanceRes.data.scope.locationName }))
        } else if (cadanceRes.data?.name) setAccount((current) => ({ ...current, name: cadanceRes.data.name }))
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

  useEffect(() => {
    // Signed out: MainLayout keeps this link and login brings the user back to it.
    if (!isAuthenticated()) return
    const params = new URLSearchParams(window.location.search)
    const checkout = params.get('checkout')
    const sessionId = params.get('session_id')
    if (checkout === 'cancel') {
      setCheckoutNotice({
        tone: 'warning',
        title: 'Checkout cancelled',
        detail: 'The Cadance invoice is still unpaid, and no credits were added.',
      })
      setActive('transactions')
      router.replace('/settings/billing')
      return
    }
    if (checkout === 'card_cancel') {
      setCheckoutNotice({ tone: 'warning', title: 'Card setup cancelled', detail: 'Your payment methods were not changed.' })
      setActive('payment-methods')
      router.replace('/settings/billing')
      return
    }
    if (checkout === 'card' && sessionId) {
      let stopped = false
      setActive('payment-methods')
      setCheckoutNotice({ tone: 'pending', title: 'Saving card', detail: 'Checking the card setup with Stripe.' })
      api.post('/api/organisation/cadance-payment-methods/confirm', { sessionId }).then(async (res) => {
        if (stopped) return
        const saved = res.data?.profile
        setCheckoutNotice(res.success && saved
          ? {
              tone: 'success',
              title: 'Card saved',
              detail: saved.autopay
                ? `${cardLabel(saved.card)} will pay new invoices automatically.`
                : `${cardLabel(saved.card)} is saved. Automatic payments are off.`,
            }
          : { tone: 'error', title: 'Card not saved', detail: res.error || res.message || 'Please try adding the card again.' })
        await loadPaymentMethods()
        router.replace('/settings/billing')
      })
      return () => {
        stopped = true
      }
    }
    if (checkout !== 'success' || !sessionId) return
    let cancelled = false
    setCheckoutNotice({
      tone: 'pending',
      title: 'Confirming payment',
      detail: 'Checking the sandbox checkout before this studio is updated.',
    })
    async function confirmCheckout() {
      const res = await api.post('/api/organisation/cadance-checkout/confirm', { sessionId })
      if (cancelled) return
      if (res.success && res.data?.paid) {
        const credit = res.data?.credit
        const quantity = Number(credit?.quantity || 0)
        const unit = credit?.kind === 'minutes' ? 'call minutes' : 'SMS credits'
        const invoice = res.data?.invoiceNumber ? ` Invoice ${res.data.invoiceNumber} is paid.` : ''
        setCheckoutNotice(res.data?.duplicateRefunded
          ? {
              tone: 'warning',
              title: 'Duplicate payment refunded',
              detail: `This invoice was already paid, so the second payment was refunded.${invoice}`,
            }
          : {
              tone: 'success',
              title: 'Payment received',
              detail: credit && quantity > 0
                ? `${quantity.toLocaleString()} ${unit} were added to this studio.${invoice}`
                : `The Cadance invoice is paid.${invoice}`,
            })
        setActive('transactions')
        const [creditRes, invoiceRes, usageRes] = await Promise.all([
          api.get('/api/organisation/cadance-credits'),
          api.get('/api/organisation/cadance-invoices?limit=100'),
          api.get('/api/organisation/cadance-usage'),
        ])
        if (creditRes.success) setCredits(creditRes.data)
        if (usageRes.success) setUsage(usageRes.data)
        if (invoiceRes.success) {
          const rows = Array.isArray(invoiceRes.data?.invoices) ? invoiceRes.data.invoices : []
          setInvoices({
            rows,
            total: invoiceRes.data?.total ?? rows.length,
            loading: false,
            error: '',
          })
        }
      } else {
        setCheckoutNotice({
          tone: 'error',
          title: 'Payment not confirmed',
          detail: res.error || res.message || 'The invoice stays unpaid until checkout succeeds.',
        })
      }
      router.replace('/settings/billing')
    }
    confirmCheckout()
    return () => {
      cancelled = true
    }
  }, [router])

  const locationCount = locationsUsed == null ? 1 : Math.max(1, locationsUsed)
  const smsAllowance = usage?.allowance?.outboundSmsSegments ?? outboundSmsAllowance({ kiraEnabled }) * locationCount
  const callLimit = usage?.allowance?.callMinutes ?? null
  const studioChoices = credits?.locations || usage?.locations || []
  const scopedLocation = billingScope?.type === 'location' ? String(billingScope.locationID || '') : ''
  const activeCreditLocation = scopedLocation || creditLocation
  const creditStudio = studioChoices.find((row) => String(row.locationID) === String(activeCreditLocation))
  const cardCheckout = Boolean(credits?.payment?.cardCheckout)
  const overageSegments = usage?.organisation?.overageSegments ?? null
  const reloadUsage = async () => {
    const [usageRes, creditRes] = await Promise.all([
      api.get('/api/organisation/cadance-usage'),
      api.get('/api/organisation/cadance-credits'),
    ])
    if (usageRes.success) {
      setUsage(usageRes.data)
      if (usageRes.data?.organisation?.outboundSmsSegments != null) setOutboundSmsUsed(usageRes.data.organisation.outboundSmsSegments)
      if (usageRes.data?.organisation?.connectedCallMinutes != null) setCallMinutesUsed(usageRes.data.organisation.connectedCallMinutes)
    }
    if (creditRes.success) setCredits(creditRes.data)
  }
  const discountType = billingSubscription.discountType || 'none'
  const discountValue = Number(billingSubscription.discountValue) || 0
  const invoicePreview = useMemo(
    () => {
      const preview = buildCadanceInvoicePreview({
        locationCount,
        kiraEnabled,
        outboundSmsUsed: outboundSmsUsed ?? 0,
        catalog: billingCatalog,
        overageSegments,
        discountType,
        discountValue,
      })
      const mixed = cadanceStatus !== 'trial' && locationTerms.some(
        (term) => term.subscriptionOverride && term.subscriptionOverride !== 'inherit',
      )
      if (!mixed) return preview

      const visible = locationTerms.filter((term) => term.termStatus !== 'ended' || term.includedInBilling)
      const listCore = (term) => Number(term.charge?.listCore ?? term.charge?.core ?? 0)
      const listKira = (term) => Number(term.charge?.listKira ?? term.charge?.kira ?? 0)
      const sum = (pick) => Number(visible.reduce((total, term) => total + pick(term), 0).toFixed(2))
      const coreLocations = visible.filter((term) => listCore(term) > 0).length
      const kiraLocations = visible.filter((term) => listKira(term) > 0).length
      const overageLine = preview.lines.find((line) => line.id === 'sms-overage')
      const lines = [
        {
          id: 'core',
          label: `Core subscription × ${coreLocations} location${coreLocations === 1 ? '' : 's'}`,
          amount: sum(listCore),
        },
      ]
      if (kiraLocations > 0) {
        lines.push({
          id: 'kira',
          label: `Kira add-on × ${kiraLocations} location${kiraLocations === 1 ? '' : 's'}`,
          amount: sum(listKira),
        })
      }
      const discount = sum((term) => Number(term.charge?.discount || 0))
      if (discount > 0) lines.push(discountLine({ amount: discount, discountType, discountValue }))
      if (overageLine) lines.push(overageLine)
      return {
        ...preview,
        lines,
        total: Number(lines.reduce((total, line) => total + line.amount, 0).toFixed(2)),
        discount,
        coreLocations,
        kiraLocations,
        mixed: true,
      }
    },
    [locationCount, kiraEnabled, outboundSmsUsed, locationTerms, cadanceStatus, billingCatalog, overageSegments, discountType, discountValue],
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

  const demoTrial = (billingSubscription.trialMode === 'demo' && cadanceStatus === 'trial') || (loadingBilling && trialSession.onTrial)
  const tab = demoTrial && DEMO_TRIAL_TABS.includes(active) ? 'demo-trial' : active

  return (
    <MainLayout title="Account & Billing" subtitle="Cadance Core, Kira, usage, and family payments">
      <AccountBillingShell active={active} onChange={setActive}>
        <CheckoutNotice notice={checkoutNotice} onDismiss={() => setCheckoutNotice(null)} />
        {tab === 'demo-trial' && <TrialBillingPanel />}
        {tab === 'overview' && (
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
            cardCheckout={cardCheckout}
            paymentMethods={paymentMethods.data}
          />
        )}

        {tab === 'plans' && (
          <PlansTab
            kiraEnabled={kiraEnabled}
            locationCount={locationCount}
            coreLocations={invoicePreview.mixed ? invoicePreview.coreLocations : null}
            kiraLocations={invoicePreview.mixed ? invoicePreview.kiraLocations : null}
            locations={overview.locations}
            timeZone={overview.timeZone}
            loading={loadingBilling}
            error={billingError}
            catalog={billingCatalog}
            subscription={billingSubscription}
            cardCheckout={cardCheckout}
          />
        )}

        {tab === 'locations' && (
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
        {tab === 'sms' && (
          <div className="space-y-4">
            {!overview.trial && studioChoices.length > 1 ? (
              <label className="block text-sm text-[#33475b]">
                Studio
                <select
                  aria-label="Credit studio"
                  value={creditLocation}
                  onChange={(event) => setCreditLocation(event.target.value)}
                  className="mt-1 block rounded-md border border-[#cbd6e2] bg-white px-3 py-2 text-sm"
                >
                  <option value="">All studios</option>
                  {studioChoices.map((location) => (
                    <option key={String(location.locationID)} value={String(location.locationID)}>{displayName(location.name)}</option>
                  ))}
                </select>
              </label>
            ) : null}
            {usageLoading ? <MeterSkeleton label="Loading SMS usage" /> : <UsageMeter
              title="SMS segments"
              used={creditStudio ? creditStudio.sms.used : outboundSmsUsed}
              limit={creditStudio ? creditStudio.sms.limit : smsAllowance}
              unit="outbound segments"
              tier={creditStudio
                ? `${creditStudio.sms.limit.toLocaleString()} outbound for ${displayName(creditStudio.name)}${creditStudio.sms.credits ? `, including ${creditStudio.sms.credits.toLocaleString()} credits` : ''}`
                : `${smsAllowance.toLocaleString()} outbound ${overview.trial ? 'for the whole trial' : 'across studios, each with its own limit'}${usage?.allowance?.creditSmsSegments ? `, including ${usage.allowance.creditSmsSegments.toLocaleString()} credits` : ''}`}
              stats={usage ? [
                { label: 'Remaining', value: (creditStudio ? creditStudio.sms.remaining : overview.sms.remaining).toLocaleString() },
                { label: 'Usage period', value: usagePeriodText(usage.cycle, overview.timeZone) },
                { label: 'Days left', value: daysLeft(usage.cycle) ?? '—' },
              ] : []}
              note={`Each studio uses only its own outbound segments and credits. Sending stops for that studio when its limit is reached. Extra credits are $${Number(credits?.prices?.smsSegment ?? billingCatalog?.smsOverageRate ?? 0.03).toFixed(2)} per outbound segment and expire at the end of the cycle.`}
            />}
            <CreditPurchase
              kind="sms"
              account={credits}
              locationID={activeCreditLocation}
              locations={studioChoices}
              onLocationChange={setCreditLocation}
              onPurchased={reloadUsage}
            />
            <UsageByLocation usage={usage} mode="sms" loading={usageLoading} error={usageError} />
          </div>
        )}
        {tab === 'call-minutes' && (
          <div className="space-y-4">
            {!overview.trial && studioChoices.length > 1 ? (
              <label className="block text-sm text-[#33475b]">
                Studio
                <select
                  aria-label="Credit studio"
                  value={creditLocation}
                  onChange={(event) => setCreditLocation(event.target.value)}
                  className="mt-1 block rounded-md border border-[#cbd6e2] bg-white px-3 py-2 text-sm"
                >
                  <option value="">All studios</option>
                  {studioChoices.map((location) => (
                    <option key={String(location.locationID)} value={String(location.locationID)}>{displayName(location.name)}</option>
                  ))}
                </select>
              </label>
            ) : null}
            {usageLoading ? <MeterSkeleton label="Loading call usage" /> : <UsageMeter
              title="Call minutes"
              used={creditStudio ? creditStudio.calls.used : callMinutesUsed}
              limit={overview.trial ? null : creditStudio ? creditStudio.calls.limit : callLimit}
              unit="minutes"
              tier={overview.trial ? 'Trial AI calls stop at 15 minutes' : creditStudio ? `${Number(creditStudio.calls.limit || 0).toLocaleString()} connected minutes for ${displayName(creditStudio.name)}` : `${Number(callLimit || 0).toLocaleString()} connected minutes across studios, each with its own limit`}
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
              note={`Each studio uses only its own connected minutes and credits. New outbound and AI calls stop for that studio when its limit is reached. Customers can still call in. Extra minutes are $${Number(credits?.prices?.callMinute ?? billingCatalog?.callMinuteRate ?? 0.05).toFixed(2)} each and expire at the end of the cycle. Voice stays $0 on the Cadance invoice.`}
            />}
            <CreditPurchase
              kind="minutes"
              account={credits}
              locationID={activeCreditLocation}
              locations={studioChoices}
              onLocationChange={setCreditLocation}
              onPurchased={reloadUsage}
            />
            <UsageByLocation usage={usage} mode="calls" loading={usageLoading} error={usageError} />
          </div>
        )}

        {active === 'transactions' && (
          <div className="space-y-4">
            {loadingBilling ? <CardSkeleton label="Loading invoice preview" className="h-56" /> : demoTrial ? null : <CadanceInvoicePreview
              preview={invoicePreview}
              locationCount={locationCount}
              kiraEnabled={kiraEnabled}
              outboundSmsUsed={outboundSmsUsed ?? 0}
              callMinutesUsed={callMinutesUsed}
              trial={overview.trial}
              catalog={billingCatalog}
              overageSegments={overageSegments}
              cardCheckout={cardCheckout}
            />}
            <CadanceInvoices cardCheckout={cardCheckout} onPaid={reloadUsage} />
            <InvoicesTab payments={payments} loading={loadingBilling} />
          </div>
        )}
        {active === 'tips' && <TipsTab />}
        {active === 'payment-methods' && (
          paymentMethods.data?.cardCheckout === false ? (
            <ReservedSlot title="Payment methods">
              {'Live Cadance card checkout is off in V1. This panel is reserved for the studio\'s saved card and Cadance invoices when charging is turned on. Family card charges stay on the student payment screens.'}
            </ReservedSlot>
          ) : (
            <PaymentMethods state={paymentMethods} onReload={loadPaymentMethods} onNavigate={setActive} />
          )
        )}
        {active === 'company' && <BouncedCheckFeeSettings />}
      </AccountBillingShell>
    </MainLayout>
  )
}
