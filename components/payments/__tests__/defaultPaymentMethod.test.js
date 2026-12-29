import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, renderHook, act } from '@testing-library/react'
import api from '@/lib/api'
import NewEnrollmentPackageInline from '@/app/calendar/components/NewEnrollmentPackageInline'
import { CreateEventPurchaseDialog } from '@/app/settings/setup/components/EventsPurchases'
import AssignMembershipForm from '@/components/membership/AssignMembershipForm'
import PayInstallmentDialog from '../PayInstallmentDialog'
import TerminalDeviceField from '../TerminalDeviceField'
import { methodWithoutCharge, resolvePaymentMethod, useDefaultPaymentMethod, useHasTerminal } from '../useDefaultPaymentMethod'

const state = vi.hoisted(() => ({ readers: [], price: 500, failReaders: false }))

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) => {
      if (url.startsWith('/api/wallet/')) return { success: true, data: { balance: 100 } }
      if (url.startsWith('/api/payments/stripe/readers')) {
        return state.failReaders ? { success: false, error: 'Forbidden' } : { success: true, data: state.readers }
      }
      if (url.startsWith('/api/customer?')) return { success: true, data: [{ _id: 'c1', name: 'Kaley', locationID: 'loc1' }] }
      if (url.startsWith('/api/purchase-template')) {
        return { success: true, data: [{ _id: 't1', name: 'Showcase', lineItems: [{ name: 'Entry', quantity: 1, unitPrice: state.price, discount: 0 }] }] }
      }
      if (url.startsWith('/api/membership')) {
        return { success: true, data: [{ _id: 'm1', membershipName: 'Monthly', price: state.price, durationDays: 30 }] }
      }
      return { success: true, data: [] }
    }),
    post: vi.fn(async (url) => {
      if (url === '/api/purchase') return { success: true, data: { _id: 'p1' } }
      return { success: true, data: { plan: { _id: 'plan1' } } }
    }),
    patch: vi.fn(async () => ({ success: true })),
  },
}))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({
  useCardProcessor: (id) => (id ? { ready: true, provider: 'stripe', loading: false } : { ready: false, provider: null, loading: false }),
}))

const READER = { _id: 'r1', label: 'Front desk' }
const TWO = [READER, { _id: 'r2', label: 'Studio B' }]
const isPicked = (name) => screen.getByRole('button', { name }).className.includes('shadow-sm')
const post = (path) => api.post.mock.calls.find(([url]) => url === path)?.[1]

beforeEach(() => {
  vi.clearAllMocks()
  state.readers = [READER]
  state.price = 500
  state.failReaders = false
})

describe('default payment method rule', () => {
  it('starts on Terminal with a reader and on Cash without one', () => {
    expect(resolvePaymentMethod(null, true)).toBe('terminal')
    expect(resolvePaymentMethod(null, null)).toBe('terminal')
    expect(resolvePaymentMethod(null, false)).toBe('cash')
  })

  it('keeps the pick staff made, unless it is not offered', () => {
    expect(resolvePaymentMethod('cheque', true)).toBe('cheque')
    expect(resolvePaymentMethod('terminal', false)).toBe('terminal')
    expect(resolvePaymentMethod('terminal', true, [{ value: 'cash' }])).toBe('cash')
    expect(resolvePaymentMethod(null, true, [{ value: 'terminal', disabled: true }])).toBe('cash')
  })

  it('follows availability until staff pick, and again after reset', () => {
    const { result, rerender } = renderHook(({ on }) => useDefaultPaymentMethod(on), { initialProps: { on: false } })
    expect(result.current[0]).toBe('cash')
    rerender({ on: true })
    expect(result.current[0]).toBe('terminal')
    act(() => result.current[1]('cheque'))
    rerender({ on: false })
    expect(result.current[0]).toBe('cheque')
    act(() => result.current[2]())
    expect(result.current[0]).toBe('cash')
  })

  it('treats a missing location or an unreadable list as no reader', async () => {
    expect(renderHook(() => useHasTerminal(null)).result.current).toBe(false)
    state.failReaders = true
    const { result } = renderHook(() => useHasTerminal('loc1'))
    await waitFor(() => expect(result.current).toBe(false))
  })

  it('never records a reader or saved-card method when nothing is charged', () => {
    expect(methodWithoutCharge('terminal')).toBe('cash')
    expect(methodWithoutCharge('saved_card')).toBe('cash')
    expect(methodWithoutCharge('cheque')).toBe('cheque')
  })

  it('drops a reader that belongs to another location', async () => {
    state.readers = TWO
    const onDeviceChange = vi.fn()
    render(<TerminalDeviceField method="terminal" locationID="loc1" deviceID="elsewhere" onDeviceChange={onDeviceChange} />)
    await waitFor(() => expect(onDeviceChange).toHaveBeenCalledWith(''))
  })
})

