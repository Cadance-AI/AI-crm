import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const get = vi.fn()
vi.mock('@/lib/api', () => ({ default: { get: (...a) => get(...a) } }))

import DrillView from '../DrillView'
import { setStudioTimezone } from '@/lib/studioTimezone'

describe('DrillView', () => {
  beforeEach(() => get.mockReset())

  it('walks Organization → Studio → Instructor and sends each choice to the backend', async () => {
    get.mockImplementation(async (url = '') => {
      if (url.includes('teacherID')) return { success: true, data: { level: 'customer', rows: [{ key: 'c1', name: 'Ann', count: 1, value: 400 }] } }
      if (url.includes('locationID')) return { success: true, data: { level: 'instructor', rows: [{ key: 't1', name: 'Yuri', count: 3, value: 900 }] } }
      return { success: true, data: { level: 'studio', rows: [{ key: 's1', name: 'Soho', count: 5, value: 1200 }] } }
    })
    render(<DrillView kind="sales" range="mtd" />)

    fireEvent.click(await screen.findByText('Soho'))
    fireEvent.click(await screen.findByText('Yuri'))
    expect(await screen.findByText('Ann')).toBeInTheDocument()
    const last = get.mock.calls.at(-1)[0]
    expect(last).toContain('locationID=s1')
    expect(last).toContain('teacherID=t1')
    expect(last).toContain('kind=sales')

    // Breadcrumb walks back up.
    fireEvent.click(screen.getByText('Organization'))
    await waitFor(() => expect(screen.getByText('Soho')).toBeInTheDocument())
  })

  it('shows the retry state instead of a blank table when a level fails to load', async () => {
    get.mockResolvedValue({ success: false, error: 'boom' })
    render(<DrillView kind="lessons" range="mtd" />)
    expect(await screen.findByText('Retry')).toBeInTheDocument()
  })

  it('dates a 7pm EST lesson on its studio day, and leaves date-only sales alone', async () => {
    setStudioTimezone('America/New_York')
    // 7pm EST on Dec 17 is exactly midnight UTC on Dec 18.
    get.mockResolvedValue({ success: true, data: { level: 'lines', rows: [{ date: '2026-12-18T00:00:00.000Z', label: 'Private', value: 1 }] } })
    const { unmount } = render(<DrillView kind="lessons" range="mtd" />)
    expect(await screen.findByText('Dec 17, 2026')).toBeInTheDocument()
    unmount()

    render(<DrillView kind="sales" range="mtd" />)
    expect(await screen.findByText('Dec 18, 2026')).toBeInTheDocument()
    setStudioTimezone(null)
  })
})
