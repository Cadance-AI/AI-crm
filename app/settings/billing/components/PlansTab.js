import { CheckCircle2 } from 'lucide-react'
import { CORE, KIRA, formatMoney } from './billingData'
import LocationSubscriptionCards from './LocationSubscriptionCards'
import { Bone, LocationCardsSkeleton } from './BillingSkeletons'

function planFromCatalog(base, catalogPlan) {
  if (!catalogPlan) return base
  const sms = Number(catalogPlan.outboundSmsIncluded ?? base.outboundSmsIncluded)
  const minutes = Number(catalogPlan.callMinutesIncluded ?? base.callMinutesIncluded)
  const isKira = base.id === 'kira'
  return {
    ...base,
    ...catalogPlan,
    description: isKira
      ? `Optional AI texting and calling. Adds ${sms.toLocaleString()} outbound SMS segments per cycle.`
      : `The CRM. Includes ${sms.toLocaleString()} outbound SMS segments per billing cycle.`,
    includes: isKira
      ? [
          'AI texting and calling (Kira)',
          `+${sms.toLocaleString()} outbound SMS segments per location / cycle`,
          `+${minutes.toLocaleString()} call minutes per location / cycle`,
        ]
      : [
          'Full CRM for the studio',
          `${sms.toLocaleString()} outbound SMS segments per location / cycle`,
          `${minutes.toLocaleString()} call minutes per location / cycle`,
          'Inbound + outbound SMS tracked',
        ],
  }
}

export default function PlansTab({
  kiraEnabled = false,
  locationCount = 1,
  coreLocations = null,
  kiraLocations = null,
  locations: locationSubscriptions = [],
  timeZone,
  loading = false,
  error = '',
  catalog = null,
  subscription = null,
  cardCheckout = false,
}) {
  const locations = Math.max(1, Number(locationCount) || 1)
  const coreCount = coreLocations == null ? locations : coreLocations
  const kiraCount = kiraLocations == null ? locations : kiraLocations
  const core = planFromCatalog(CORE, catalog?.core)
  const kira = planFromCatalog(KIRA, catalog?.kira)

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#33475b]">Subscriptions</h2>
        <p className="mt-1 text-sm text-[#516f90]">
          Cadance Billing V1: one Core subscription per location, plus an optional Kira add-on.
          Lesson and family payments stay on the student screens — not here.
        </p>
        {loading ? <Bone className="mt-3 h-5 w-96 max-w-full" /> : <p className="mt-3 text-sm text-[#33475b]">
          Priced for <span className="font-semibold">{locations}</span> location{locations === 1 ? '' : 's'} in this billing view.
          {' '}{cardCheckout ? 'Talk to Sales for plan changes.' : 'Live card checkout is off — Talk to Sales for plan changes.'}
          {subscription?.discountType === 'percentage' && Number(subscription.discountValue) > 0
            ? ` This organisation has a ${Number(subscription.discountValue)}% discount on Core and Kira.`
            : subscription?.discountType === 'fixed' && Number(subscription.discountValue) > 0
              ? ` This organisation has $${Number(subscription.discountValue).toFixed(2)} off each billed location.`
              : ''}
        </p>}
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PlanCard
          item={core}
          badge="Base subscription"
          monthlyTotal={core.pricePerLocation * coreCount}
          locations={coreCount}
          highlighted
          loading={loading}
        />
        <PlanCard
          item={kira}
          badge={kiraEnabled || kiraCount > 0 && kiraLocations != null ? 'Add-on enabled' : 'Optional add-on'}
          monthlyTotal={kira.pricePerLocation * kiraCount}
          locations={kiraCount}
          loading={loading}
          muted={!kiraEnabled && !(kiraLocations != null && kiraCount > 0)}
        />
      </div>

      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : loading ? (
        <LocationCardsSkeleton />
      ) : (
        <LocationSubscriptionCards locations={locationSubscriptions} timeZone={timeZone} />
      )}
    </div>
  )
}

function PlanCard({ item, badge, monthlyTotal, locations, highlighted, muted, loading }) {
  return (
    <section
      className={`rounded-lg border bg-white p-5 shadow-sm ${
        highlighted ? 'border-primary' : 'border-[#e5e8eb]'
      } ${muted ? 'opacity-90' : ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          {loading ? <Bone className="h-4 w-28" /> : <p className="text-xs font-semibold uppercase tracking-wide text-[#516f90]">{badge}</p>}
          <h3 className="mt-1 text-[22px] font-semibold leading-none text-[#33475b]">{item.name}</h3>
        </div>
        <div className="text-right">
          <p className="text-[22px] font-semibold leading-none text-[#33475b]">
            {formatMoney(item.pricePerLocation)}
            <span className="text-sm font-medium text-[#516f90]"> / location / mo</span>
          </p>
          {loading ? <Bone className="ml-auto mt-2 h-3 w-36" /> : <p className="mt-1 text-xs text-[#516f90]">
            {formatMoney(monthlyTotal)} / mo for {locations} location{locations === 1 ? '' : 's'}
          </p>}
        </div>
      </div>

      <p className="mt-4 text-sm leading-6 text-[#516f90]">{item.description}</p>

      <ul className="mt-4 space-y-2 text-sm text-[#33475b]">
        {item.includes.map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00bda5]" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
