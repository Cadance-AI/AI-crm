import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import ManualCardEntry from '@/components/payments/ManualCardEntry'
import TerminalDeviceField from '@/components/payments/TerminalDeviceField'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('@/app/settings/payments/clover/useCloverDevices', () => {
  const result = { devices: [{ _id: 'clover1', name: 'Old Clover' }], loading: false } // one list, as the real hook keeps it
  return { useCloverDevices: () => result }
})
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ provider: 'square', loading: false }) }))

const card = { attach: vi.fn(async () => {}), destroy: vi.fn(), clear: vi.fn(), tokenize: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  window.Square = { payments: vi.fn(() => ({ card: async () => card })) }
  api.get.mockImplementation(async (url) =>
    url.includes('card-entry')
      ? { success: true, data: { provider: 'square', applicationId: 'app', squareLocationId: 'L1', environment: 'sandbox' } }
      : { success: true, data: [{ _id: 'sq1', label: 'Front desk' }] },
  )
})
afterEach(() => {
  cleanup()
  delete window.Square
})

describe('payment fields at a Square studio', () => {
  it('saves a typed card from its one-time token, marked as keyed in by the studio', async () => {
    card.tokenize.mockResolvedValue({ status: 'OK', token: 'cnon:1' })
    api.post.mockResolvedValue({ success: true, data: { id: 'ccof:1' } })
    const onSaved = vi.fn()
    render(<ManualCardEntry locationID="loc" customerID="cust" onSaved={onSaved} />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save card' }).disabled).toBe(false))
    expect(window.Square.payments).toHaveBeenCalledWith('app', 'L1')
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 'ccof:1' }))
    expect(card.tokenize.mock.calls[0][0]).toMatchObject({ intent: 'STORE', sellerKeyedIn: true })
    expect(api.post.mock.calls[0][1]).toEqual({ locationID: 'loc', paymentMethodId: 'cnon:1' })
  })

  it('shows what is wrong with a card and sends nothing', async () => {
    card.tokenize.mockResolvedValue({ status: 'INVALID', errors: [{ message: 'Credit card number is not valid' }] })
    render(<ManualCardEntry locationID="loc" customerID="cust" onSaved={vi.fn()} />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save card' }).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    expect(await screen.findByText('Credit card number is not valid')).toBeTruthy()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('charges a Square Terminal, never a Clover device left over from before', async () => {
    const onDeviceChange = vi.fn()
    render(<TerminalDeviceField method="terminal" locationID="loc" deviceID="" onDeviceChange={onDeviceChange} />)
    expect(await screen.findByRole('option', { name: 'Front desk' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Old Clover' })).toBeNull()
    expect(api.get.mock.calls[0][0]).toContain('/api/payments/square/readers')
    expect(onDeviceChange).toHaveBeenCalledWith('sq1')
  })
})
