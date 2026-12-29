import { describe, expect, test } from 'vitest'
import { attendingCount, attendingNames, attendingPeople, bookedNames } from '@/lib/classAttendance'

const britney = {
  _id: 'cust-britney',
  name: 'Britney Spears',
  members: [{ _id: 'mem-justin', name: 'Justin Timberlake' }],
}

const coupleEvent = {
  status: 'completed',
  customerIDs: [britney],
  memberIDs: ['mem-justin'],
  absentCustomerIDs: [],
  noShowIDs: [],
}

describe('class attendance', () => {
  test('a couple on one account counts and lists as two students', () => {
    expect(attendingCount(coupleEvent)).toBe(2)
    expect(attendingNames(coupleEvent)).toEqual(['Britney Spears', 'Justin Timberlake'])
  })

  test('a member attending alone is listed without the account holder', () => {
    const event = { ...coupleEvent, absentCustomerIDs: ['cust-britney'] }
    expect(attendingPeople(event).map((person) => person.name)).toEqual(['Justin Timberlake'])
  })

  test('an account with no attending member stays one student', () => {
    expect(attendingCount({ ...coupleEvent, memberIDs: [] })).toBe(1)
  })

  test('a no-show account is omitted unless the no-show was charged', () => {
    expect(attendingCount({ ...coupleEvent, noShowIDs: ['cust-britney'] })).toBe(0)
    expect(attendingCount({ ...coupleEvent, status: 'no_show_charged', noShowIDs: ['cust-britney'] })).toBe(2)
  })
})

describe('booked names', () => {
  test('a no-show couple is still named, though not counted as attending', () => {
    const event = { ...coupleEvent, noShowIDs: ['cust-britney'] }
    expect(bookedNames(event)).toEqual(['Britney Spears', 'Justin Timberlake'])
    expect(attendingCount(event)).toBe(0)
  })
})
