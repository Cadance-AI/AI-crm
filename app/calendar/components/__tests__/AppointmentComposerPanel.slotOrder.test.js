import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup, configure } from '@testing-library/react'

const student = { _id: 'c1', name: 'Britney', locationID: ['loc1'], members: [{ _id: 'm1', name: 'Justin' }] }
const starter = {
  _id: 'e1', status: 'active', customerID: 'c1',
  package: { packageName: 'Starter 5', status: 'active', services: [{ serviceCode: 'PS', sessionsRemaining: 1, sessionsTotal: 5 }] },
}
const service = { _id: 's1', serviceCode: 'PS', serviceName: 'Private Session', type: 'private', price: 170, isChargeable: true }
const UNCOVERED = {
  success: false, status: 409,
  error: 'Britney has no package, membership, or credit that covers this. Book 1 lesson as unallocated?',
  errorData: { needsUnallocatedConfirm: true, customerName: 'Britney' },
}

const server = vi.hoisted(() => ({ posts: [], active: 0, maxActive: 0, answer: null }))

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/teacher')) return { success: true, data: [{ _id: 't1', name: 'Costin' }] }
      if (url.startsWith('/api/customer/')) return { success: true, data: null }
      if (url.startsWith('/api/customer')) return { success: true, data: [student] }
      if (url.startsWith('/api/calendar-service')) return { success: true, data: [service] }
      if (url.startsWith('/api/enrollment')) return { success: true, data: [starter] }
      if (url.startsWith('/api/location')) return { success: true, data: [{ _id: 'loc1', name: 'Studio' }] }
      return { success: true, data: [] }
    }),
    post: vi.fn(async (url, body) => {
      server.active += 1
      server.maxActive = Math.max(server.maxActive, server.active)
      await new Promise((r) => setTimeout(r, 5))
      server.active -= 1
      const time = body.startDateTime.slice(11, 16)
      server.posts.push({ time, allowUnallocated: body.allowUnallocated, allowConflicts: body.allowConflicts })
      const n = server.posts.length
      return server.answer?.(time, body, n) ?? { success: true, data: { calendarEvent: { _id: `ev${n}` } } }
    }),
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }))

import AppointmentComposerPanel from '../AppointmentComposerPanel'

// The whole booking form renders here, which is slow when the full suite runs in parallel.
configure({ asyncUtilTimeout: 15000 })
vi.setConfig({ testTimeout: 60000 })

