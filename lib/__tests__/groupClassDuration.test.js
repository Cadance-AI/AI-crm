import { describe, expect, it } from 'vitest'
import { studioDefaultForGroupClass } from '../groupClassDuration'

const midtown = { _id: 'midtown', defaultLessonMinutes: 45 }
const downtown = { _id: 'downtown', defaultLessonMinutes: 50 }

describe('studioDefaultForGroupClass', () => {
  it('uses the default lesson length of the location chosen for the class', () => {
    expect(
      studioDefaultForGroupClass([midtown, downtown], {
        selectedLocationId: 'downtown',
        activeBranchId: 'midtown',
      }),
    ).toBe(50)
  })

  it('uses the navbar branch when the class has no location yet', () => {
    expect(
      studioDefaultForGroupClass([midtown, downtown], { activeBranchId: 'midtown' }),
    ).toBe(45)
  })

  it('uses the only studio when there is one location', () => {
    expect(studioDefaultForGroupClass([downtown])).toBe(50)
  })

  it('uses a duration shared by every studio when no branch is selected', () => {
    expect(
      studioDefaultForGroupClass([
        { _id: 'a', defaultLessonMinutes: 45 },
        { _id: 'b', defaultLessonMinutes: 45 },
      ]),
    ).toBe(45)
  })

  it('falls back to 60 when studios differ and none is selected', () => {
    expect(studioDefaultForGroupClass([midtown, downtown])).toBe(60)
  })

  it('falls back to 60 when the location has no default lesson length', () => {
    expect(studioDefaultForGroupClass([{ _id: 'a' }], { selectedLocationId: 'a' })).toBe(60)
  })

  it('uses the shared duration when several selected locations agree', () => {
    expect(
      studioDefaultForGroupClass(
        [midtown, { _id: 'other', defaultLessonMinutes: 45 }],
        { selectedLocationIds: ['midtown', 'other'] },
      ),
    ).toBe(45)
  })

  it('uses the schedule location when selected locations have different defaults', () => {
    expect(
      studioDefaultForGroupClass([midtown, downtown], {
        selectedLocationIds: ['downtown', 'midtown'],
        scheduleLocationId: 'midtown',
      }),
    ).toBe(45)
  })

  it('uses the navbar branch when selected locations differ and it is one of them', () => {
    expect(
      studioDefaultForGroupClass([midtown, downtown], {
        selectedLocationIds: ['downtown', 'midtown'],
        activeBranchId: 'midtown',
      }),
    ).toBe(45)
  })

  it('accepts populated location objects as selected ids', () => {
    expect(
      studioDefaultForGroupClass([midtown, downtown], {
        selectedLocationIds: [{ _id: 'midtown' }],
      }),
    ).toBe(45)
  })

  it('ignores a schedule location that is not one of the selected class locations', () => {
    expect(
      studioDefaultForGroupClass([midtown, downtown, { _id: 'third', defaultLessonMinutes: 30 }], {
        selectedLocationIds: ['downtown', 'midtown'],
        scheduleLocationId: 'third',
      }),
    ).toBe(50)
  })
})
