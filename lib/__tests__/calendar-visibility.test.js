import { describe, it, expect } from 'vitest'
import { calendarOverride, calendarVisibility } from '../calendar-visibility'

const user = {
  locationID: ['soho', 'fortlee'],
  showOnCalendar: null,
  showOnCalendarByLocation: [{ locationID: 'fortlee', visible: false }],
}

describe('calendar visibility per studio', () => {
  it("uses the studio's own setting, else the user's, else the role's", () => {
    expect(calendarVisibility(user, 'fortlee', true).visible).toBe(false)
    expect(calendarVisibility(user, 'soho', true).visible).toBe(true)
    expect(calendarVisibility({ ...user, showOnCalendar: false }, 'soho', true).visible).toBe(false)
    expect(calendarOverride(user, 'soho')).toBe(null)
    expect(calendarOverride(user, 'fortlee')).toBe(false)
  })

  it('reports studios that differ when none is selected', () => {
    expect(calendarVisibility(user, null, true)).toEqual({ visible: true, mixed: true })
    expect(calendarVisibility(user, null, false)).toEqual({ visible: false, mixed: false })
    expect(calendarVisibility({ locationID: [] }, null, true)).toEqual({ visible: true, mixed: false })
  })
})
