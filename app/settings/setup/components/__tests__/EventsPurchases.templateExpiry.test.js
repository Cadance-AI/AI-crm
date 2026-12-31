import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { todayDateInput } from '@/lib/studioLocalDate'
import { CreateEventPurchaseDialog, SavedTemplatesTab } from '../EventsPurchases'

const lineItems = [{ name: 'Competition Package', quantity: 1, unitPrice: 100, discount: 0 }]
const today = todayDateInput()
const TEMPLATES = [
  { _id: 'future', name: 'Future', expiryDate: '2099-03-15', locationID: ['l1'], lineItems },
  { _id: 'other', name: 'Other', expiryDate: '2099-06-20', locationID: ['l1'], lineItems },
  { _id: 'today', name: 'Today', expiryDate: today, locationID: ['l1'], lineItems },
  { _id: 'past', name: 'Past', expiryDate: '2020-01-10', locationID: ['l1'], lineItems },
  { _id: 'none', name: 'Undated', locationID: ['l1'], lineItems },
]

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ provider: null }) }))
vi.mock('@/components/shared/LocationSelector', () => ({ default: () => null }))

beforeEach(() => {
  vi.clearAllMocks()
  api.get.mockImplementation(async (url) => {
    const single = url.match(/^\/api\/purchase-template\/(\w+)$/)
    if (single) return { success: true, data: TEMPLATES.find((t) => t._id === single[1]) }
    if (url.startsWith('/api/purchase-template')) return { success: true, data: TEMPLATES }
    return { success: true, data: [] }
  })
  api.put.mockResolvedValue({ success: true, data: {} })
})

const expiry = () => screen.getByLabelText('Expiry date (event end)')

describe('New purchase: expiry date from the template', () => {
  const dialog = (open = true) => <CreateEventPurchaseDialog open={open} onClose={() => {}} initialCustomerID="c1" initialCustomerName="Kaley" />
  async function pick(id) {
    const option = await screen.findByRole('option', { name: 'Future' })
    fireEvent.change(option.closest('select'), { target: { value: id } })
  }

  it('fills in the date, and today still counts', async () => {
    render(dialog())
    await pick('future')
    expect(expiry()).toHaveValue('2099-03-15')
    await pick('today')
    expect(expiry()).toHaveValue(today)
  })

  it('does not fill in a date that has passed, and says why', async () => {
    render(dialog())
    await pick('past')
    expect(expiry()).toHaveValue('')
    expect(screen.getByRole('status')).toHaveTextContent('Jan 10, 2020')
    fireEvent.change(expiry(), { target: { value: '2099-01-01' } })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('switching templates replaces the date, or clears the one the last template gave', async () => {
    render(dialog())
    await pick('future')
    await pick('other')
    expect(expiry()).toHaveValue('2099-06-20')
    await pick('none')
    expect(expiry()).toHaveValue('')
  })

  it('keeps a date picked by hand when the template has none', async () => {
    render(dialog())
    await pick('future')
    fireEvent.change(expiry(), { target: { value: '2099-09-09' } })
    await pick('none')
    expect(expiry()).toHaveValue('2099-09-09')
  })

  it('starts empty for the next student', async () => {
    const { rerender } = render(dialog())
    await pick('future')
    rerender(dialog(false))
    rerender(dialog())
    await screen.findByRole('option', { name: 'Future' })
    expect(expiry()).toHaveValue('')
  })
})

describe('Saved Templates: expiry date', () => {
  async function openEdit(name) {
    render(<SavedTemplatesTab />)
    fireEvent.click(await screen.findByText(name))
    await screen.findByText('Edit Saved Template')
  }
  const saved = () => api.put.mock.calls[0][1].expiryDate

  it('lists each date and marks the ones that have passed', async () => {
    render(<SavedTemplatesTab />)
    const past = (await screen.findByText('Past')).closest('tr')
    expect(within(past).getByText(/Jan 10, 2020/)).toBeInTheDocument()
    expect(within(past).getByText('Passed')).toBeInTheDocument()
    const future = screen.getByText('Future').closest('tr')
    expect(within(future).getByText(/Mar 15, 2099/)).toBeInTheDocument()
    expect(within(future).queryByText('Passed')).toBeNull()
  })

  it('reloads the list when the refresh key changes', async () => {
    const lists = () => api.get.mock.calls.filter(([url]) => url.startsWith('/api/purchase-template?')).length
    const { rerender } = render(<SavedTemplatesTab refreshKey={0} />)
    await screen.findByText('Future')
    const before = lists()
    rerender(<SavedTemplatesTab refreshKey={1} />)
    await waitFor(() => expect(lists()).toBe(before + 1))
  })

  it('loads the saved date and sends the new one', async () => {
    await openEdit('Future')
    expect(expiry()).toHaveValue('2099-03-15')
    fireEvent.change(expiry(), { target: { value: '2099-04-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(api.put).toHaveBeenCalled())
    expect(saved()).toBe('2099-04-01')
  })

  it('sends null when the date is cleared', async () => {
    await openEdit('Future')
    fireEvent.change(expiry(), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(api.put).toHaveBeenCalled())
    expect(saved()).toBeNull()
  })
})
