import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EditGiftDetails from '../EditGiftDetails'

vi.mock('@/lib/api', () => ({ default: { patch: vi.fn(), post: vi.fn() } }))
import api from '@/lib/api'

const certificate = {
  _id: 'g1',
  code: 'GC-AAAA-BBBB',
  type: 'services',
  services: [{ quantity: 2, serviceName: 'Private Lesson' }],
  status: 'unclaimed',
  purchaser: { name: 'Jamie Smyth', email: 'jamie@example.com' },
  payment: { method: 'cash' },
}
const updated = { ...certificate, purchaser: { ...certificate.purchaser, name: 'Jamie Smith' } }

const rename = async () => {
  const name = screen.getByLabelText('Purchaser name')
  await userEvent.clear(name)
  await userEvent.type(name, 'Jamie Smith')
}

describe('EditGiftDetails (#175)', () => {
  let onSaved
  const show = (extra = {}) => {
    onSaved = vi.fn()
    render(<EditGiftDetails certificate={{ ...certificate, ...extra }} onSaved={onSaved} onCancel={vi.fn()} />)
  }
  beforeEach(() => {
    vi.clearAllMocks()
    api.patch.mockResolvedValue({ success: true, data: { certificate: updated } })
    api.post.mockResolvedValue({ success: true, data: { certificate: updated } })
  })

  it('saves the corrected wording without emailing, and previews it', async () => {
    show()
    await rename()
    expect(screen.getByText('With love from Jamie Smith')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated, { emailed: false, emailError: '' }))
    expect(api.patch).toHaveBeenCalledWith('/api/gift-certificate/g1', {
      purchaser: { name: 'Jamie Smith', email: 'jamie@example.com' }, recipientName: '', message: '',
    })
    expect(api.post).not.toHaveBeenCalled()
  })

  it('saves before it emails, and says so when only the email fails', async () => {
    api.post.mockResolvedValue({ success: false, error: 'No studio email' })
    show()
    await userEvent.click(screen.getByRole('button', { name: 'Save & email purchaser' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated, { emailed: false, emailError: 'No studio email' }))
    expect(api.post).toHaveBeenCalledWith('/api/gift-certificate/g1/email', {})
  })

  it('sends nothing when the save is refused', async () => {
    api.patch.mockResolvedValue({ success: false, error: 'Already used' })
    show()
    await userEvent.click(screen.getByRole('button', { name: 'Save & email purchaser' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Already used')
    expect(api.post).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('cannot email a certificate that is not paid yet', () => {
    show({ status: 'pending_payment', payment: { method: 'link' } })
    expect(screen.queryByRole('button', { name: 'Save & email purchaser' })).toBeNull()
    expect(screen.getByText(/doesn't resend the payment link/)).toBeInTheDocument()
  })
})
