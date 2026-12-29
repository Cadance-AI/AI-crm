import { formatCurrency } from '@/lib/utils'
import { formatStudioDate } from '@/lib/studioLocalDate'

/** Money cell: null means the record exists but the amount can't be traced. */
export function money(value, { emptyLabel = '—' } = {}) {
  if (value === undefined) return emptyLabel
  if (value === null) return 'Unavailable'
  return formatCurrency(value)
}

export function studioDay(value, tz) {
  return formatStudioDate(value, tz, { weekday: undefined, year: 'numeric' })
}

export function daysLabel(days) {
  if (days == null) return '—'
  if (days === 0) return 'Same day'
  return days === 1 ? '1 day' : `${days} days`
}

export function pctLabel(value) {
  return `${Number(value || 0).toFixed(Number.isInteger(value) ? 0 : 1)}%`
}

export const OUTCOME_LABELS = {
  program: 'Program',
  private: 'Private lessons',
  coaching: 'Coaching',
  group: 'Group classes',
  membership: 'Membership',
  event: 'Event / party',
  none: 'No sale',
}

/** Columns with formatters, shared by export (CSV/PDF) and the filter panel. */
export function withMoneyFormat(columns, tz) {
  return columns.map((c) => {
    // Only the intro payment is "Unavailable" when null; other money is null when there was no sale.
    if (c.money) return { ...c, format: (v) => (v == null && c.key !== 'introPaid' ? '—' : money(v)) }
    if (c.key === 'introDate') return { ...c, format: (v) => studioDay(v, tz) }
    if (c.key === 'daysToPurchase') return { ...c, format: (v) => daysLabel(v) }
    return c
  })
}

/**
 * What a program step says when no teacher has taught a lesson on it yet. A booked
 * lesson has already left "left to schedule", so say how many are on the calendar.
 */
export function untaughtLabel(step) {
  const types = step.lessonsRemaining?.byType || []
  const sum = (key) => types.reduce((n, t) => n + (Number(t[key]) || 0), 0)
  const scheduled = sum('scheduled')
  const parts = []
  // Completed without a teacher: imported lessons, or charged no-shows and late cancellations.
  if (!sum('completed')) parts.push(scheduled ? 'No completed lessons yet' : 'No lessons scheduled yet')
  if (scheduled) parts.push(`${scheduled} scheduled`)
  const teacher = step.teachers?.[0]?.teacherName
  if (teacher) parts.push(`assigned to ${teacher}`)
  const text = parts.join(' · ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
