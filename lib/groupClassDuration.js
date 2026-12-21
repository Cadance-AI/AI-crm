import { resolveLessonMinutes } from './studioSlotHours'

const idOf = (value) => (value && typeof value === 'object' ? value._id : value) || ''

function findLocation(locations, id) {
  if (!id) return null
  return locations.find((loc) => String(loc._id) === String(id)) || null
}

function minutesOf(location) {
  return resolveLessonMinutes(location?.defaultLessonMinutes)
}

/**
 * Studio Default Lesson Length to prefill on a new group class.
 *
 * A class can belong to several locations. When those locations share one
 * default, that value is used. When they differ, the schedule location is
 * preferred if it is one of the class locations, then the navbar branch.
 *
 * With no class location selected: navbar branch, then the only studio,
 * then a duration shared by every studio. Falls back to 60.
 */
export function studioDefaultForGroupClass(
  locations,
  { selectedLocationId, selectedLocationIds, scheduleLocationId, activeBranchId } = {},
) {
  const list = Array.isArray(locations) ? locations : []
  const ids = (Array.isArray(selectedLocationIds) ? selectedLocationIds : [selectedLocationId])
    .map(idOf)
    .filter(Boolean)
    .map(String)

  const selected = ids.map((id) => findLocation(list, id)).filter(Boolean)

  if (selected.length > 0) {
    const durations = selected.map(minutesOf)
    if (durations.every((mins) => mins === durations[0])) return durations[0]

    const scheduleId = String(idOf(scheduleLocationId) || '')
    const scheduleLocation = selected.find((loc) => String(loc._id) === scheduleId)
    if (scheduleLocation) return minutesOf(scheduleLocation)

    const branchId = String(idOf(activeBranchId) || '')
    const branchLocation = selected.find((loc) => String(loc._id) === branchId)
    if (branchLocation) return minutesOf(branchLocation)

    return durations[0]
  }

  const branchLocation = findLocation(list, idOf(activeBranchId))
  if (branchLocation) return minutesOf(branchLocation)
  if (list.length === 1) return minutesOf(list[0])

  const durations = list.map(minutesOf)
  if (durations.length > 0 && durations.every((mins) => mins === durations[0])) return durations[0]

  return 60
}
