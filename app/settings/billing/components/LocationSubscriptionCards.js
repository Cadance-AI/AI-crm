import { nameCaseClass } from '@/lib/displayName'
import { formatMoney } from './billingData'
import { formatBillingDate } from './overviewData'

function dateText(location, timeZone) {
  if (location.plan === 'none') return 'Not billed'
  if (location.endsAt) return `Ends ${formatBillingDate(location.endsAt, timeZone)}`
  if (!location.renewsAt) return '—'
  return `${location.onTrial ? 'Trial ends' : 'Renews'} ${formatBillingDate(location.renewsAt, timeZone)}`
}

/** One card per location: its subscription, charge, and renewal or trial end date. */
export default function LocationSubscriptionCards({ locations = [], timeZone, limit = null, onViewAll }) {
  const visible = limit ? locations.slice(0, limit) : locations

  return (
    <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#33475b]">Subscription by location</h2>
        {onViewAll ? (
          <button type="button" onClick={onViewAll} className="text-sm font-medium text-[#0091ae] hover:underline">
            {visible.length < locations.length ? `View all ${locations.length} locations` : 'View locations'}
          </button>
        ) : null}
      </div>
      {visible.length === 0 ? (
        <p className="mt-4 text-sm text-[#516f90]">No locations to show.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((location) => (
            <li key={location.id} className="min-w-0 rounded-md border border-[#e5e8eb] p-3">
              <p className={`truncate text-sm font-semibold text-[#33475b] ${nameCaseClass(location.name)}`} title={location.name}>
                {location.name}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    location.plan === 'none' || location.plan === 'ended'
                      ? 'bg-[#eaf0f6] text-[#516f90]'
                      : 'bg-primary/10 text-primary'
                  }`}
                >
                  {location.label}
                </span>
                <span className="text-sm font-semibold text-[#33475b]">
                  {formatMoney(location.charge, { cents: true })}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#516f90]">{dateText(location, timeZone)}</p>
              {location.onTrial && location.plan === 'trial' ? (
                <p className="mt-0.5 text-xs text-[#516f90]">{formatMoney(location.afterTrial)}/mo after trial</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
