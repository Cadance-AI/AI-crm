import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import NewEnrollmentPackageInline from '../NewEnrollmentPackageInline'

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(async (url) =>
      url.startsWith('/api/wallet/') ? { success: true, data: { balance: 0 } } : { success: true, data: [] },
    ),
    post: vi.fn(),
  },
}))
vi.mock('@/app/settings/payments/useCardProcessor', () => ({ useCardProcessor: () => ({ ready: true }) }))

const pkg = {
  _id: 'pk-flex',
  packageName: 'Flex 1400',
  billingType: 'flexible',
  services: [{ serviceCode: 'PL', serviceName: 'Private Lesson', numberOfSessions: 7, pricePerSession: 200 }],
}

async function openFlexibleSchedule() {
  render(
    <NewEnrollmentPackageInline
      packageTemplates={[pkg]}
      customerID="c1"
      locationID="loc1"
      onSubmit={vi.fn()}
      onCancel={() => {}}
    />,
  )
  if (!screen.queryByRole('button', { name: 'Flex 1400' })) {
    fireEvent.click(screen.getByRole('button', { name: 'Select package…' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Flex 1400' }))
  }
  fireEvent.click(screen.getByRole('button', { name: 'Flexible' }))
  await screen.findByText('Future payments')
}

describe('Create Enrollment: flexible payment amounts stay as typed', () => {
  it('keeps the first payment at $200 when the second payment is changed to $600', async () => {
    await openFlexibleSchedule()
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))

    const amounts = screen.getAllByPlaceholderText('0.00')
    const futureAmounts = amounts.slice(-2)
    fireEvent.change(futureAmounts[0], { target: { value: '200' } })
    fireEvent.change(futureAmounts[1], { target: { value: '600' } })

    expect(futureAmounts[0]).toHaveValue(200)
    expect(futureAmounts[1]).toHaveValue(600)
    expect(screen.getByText('$600.00')).toBeInTheDocument()
  })

  it('keeps a typed $600 when another payment is added', async () => {
    await openFlexibleSchedule()
    const first = screen.getAllByPlaceholderText('0.00').at(-1)
    fireEvent.change(first, { target: { value: '600' } })
    fireEvent.click(screen.getByRole('button', { name: /Add another payment/ }))

    const amounts = screen.getAllByPlaceholderText('0.00')
    expect(amounts.at(-2)).toHaveValue(600)
    expect(amounts.at(-1)).toHaveValue(800)
  })

  it('puts the leftover on a blank future payment when the initial payment changes', async () => {
    await openFlexibleSchedule()
    fireEvent.change(screen.getAllByPlaceholderText('0.00')[0], { target: { value: '700' } })
    expect(screen.getAllByPlaceholderText('0.00').at(-1)).toHaveValue(700)
  })

  it('does not rewrite future payments when the initial payment changes', async () => {
    await openFlexibleSchedule()
    const amounts = screen.getAllByPlaceholderText('0.00')
    const initial = amounts[0]
    const future = amounts.at(-1)
    fireEvent.change(future, { target: { value: '600' } })
    fireEvent.change(initial, { target: { value: '200' } })

    expect(future).toHaveValue(600)
    expect(screen.getByText('$600.00')).toBeInTheDocument()
  })
})
