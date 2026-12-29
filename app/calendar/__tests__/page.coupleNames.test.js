import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import CalendarPage from '../page'

// A couple is one account plus a member. The card once printed only the first name.
const lesson = vi.hoisted(() => {
  const start = new Date()
  start.setHours(12, 0, 0, 0)
  return {
    _id: 'ev1',
    type: 'private',
    status: 'scheduled',
    title: 'Private lesson',
    startDateTime: start.toISOString(),
    endDateTime: new Date(start.getTime() + 45 * 60000).toISOString(),
    teacherID: { _id: 't1', name: 'Tristen S' },
    customerIDs: [{ _id: 'c1', name: 'Britney Spears', members: [{ _id: 'm1', name: 'Justin Timberlake' }] }],
    memberIDs: ['m1'],
    absentCustomerIDs: [],
    noShowIDs: [],
    charges: [],
  }
})
const served = vi.hoisted(() => ({ event: null }))

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/calendar',
}))
vi.mock('@/components/layout/MainLayout', () => ({ default: ({ children }) => <div>{children}</div> }))
vi.mock('../components/EventDetailPanel', () => ({ default: () => null }))
vi.mock('../components/AppointmentComposerPanel', () => ({ default: () => null }))
vi.mock('@/lib/calendar-events', () => ({
  loadCalendarEvents: vi.fn(async () => [served.event]),
}))
vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) =>
      url.startsWith('/api/teacher')
        ? { success: true, data: [{ _id: 't1', name: 'Tristen S' }] }
        : { success: true, data: [] },
    ),
  },
}))

beforeEach(() => {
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
  vi.unstubAllGlobals()
})

async function openWeek(event) {
  served.event = event
  render(<CalendarPage />)
  fireEvent.click((await screen.findAllByRole('button', { name: 'Week' }))[0])
}

describe('calendar card names', () => {
  it('shows both people in a couple', async () => {
    await openWeek(lesson)
    expect((await screen.findAllByText('Britney Spears & Justin Timberlake')).length).toBeGreaterThan(0)
  })

  it('shows only the partner when the account holder is not coming', async () => {
    await openWeek({ ...lesson, absentCustomerIDs: ['c1'] })
    expect((await screen.findAllByText('Justin Timberlake')).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Britney/)).toBeNull()
  })

  it('keeps the names on a no-show', async () => {
    await openWeek({ ...lesson, status: 'no_show_no_charge', noShowIDs: ['c1'] })
    expect((await screen.findAllByText('Britney Spears & Justin Timberlake')).length).toBeGreaterThan(0)
  })
})
