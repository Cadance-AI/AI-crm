// Whether a user shows on the calendar, mirroring the backend's rule (role.helper.js).
// Most specific setting wins: this studio's override, then the user's own
// showOnCalendar, then their role's "Show on calendar" toggle.

const idOf = (value) => String(value?._id ?? value)

function overrideAt(user, locationId) {
  const entry = (user?.showOnCalendarByLocation || []).find(
    (o) => idOf(o.locationID) === String(locationId),
  )
  return typeof entry?.visible === 'boolean' ? entry.visible : null
}

/**
 * The explicit setting (true/false) in force at a studio, or null when the role decides.
 * Without a studio ("All locations") it is the setting for the user as a whole.
 */
export function calendarOverride(user, locationId) {
  const own = typeof user?.showOnCalendar === 'boolean' ? user.showOnCalendar : null
  return locationId ? overrideAt(user, locationId) ?? own : own
}

/**
 * Visibility for the studio being viewed. With no studio selected, `visible` means
 * visible at one or more of the user's studios, and `mixed` that the studios differ.
 */
export function calendarVisibility(user, locationId, roleDefault) {
  const at = (id) => calendarOverride(user, id) ?? !!roleDefault
  if (locationId) return { visible: at(locationId), mixed: false }

  const studios = (user?.locationID || []).map(idOf)
  if (studios.length === 0) return { visible: at(null), mixed: false }
  const shown = studios.filter(at).length
  return { visible: shown > 0, mixed: shown > 0 && shown < studios.length }
}
