import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import { studioWallTimeToUtcISO } from '@/lib/studio-time'
import CalendarPage from '../page'

const TZ = 'America/New_York'
const data = vi.hoisted(() => ({ events: [] }))

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/calendar',
}))
vi.mock('@/components/layout/MainLayout', () => ({ default: ({ children }) => <div>{children}</div> }))
vi.mock('../components/EventDetailPanel', () => ({ default: () => null }))
vi.mock('../components/AppointmentComposerPanel', () => ({ default: () => null }))
vi.mock('@/lib/calendar-events', () => ({ loadCalendarEvents: vi.fn(async () => data.events) }))
vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/teacher')) return { success: true, data: [{ _id: 't1', name: 'John' }, { _id: 't2', name: 'Maria' }] }
      if (url.startsWith('/api/location')) return { success: true, data: [{ _id: 'l1', timezone: 'America/New_York' }] }
      if (url.includes('calendar-settings')) return { success: true, data: { slotMins: 50, startMins: 360 } }
      return { success: true, data: [] }
    }),
    patch: vi.fn(async () => ({ success: true })),
    put: vi.fn(async () => ({ success: true })),
    post: vi.fn(async () => ({ success: true })),
  },
}))

// The page opens on today, and past lessons can't be dragged, so the clock is fixed at 6 AM
// at the studio (the same calendar day from the US to India).
const dayKey = '2026-12-23'
const setClock = (time) => vi.setSystemTime(new Date(at(time)))
const at = (time) => studioWallTimeToUtcISO(dayKey, time, TZ)
const lesson = (over = {}) => ({
  _id: 'e1', title: 'Private', type: 'private', status: 'scheduled',
  teacherID: { _id: 't1', name: 'John' }, customerIDs: [{ _id: 'c1', name: 'Anna Lee' }],
  startDateTime: at('10:10'), endDateTime: at('10:55'), ...over,
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  setClock('06:00')
  api.put.mockReset().mockResolvedValue({ success: true })
  const store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function openDay(events, { anyTime = false } = {}) {
  data.events = events
  const { container } = render(<CalendarPage />)
  await screen.findAllByRole('button', { name: /^Teacher$/ })
  fireEvent.click(screen.getAllByRole('button', { name: 'Day' })[0])
  const card = await waitFor(() => {
    const el = container.querySelector('[data-event]')
    // 10:10 rather than the browser's own hour: the studio's timezone has loaded.
    if (!el || !(anyTime || /10:10/.test(el.textContent))) throw new Error('lesson not placed yet')
    return el
  })
  return { card, columns: container.querySelectorAll('div[class*="group/col"]'), container }
}

// jsdom has no DragEvent, so clientY has to be put on the event by hand.
function dragEvent(type, el, clientY) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientY })
  Object.defineProperty(e, 'dataTransfer', { value: { setData() {}, getData: () => '' } })
  fireEvent(el, e)
  return e
}
function drag(card, column, movedPx) {
  dragEvent('dragstart', card, 300)
  dragEvent('dragover', column, 300 + movedPx)
  dragEvent('drop', column, 300 + movedPx)
}
const dialog = () => screen.findByRole('dialog')
const confirm = async (name = 'Move') => fireEvent.click(await screen.findByRole('button', { name }))
const sent = () => api.put.mock.calls.map(([url, body]) => ({ url, body }))

describe('dragging a lesson in the day view', () => {
  it('same teacher, new time: sends only the times, on the studio clock, keeping the length', async () => {
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[0], -180)
    expect((await dialog()).textContent).toMatch(/Anna Lee will move from 10:10 AM to 7:40 AM with John/)
    expect(sent()).toEqual([])
    await confirm()
    await waitFor(() => expect(sent()).toEqual([
      { url: '/api/calendar/e1', body: { startDateTime: at('07:40'), endDateTime: at('08:25') } },
    ]))
  })

  it('new teacher and new time together', async () => {
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[1], 120)
    expect((await dialog()).textContent).toMatch(/from 10:10 AM with John to 11:50 AM with Maria/)
    await confirm()
    await waitFor(() => expect(sent()[0].body).toEqual({
      teacherID: 't2', startDateTime: at('11:50'), endDateTime: at('12:35'),
    }))
  })

  it('sideways only: changes the teacher and not the time, after confirming', async () => {
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[1], 10)
    expect((await dialog()).textContent).toMatch(/from John to Maria, still at 10:10 AM/)
    await confirm()
    await waitFor(() => expect(sent()[0].body).toEqual({ teacherID: 't2' }))
  })

  it('dropping it back where it was does nothing', async () => {
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[0], 10)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sent()).toEqual([])
  })

  it('cancelling saves nothing', async () => {
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[0], 120)
    await confirm('Cancel')
    expect(sent()).toEqual([])
  })

  it('warns when the new time is taken, and not about the lesson itself or the old time', async () => {
    const other = lesson({ _id: 'e2', teacherID: { _id: 't2', name: 'Maria' }, customerIDs: [{ _id: 'c2', name: 'Bob' }], startDateTime: at('12:00'), endDateTime: at('12:30') })
    const { card, columns } = await openDay([lesson(), other])
    drag(card, columns[1], 120)
    expect((await dialog()).textContent).toMatch(/Maria already has an appointment at that time/)
    await confirm('Move anyway')
    await waitFor(() => expect(sent()[0].body.allowConflicts).toBe(true))
  })

  it('asks again when only the server knows about a clash', async () => {
    api.put.mockResolvedValueOnce({ success: false, error: 'Maria is booked at another studio.', errorData: { needsConflictConfirm: true } })
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[1], 120)
    await confirm()
    await screen.findByText('Maria is booked at another studio.')
    await confirm('Move anyway')
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect([sent()[0].body.allowConflicts, sent()[1].body.allowConflicts]).toEqual([undefined, true])
  })

  it('a refusal closes the dialog and does not retry', async () => {
    api.put.mockResolvedValueOnce({ success: false, error: 'This student already has a lesson.', errorData: { blockedByStudentBooking: true } })
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[0], 120)
    await confirm()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent()).toHaveLength(1)
  })

  it('a repeating group class says only this session moves and students are not told', async () => {
    const { card, columns } = await openDay([lesson({ type: 'lesson', title: 'Salsa', recurrenceGroupID: 'g1' })])
    drag(card, columns[0], 120)
    const text = (await dialog()).textContent
    expect(text).toMatch(/Salsa will move from/)
    expect(text).toMatch(/Only this session moves/)
    expect(text).toMatch(/enrolled students are not notified/)
  })

  it('warns when the new time has already passed', async () => {
    setClock('10:00')
    const { card, columns } = await openDay([lesson()])
    drag(card, columns[0], -180)
    expect((await dialog()).textContent).toMatch(/already passed/)
  })

  it.each([
    ['a finished lesson', {}, '12:00'],
    ['a to-do', { type: 'todo', todoID: 'x' }],
  ])('%s cannot be dragged', async (_, over, clock = '06:00') => {
    setClock(clock)
    const { card } = await openDay([lesson(over)], { anyTime: true })
    expect(card.getAttribute('draggable')).toBe('false')
  })
})
