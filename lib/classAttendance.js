/**
 * Who attended a lesson. The calendar used to count customer accounts, so a
 * couple stored as one account plus a member showed as one student. Count the
 * same people the booking charges: the account holder, unless they are absent,
 * plus each member listed on the event.
 */

const idOf = (value) => String(value?._id ?? value ?? '')

const idSet = (values) => new Set((values || []).map(idOf).filter(Boolean))

export function attendingPeople(event = {}) {
  const customers = Array.isArray(event.customerIDs)
    ? event.customerIDs.filter((customer) => customer && typeof customer === 'object')
    : []
  const absent = idSet(event.absentCustomerIDs)
  const noShows = idSet(event.noShowIDs)
  const memberIds = idSet(event.memberIDs)
  const chargedNoShow = event.status === 'no_show_charged' || event.effectiveStatus === 'no_show_charged'
  const people = []

  for (const customer of customers) {
    const customerID = idOf(customer)
    if (!customerID) continue
    if (noShows.has(customerID) && !chargedNoShow) continue

    if (!absent.has(customerID)) {
      people.push({
        id: customerID,
        name: customer.name || customer.email || '—',
        customerID,
        memberID: null,
      })
    }

    for (const member of customer.members || []) {
      const memberID = idOf(member)
      if (!memberID || !memberIds.has(memberID)) continue
      people.push({
        id: memberID,
        name: member.name || '—',
        customerID,
        memberID,
      })
    }
  }

  return people
}

/** Everyone the lesson was booked for. Unlike attendingPeople, a no-show is still listed. */
export function bookedPeople(event = {}) {
  return attendingPeople({ ...event, noShowIDs: [] })
}

export function bookedNames(event) {
  return bookedPeople(event).map((person) => person.name).filter(Boolean)
}

export function attendingCount(event) {
  return attendingPeople(event).length
}

/** Names for the calendar chip and tooltip, one per attending person. */
export function attendingNames(event) {
  return attendingPeople(event).map((person) => person.name).filter(Boolean)
}
