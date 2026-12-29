const DAY_MS = 24 * 60 * 60 * 1000
const MAX_DAYS = 62

/** Calendar day as YYYY-MM-DD in the billing timezone, matching the API. */
function dayKey(value, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: timeZone || undefined,
  }).formatToParts(new Date(value))
  const get = (type) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** One row per day of the cycle so far, including days without usage. */
export function dailyUsage(usage, { locationKey = 'all', now = new Date() } = {}) {
  const activity = usage?.activity
  if (!activity) return []
  const events = activity.days.filter((day) => locationKey === 'all' || day.locationKey === locationKey)
  const start = usage.cycle?.start ? dayKey(usage.cycle.start, activity.timezone) : activity.days[0]?.date
  if (!start) return []
  const cycleEnd = usage.cycle?.end ? new Date(new Date(usage.cycle.end).getTime() - 1) : now
  const last = dayKey(Math.min(new Date(now).getTime(), cycleEnd.getTime()), activity.timezone)

  const rows = []
  for (let time = Date.parse(`${start}T00:00:00Z`); rows.length < MAX_DAYS; time += DAY_MS) {
    const date = new Date(time).toISOString().slice(0, 10)
    if (date > last) break
    const dayEvents = events.filter((event) => event.date === date)
    const sum = (field) => dayEvents.reduce((total, event) => total + Number(event[field] || 0), 0)
    rows.push({
      date,
      label: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(time)),
      outbound: sum('outboundSmsSegments'),
      inbound: sum('inboundSmsSegments'),
      minutes: Number((sum('connectedCallSeconds') / 60).toFixed(2)),
    })
  }
  return rows
}

export function daysLeft(cycle, now = new Date()) {
  if (!cycle?.end) return null
  return Math.max(0, Math.ceil((new Date(cycle.end).getTime() - new Date(now).getTime()) / DAY_MS))
}

export function formatDuration(seconds) {
  const total = Math.round(Number(seconds) || 0)
  if (total < 60) return `${total}s`
  const minutes = Math.floor(total / 60)
  if (minutes < 60) return `${minutes}m ${total % 60}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export function averageCall(activity) {
  if (!activity?.answeredCalls) return '—'
  return formatDuration(activity.connectedCallSeconds / activity.answeredCalls)
}

export function shareText(value, total) {
  return total > 0 ? `${Math.round((Number(value || 0) / total) * 100)}%` : '—'
}

const NO_ACTIVITY = {
  outboundMessages: 0,
  inboundMessages: 0,
  failedMessages: 0,
  connectedCallSeconds: 0,
  answeredCalls: 0,
  unansweredCalls: 0,
  aiCalls: 0,
  longestCallSeconds: 0,
  lastActivityAt: null,
}

/** Activity for one location, "unassigned", or "all". Null when details could not be loaded. */
export function activityFor(usage, key) {
  if (!usage?.activity) return null
  if (key === 'all') return usage.activity.organisation
  return usage.activity.locations[key] || NO_ACTIVITY
}
