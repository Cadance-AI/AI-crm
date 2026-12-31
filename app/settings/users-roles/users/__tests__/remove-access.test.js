import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import UsersPage from '../page'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }))
import api from '@/lib/api'
vi.mock('@/components/ui/toast', () => {
  const toast = { success: vi.fn(), error: vi.fn() }
  return { useToast: () => toast }
})
vi.mock('@/lib/auth', () => ({ getCurrentUser: vi.fn(), getEffectiveBranch: vi.fn() }))
import { getCurrentUser } from '@/lib/auth'
vi.mock('@/lib/permissions', () => ({ hasPermission: () => true }))
vi.mock('@/components/layout/MainLayout', () => ({ default: ({ children }) => children }))
vi.mock('../../components/SettingsBackHeader', () => ({ default: () => null }))
vi.mock('../components/UsersDialog', () => ({ default: () => null }))

const users = [
  { _id: 'me', name: 'Leanne', email: 'l@test.com', role: 'Manager', status: 'active' },
  { _id: 'boss', name: 'Eugene', email: 'e@test.com', role: 'superadmin', status: 'active' },
  { _id: 'adam', name: 'Adam', email: 'a@test.com', role: 'Instructor', status: 'active' },
  { _id: 'gone', name: 'Costin', email: 'c@test.com', role: 'Instructor', status: 'inactive' },
]

const openMenu = async (name) => {
  const row = (await screen.findByText(name)).closest('tr')
  await userEvent.click(within(row).getAllByRole('button').at(-1))
}

describe('Users page — remove access (#213)', () => {
  let lessonCount
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    lessonCount = 3
    getCurrentUser.mockReturnValue(users[0])
    api.get.mockImplementation(async (path) => {
      if (path.includes('upcoming-lessons')) return { success: true, data: { count: lessonCount } }
      if (path.startsWith('/api/user?')) return { success: true, data: users, pagination: { total: 4 } }
      return { success: true, data: [] }
    })
    api.put.mockResolvedValue({ success: true, data: { status: 'inactive' } })
    render(<UsersPage />)
  })

  it('warns about upcoming lessons and only acts once confirmed', async () => {
    await openMenu('Adam')
    await userEvent.click(await screen.findByText('Remove access'))
    expect(await screen.findByText(/Adam still has 3 upcoming lessons/)).toBeInTheDocument()
    expect(api.put).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Remove access' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/api/user/adam', { status: 'inactive' }))
    expect(api.delete).not.toHaveBeenCalled()
  })

  it('restores access for someone who was removed', async () => {
    await openMenu('Costin')
    await userEvent.click(await screen.findByText('Restore access'))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/api/user/gone', { status: 'active' }))
  })

  it("is not offered for yourself, or for a superadmin when you aren't one", async () => {
    for (const name of ['Leanne', 'Eugene']) {
      await openMenu(name)
      expect(await screen.findByText('View')).toBeInTheDocument()
      expect(screen.queryByText('Remove access')).not.toBeInTheDocument()
      await userEvent.keyboard('{Escape}')
      await userEvent.click(document.body)
    }
  })
})
