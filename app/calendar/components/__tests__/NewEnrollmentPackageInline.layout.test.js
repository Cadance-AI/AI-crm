import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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

function comesBefore(first, second) {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
}

const pkg = {
  _id: 'pk1',
  packageName: 'Starter 8',
  billingType: 'one_time',
  services: [{ serviceCode: 'PL', serviceName: 'Private Lesson', numberOfSessions: 1, pricePerSession: 950 }],
}

describe('Create Enrollment: field order', () => {
  it('Service tab labels the service dropdown and puts notes below the services, above billing type', async () => {
    render(<NewEnrollmentPackageInline serviceOnly customerID="c1" locationID="loc1" onSubmit={vi.fn()} onCancel={() => {}} />)

    const purchaseDate = screen.getByText('Purchase date')
    const dropdown = await screen.findByText(/Select a service to add/)
    const serviceLabels = screen.getAllByText('Service')
    const serviceLabel = serviceLabels.find((el) => el.tagName === 'LABEL')
    const table = screen.getByRole('table')
    const notes = screen.getByLabelText('Notes (optional)')
    const billing = screen.getByText('Billing Type')

    expect(serviceLabel).toBeTruthy()
    expect(comesBefore(purchaseDate, serviceLabel)).toBe(true)
    expect(comesBefore(serviceLabel, dropdown)).toBe(true)
    expect(comesBefore(dropdown, table)).toBe(true)
    expect(comesBefore(table, notes)).toBe(true)
    expect(comesBefore(notes, billing)).toBe(true)
    expect(screen.getAllByLabelText('Notes (optional)')).toHaveLength(1)
  })

  it('Packages tab puts notes below Add Service and above billing type', async () => {
    render(<NewEnrollmentPackageInline packageTemplates={[pkg]} customerID="c1" locationID="loc1" onSubmit={vi.fn()} onCancel={() => {}} />)

    const purchaseDate = screen.getByText('Purchase date')
    const addService = await screen.findByRole('button', { name: /Add Service/ })
    const notes = screen.getByLabelText('Notes (optional)')
    const billing = screen.getByText('Billing Type')

    expect(comesBefore(purchaseDate, addService)).toBe(true)
    expect(comesBefore(addService, notes)).toBe(true)
    expect(comesBefore(notes, billing)).toBe(true)
    expect(screen.getAllByLabelText('Notes (optional)')).toHaveLength(1)
  })
})
