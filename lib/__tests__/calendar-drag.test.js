import { describe, it, expect } from 'vitest'
import { droppedStartMins, minsToTimeInput, minsToTimeLabel } from '../calendar-drag'

// A grid from 6:00 AM with 50-minute rows, 60px each.
const grid = { rowHeightPx: 60, gridStartMins: 360, slotMins: 50, slotsCount: 21 }
const drop = (startMins, movedPx, durationMins = 50, over = {}) =>
  droppedStartMins({ startMins, movedPx, durationMins, ...grid, ...over })

describe('droppedStartMins', () => {
  it('moves by whole rows, up and down', () => {
    expect(drop(610, 120)).toBe(710)
    expect(drop(610, -180)).toBe(460)
  })

  it('keeps the exact time for less than half a row, even off the grid', () => {
    expect(drop(610, 29)).toBe(610)
    expect(drop(617, -29)).toBe(617)
  })

  it('snaps a lesson that was off the grid once it moves', () => {
    expect(drop(617, 60)).toBe(660)
  })

  it('stays inside the grid', () => {
    expect(drop(410, -900)).toBe(360)
    expect(drop(1260, 900)).toBe(1360)
  })

  it('never ends after midnight', () => {
    expect(drop(1200, 900, 120)).toBe(1310)
  })

  it('treats a lesson starting above the grid as being on its first row', () => {
    expect(drop(300, 60)).toBe(410)
  })

  it('leaves the time alone when the grid has no rows', () => {
    expect(drop(610, 300, 50, { slotsCount: 0 })).toBe(610)
  })
})

describe('time formats', () => {
  it('formats for saving and for reading', () => {
    expect([minsToTimeInput(610), minsToTimeInput(5)]).toEqual(['10:10', '00:05'])
    expect([0, 610, 720, 1439, 1440].map(minsToTimeLabel)).toEqual(['12:00 AM', '10:10 AM', '12:00 PM', '11:59 PM', '12:00 AM'])
  })
})