beforeEach(() => {
  Object.assign(server, { posts: [], active: 0, maxActive: 0, answer: null })
  const store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// By text, not role: role lookups walk the whole form and are many times slower.
const slot = (name) => screen.findByText(name, { selector: 'button' })
const save = () => fireEvent.click(screen.getByText(/^Book (Appointment|\d+ Appointments)$/, { selector: 'button' }))

/** The booking form open at 5:00 PM for Britney, with the later slots given also ticked. */
async function openForm(...laterSlots) {
  const onClose = vi.fn()
  const onCreated = vi.fn()
  render(
    <AppointmentComposerPanel
      open onClose={onClose} onCreated={onCreated} studioTz="UTC"
      initialDate="2030-03-04" initialTime="17:00" initialInstructorId="t1"
      initialDuration={50} initialSlotAlignMins={0} initialDayEndHour={22}
    />,
  )
  fireEvent.click(await screen.findByText(/select (a )?(student|customer)/i))
  fireEvent.click(await screen.findByText(/Britney/))
  await screen.findByText('Private Session')
  for (const s of laterSlots) fireEvent.click(await slot(s))
  return { onClose, onCreated }
}

describe('booking several slots at once', () => {
  it('books them one at a time, earliest first, even when ticked in another order', async () => {
    const { onClose } = await openForm('7:00 PM', '6:00 PM')
    save()
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(server.posts.map((p) => p.time)).toEqual(['17:00', '18:00', '19:00'])
    expect(server.maxActive).toBe(1)
  })

  it('says what is booked before asking about the rest, and "no" keeps only that', async () => {
    server.answer = (time) => (time === '18:00' ? UNCOVERED : undefined)
    const { onClose, onCreated } = await openForm('6:00 PM')
    save()
    await screen.findByText(/^5:00 PM is booked\. Britney has no package/)
    expect(onCreated).toHaveBeenCalledTimes(1) // the calendar already shows it
    fireEvent.click(screen.getByText("Don't book the rest", { selector: 'button' }))
    expect(onClose).toHaveBeenCalled()
    expect(server.posts.map((p) => p.time)).toEqual(['17:00', '18:00'])
  })

  it('asks once for every uncovered slot and books only those on yes', async () => {
    server.answer = (time, body) => (time !== '17:00' && !body.allowUnallocated ? UNCOVERED : undefined)
    const { onClose } = await openForm('6:00 PM', '7:00 PM')
    save()
    await screen.findByText(/covers the other 2 lessons/)
    fireEvent.click(screen.getByText('Book unallocated', { selector: 'button' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(server.posts.map((p) => [p.time, Boolean(p.allowUnallocated)])).toEqual([
      ['17:00', false], ['18:00', false], ['18:00', true], ['19:00', true],
    ])
  })

  const clashAt = (clashTime) => (time) =>
    time === clashTime
      ? { success: false, error: 'busy', errorData: { needsConflictConfirm: true, totalOccurrences: 1, conflicts: [{ startDateTime: `2030-03-04T${clashTime}:00Z`, endDateTime: `2030-03-04T${clashTime.slice(0, 2)}:50:00Z`, conflictsWith: [] }] } }
      : undefined

  it('"Choose another time" replaces the clashing slot and never repeats the booked one', async () => {
    server.answer = clashAt('18:00')
    const { onClose } = await openForm('6:00 PM')
    save()
    fireEvent.click(await screen.findByText('Choose another time', { selector: 'button' }))
    fireEvent.click(await slot('7:00 PM'))
    fireEvent.click(screen.getByText('Book Appointment', { selector: 'button' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(server.posts.map((p) => p.time)).toEqual(['17:00', '18:00', '19:00'])
  })

  it('picking a new time with the clash warning still open also replaces the clashing slot', async () => {
    server.answer = clashAt('18:00')
    const { onClose } = await openForm('6:00 PM')
    save()
    await screen.findByText('Choose another time', { selector: 'button' })
    fireEvent.click(await slot('7:00 PM'))
    expect(screen.queryByText('Book anyway', { selector: 'button' })).toBeNull()
    fireEvent.click(screen.getByText('Book Appointment', { selector: 'button' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(server.posts.map((p) => p.time)).toEqual(['17:00', '18:00', '19:00'])
  })

  it('keeps the other slots when the first one clashes', async () => {
    server.answer = clashAt('17:00')
    const { onClose } = await openForm('6:00 PM')
    save()
    fireEvent.click(await screen.findByText('Choose another time', { selector: 'button' }))
    fireEvent.click(screen.getByText('Book Appointment', { selector: 'button' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(server.posts.map((p) => p.time)).toEqual(['17:00', '18:00'])
  })

  it('does not book the clashing slot when no other time is picked', async () => {
    server.answer = clashAt('17:00')
    await openForm()
    save()
    fireEvent.click(await screen.findByText('Choose another time', { selector: 'button' }))
    save()
    await screen.findByText('Please select a time slot or enter a start time.')
    expect(server.posts.map((p) => p.time)).toEqual(['17:00'])
  })

  it('keeps "Book anyway" when the same slot then needs the no-package confirmation', async () => {
    server.answer = (time, body) => {
      if (!body.allowConflicts) {
        return { success: false, error: 'busy', errorData: { needsConflictConfirm: true, totalOccurrences: 1, conflicts: [{ startDateTime: '2030-03-04T17:00:00Z', endDateTime: '2030-03-04T18:00:00Z', conflictsWith: [] }] } }
      }
      return body.allowUnallocated ? undefined : UNCOVERED
    }
    const { onClose } = await openForm()
    save()
    fireEvent.click(await screen.findByText('Book anyway', { selector: 'button' }))
    fireEvent.click(await screen.findByText('Book unallocated', { selector: 'button' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(server.posts.at(-1)).toMatchObject({ allowConflicts: true, allowUnallocated: true })
  })

  it('names the slot that failed and what was booked before it', async () => {
    server.answer = (time) => (time === '18:00' ? { success: false, error: 'Server down' } : undefined)
    const { onClose } = await openForm('6:00 PM')
    save()
    await screen.findByText('5:00 PM is booked. 6:00 PM was not booked: Server down')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not book a slot after it is unticked', async () => {
    await openForm()
    fireEvent.click(await slot('5:00 PM'))
    save()
    await screen.findByText('Please select a time slot or enter a start time.')
    expect(server.posts).toEqual([])
  })
})