describe('Create Enrollment default', () => {
  const pkg = (billingType = 'one_time', price = 500) => ({
    _id: 'pk1', packageName: 'Starter', billingType,
    services: [{ serviceCode: 'PL', serviceName: 'Private', numberOfSessions: 1, pricePerSession: price }],
  })
  async function open(template = pkg()) {
    const onSubmit = vi.fn(async () => ({ ok: true }))
    render(<NewEnrollmentPackageInline packageTemplates={[template]} customerID="c1" locationID="loc1" onSubmit={onSubmit} onCancel={() => {}} />)
    await waitFor(() => expect(screen.getByRole('button', { name: /Next: Payment/ })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: /Next: Payment/ }))
    await screen.findByRole('button', { name: /Create Enrollment/ })
    return onSubmit
  }
  const submit = () => screen.getByRole('button', { name: /Create Enrollment/ })
  const sent = async (onSubmit) => {
    fireEvent.click(submit())
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    return onSubmit.mock.calls[0][0].billing
  }

  it('charges the only reader by default', async () => {
    const onSubmit = await open()
    await waitFor(() => expect(submit()).toBeEnabled())
    expect(isPicked('Terminal')).toBe(true)
    expect(await sent(onSubmit)).toMatchObject({ method: 'terminal', deviceID: 'r1' })
  })

  it('opens on Cash where no reader is paired', async () => {
    state.readers = []
    const onSubmit = await open()
    await waitFor(() => expect(isPicked('Cash')).toBe(true))
    expect(await sent(onSubmit)).toMatchObject({ method: 'cash' })
  })

  it('an unpaid one-time sale does not send Terminal without a reader', async () => {
    state.readers = TWO
    const onSubmit = await open()
    fireEvent.click(screen.getByText('Collect payment now').nextElementSibling)
    const billing = await sent(onSubmit)
    expect(billing).toMatchObject({ method: 'cash', collectNow: false })
    expect(billing.deviceID).toBeUndefined()
  })

  it('a free package can be created and still offers a tip', async () => {
    const onSubmit = await open(pkg('one_time', 0))
    expect(screen.getByText('Add a tip?')).toBeInTheDocument()
    expect(submit()).toBeEnabled()
    expect(await sent(onSubmit)).toMatchObject({ method: 'cash', collectNow: false })
  })

  it('a pay-per-session package can be created', async () => {
    const onSubmit = await open(pkg('pay_per_session'))
    expect(screen.getByText('Add a tip?')).toBeInTheDocument()
    expect(submit()).toBeEnabled()
    expect(await sent(onSubmit)).toMatchObject({ method: 'cash', collectNow: false })
  })
})

