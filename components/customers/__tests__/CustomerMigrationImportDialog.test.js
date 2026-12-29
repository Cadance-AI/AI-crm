import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, configure } from '@testing-library/react'

const { post, get, toast } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/api', () => ({ default: { post, get } }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }))

import CustomerMigrationImportDialog from '../CustomerMigrationImportDialog'

// Several full screens per test; the 1s default is too tight when the whole suite runs.
configure({ asyncUtilTimeout: 10000 })
vi.setConfig({ testTimeout: 30000 })

const HEADERS = 'First Name,Last Name,Email,Studio,Program Name,Sessions Total (bought),Contracted Value $ (0 if bonus/free),Cash Collected to Date $,Balance Due $'
const CSV = `${HEADERS}
Test,Student,jp@test.com,Midtown,Privates,19,2755.00,0.00,290.00
Test,Student,jp@test.com,Midtown,Special,50,999.00,999.00,0.00`
const REASON = 'Balance Due is wrong'
const counts = { customersCreated: 1, customersMatched: 0, enrollmentsCreated: 1, enrollmentsSkipped: 0, packagesCreated: 1, servicesCreated: 0 }

// Drives the real upload -> mapping -> validate -> import flow against a stubbed API.
async function importFile(rowErrors) {
  post.mockImplementation(async (url) => {
    if (url.endsWith('/mapping/find')) return { success: true, data: { found: false } }
    if (url.endsWith('/validate')) return { success: true, data: { ...counts, rowErrors } }
    return { success: true, data: { ...counts, rowErrors, batchID: 'b1', customersDetail: [{ legacyCustomerID: 'email:jp@test.com', customerID: 'c1', name: 'Test Student' }] } }
  })
  render(<CustomerMigrationImportDialog quickImportFields={[]} />)
  fireEvent.click(screen.getAllByRole('button')[0])
  const input = await waitFor(() => {
    const el = document.querySelector('input[type="file"][accept=".csv,.xlsx,.xls"]')
    expect(el).toBeTruthy()
    return el
  })
  fireEvent.change(input, { target: { files: [new File([CSV], 'import.csv', { type: 'text/csv' })] } })
  fireEvent.click(await screen.findByRole('button', { name: 'Use once' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Validate' }))
  await screen.findByText('Enrollments to create')
}

describe('CustomerMigrationImportDialog — skipped rows (issue #221)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('names the skipped package before the import and again after it', async () => {
    await importFile([{ sheet: 'enrollments', rowIndex: 0, message: REASON }])
    expect(screen.getByRole('alert').textContent).toContain('1 row will NOT be imported')
    expect(screen.getByRole('alert').textContent).toContain('Test Student · Privates')

    fireEvent.click(screen.getByRole('button', { name: /Import test batch/ }))
    await screen.findByText(/The other rows in the test batch were imported/)
    expect(screen.getByRole('alert').textContent).toContain('1 row was NOT imported')
    expect(screen.getByRole('alert').textContent).toContain(REASON)
    expect(toast.error).toHaveBeenCalledTimes(1)
  })

  it('names it on the final screen of a full import too', async () => {
    get.mockResolvedValue({ success: false })
    await importFile([{ sheet: 'enrollments', rowIndex: 0, message: REASON }])
    fireEvent.click(screen.getByLabelText('Test on 10 first'))
    fireEvent.click(screen.getByRole('button', { name: 'Import' }))
    await screen.findByText('The other rows were imported')
    expect(screen.getByRole('alert').textContent).toContain('Test Student · Privates')
  })

  it('shows no alert when there are only warnings', async () => {
    await importFile([{ sheet: 'enrollments', rowIndex: 0, message: 'heads up', severity: 'warning' }])
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
