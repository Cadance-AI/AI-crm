import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import UsersDialog from '../UsersDialog'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/lib/auth', () => ({ getEffectiveBranch: vi.fn() }))
vi.mock('@/components/shared/LocationSelector', () => ({ default: () => null }))
vi.mock('@/components/shared/RoleSelector', () => ({ default: () => null }))

const users = []

describe('UsersDialog — browser autofill (#214)', () => {
  it("does not look like a login form, so the admin's saved login is not filled in", async () => {
    render(<UsersDialog open onClose={vi.fn()} users={users} />)
    expect(await screen.findByPlaceholderText('Enter password')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByPlaceholderText('user@example.com')).toHaveAttribute('autocomplete', 'off')
  })
})
