import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import UsersDialog from '../UsersDialog'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
import api from '@/lib/api'
vi.mock('@/components/ui/toast', () => {
  const toast = { success: vi.fn(), error: vi.fn() }
  return { useToast: () => toast }
})
vi.mock('@/lib/auth', () => ({ getEffectiveBranch: vi.fn() }))
import { getEffectiveBranch } from '@/lib/auth'
vi.mock('@/components/shared/LocationSelector', () => ({ default: () => null }))
vi.mock('@/components/shared/RoleSelector', () => ({ default: () => null }))

const user = {
  _id: 'u1',
  name: 'Valencia',
  email: 'addy@gmail.com',
  role: 'Instructor',
  status: 'active',
  locationID: ['soho', 'fortlee'],
  showOnCalendarByLocation: [{ locationID: 'fortlee', visible: false }],
}
const users = [user]
const roles = [{ role: 'Instructor', showOnCalendar: true }]

const save = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(api.put).toHaveBeenCalled())
  return api.put.mock.calls[0][1]
}

describe('UsersDialog — editing (#174)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockResolvedValue({ success: true, data: [] })
    api.put.mockResolvedValue({ success: true, data: user })
    getEffectiveBranch.mockReturnValue('fortlee')
    render(<UsersDialog open onClose={vi.fn()} users={users} initialUserId="u1" rolesList={roles} />)
  })

  it('sends the edited email and leaves an untouched calendar toggle out', async () => {
    const email = await screen.findByPlaceholderText('user@example.com')
    await userEvent.clear(email)
    await userEvent.type(email, 'new@gmail.com')
    const body = await save()
    expect(body.email).toBe('new@gmail.com')
    expect(body).not.toHaveProperty('showOnCalendar')
  })

  it('changes calendar visibility for the studio being viewed only', async () => {
    const toggle = await screen.findByRole('switch', { name: 'Show on calendar' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(toggle)
    const body = await save()
    expect(body).toMatchObject({ showOnCalendar: true, calendarLocationID: 'fortlee' })
  })
})