describe('Events & Products default', () => {
  async function open() {
    render(<CreateEventPurchaseDialog open onClose={() => {}} initialCustomerID="c1" initialCustomerName="Kaley" />)
    const template = await screen.findByRole('option', { name: 'Showcase' })
    fireEvent.change(template.closest('select'), { target: { value: 't1' } })
    fireEvent.click(screen.getByRole('button', { name: /Next: Payment/ }))
    await screen.findByText('Payment method')
  }

  it('charges the reader by default and leaves the tip to it', async () => {
    await open()
    await screen.findByRole('option', { name: 'Front desk' })
    expect(screen.queryByText('Add a tip for a teacher')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Create & record payment/ }))
    await waitFor(() => expect(post('/api/payment')).toBeTruthy())
    expect(post('/api/payment')).toMatchObject({ method: 'terminal', deviceID: 'r1' })
  })

  it('a free purchase is not blocked by a missing reader', async () => {
    state.readers = TWO
    state.price = 0
    await open()
    const create = screen.getByRole('button', { name: /Create & record payment/ })
    expect(create).toBeEnabled()
    fireEvent.click(create)
    await waitFor(() => expect(post('/api/purchase')).toBeTruthy())
    expect(post('/api/payment')).toBeUndefined()
  })

  it('a flexible schedule with no initial payment needs no reader', async () => {
    state.readers = TWO
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Flexible' }))
    fireEvent.change(screen.getAllByDisplayValue('').find((el) => el.type === 'date'), { target: { value: '2027-01-04' } })
    fireEvent.change(screen.getAllByPlaceholderText('0.00').at(-1), { target: { value: '500' } })
    const create = screen.getByRole('button', { name: 'Create schedule' })
    expect(create).toBeEnabled()
    fireEvent.click(create)
    await waitFor(() => expect(post('/api/payment-plan/purchase')).toBeTruthy())
    const { collectNow, billing } = post('/api/payment-plan/purchase')
    expect(collectNow).toBe(false)
    expect(billing.method).toBe('cash')
    expect(billing.deviceID).toBeUndefined()
  })

  it('a shortfall method a plan cannot use falls back to one it can', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Wallet' }))
    fireEvent.change(screen.getByLabelText('Collect the rest by'), { target: { value: 'card' } })
    fireEvent.click(screen.getByRole('button', { name: 'Payment plan' }))
    expect(screen.getByLabelText('Collect the rest by')).toHaveValue('terminal')
  })
})

describe('Assign Membership default', () => {
  const form = (locationID) => <AssignMembershipForm customerID="c1" locationID={locationID} onSuccess={() => {}} onCancel={() => {}} />

  it('moves to Terminal once the student studio is known', async () => {
    const { rerender } = render(form(null))
    await screen.findByRole('button', { name: 'Cash' })
    expect(isPicked('Cash')).toBe(true)
    rerender(form('loc1'))
    await waitFor(() => expect(isPicked('Terminal')).toBe(true))
  })

  it('a free membership does not send Terminal', async () => {
    state.price = 0
    render(form('loc1'))
    await screen.findByRole('option', { name: /Monthly/ })
    fireEvent.click(screen.getByRole('button', { name: 'Assign Membership' }))
    await waitFor(() => expect(post('/api/customer-membership')).toBeTruthy())
    expect(post('/api/customer-membership').billing.method).toBe('cash')
  })
})

describe('Pay installment default', () => {
  const plan = { _id: 'plan1', customerID: 'c1', installments: [{ amount: 200, status: 'pending', dueDate: '2027-01-01' }] }

  it('opens on Cash without a reader', async () => {
    state.readers = []
    render(<PayInstallmentDialog open onClose={() => {}} plan={plan} installmentIndex={0} billingType="payment_plan" locationID="loc1" onSuccess={() => {}} />)
    await waitFor(() => expect(isPicked('Cash')).toBe(true))
  })

  it('opens on Terminal with a reader', async () => {
    render(<PayInstallmentDialog open onClose={() => {}} plan={plan} installmentIndex={0} billingType="payment_plan" locationID="loc1" onSuccess={() => {}} />)
    await screen.findByRole('option', { name: 'Front desk' })
    expect(isPicked('Terminal')).toBe(true)
  })
})
