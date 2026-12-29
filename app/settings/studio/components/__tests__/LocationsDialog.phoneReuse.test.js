import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LocationsDialog from '../LocationsDialog'

vi.mock('@/lib/api', () => ({
  default: { get: vi.fn(), put: vi.fn(), post: vi.fn() },
}))
import api from '@/lib/api'

vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}))

const location = {
  _id: 'loc-1',
  name: 'Downtown Studio',
  address: '1 Main St',
  city: 'Austin',
  state: 'TX',
  zip: '73301',
  email: 'downtown@studio.test',
  timezone: 'America/Chicago',
  status: 'active',
  operatingHours: [],
}

function renderDialog(overrides = {}) {
  return render(
    <LocationsDialog
      open
      onClose={vi.fn()}
      locations={[{ ...location, ...overrides }]}
      onRefresh={vi.fn()}
      initialLocationId="loc-1"
    />,
  )
}

describe('LocationsDialog — number another studio used before', () => {
  const refusal = { success: false, status: 409, error: 'This number was used before by Uptown.' }

  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.restoreAllMocks())

  async function saveWith(answer) {
    api.put.mockResolvedValueOnce(refusal).mockResolvedValue({ success: true, data: { ...location } })
    window.confirm = vi.fn(() => answer)
    const user = userEvent.setup()
    renderDialog({ phoneNumber: '+12015550101' })
    await user.click(await screen.findByRole('button', { name: /^Save/i }))
    await waitFor(() => expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('Uptown')))
  }

  it('saves again with the confirmation when staff accept', async () => {
    await saveWith(true)
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
    expect(api.put.mock.calls[1][1].confirmPhoneReuse).toBe(true)
  })

  it('saves nothing more when staff cancel', async () => {
    await saveWith(false)
    await waitFor(() => expect(screen.getByRole('button', { name: /^Save/i })).toBeEnabled())
    expect(api.put).toHaveBeenCalledTimes(1)
  })
})
