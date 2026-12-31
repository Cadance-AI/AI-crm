import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock('@/lib/ownerApi', () => ({ ownerApi: api }))
vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'org1' }) }))
vi.mock('../../../components/InvoicePreviewCard', () => ({ default: () => null }))

import OwnerStudioDetailPage from '../page'

const studio = {
  _id: 'org1',
  name: 'test organisation',
  locationCount: 0,
  locations: [],
  locationTerms: [],
  subscription: {
    status: 'active',
    kiraEnabled: true,
    notes: '',
    paidStartedAt: '2026-12-22T15:00:00.000Z',
    currentCycleEnd: '2027-01-22T15:00:00.000Z',
    cancelAtPeriodEnd: true,
  },
}

async function confirm(name) {
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name }))
}

describe('owner plan controls', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockResolvedValue({ success: true, data: studio })
    api.patch.mockResolvedValue({ success: true, data: studio })
  })

  it('sends only the edited field, so a note does not undo a cancellation', async () => {
    render(<OwnerStudioDetailPage />)
    await screen.findByRole('button', { name: 'Save changes' })
    fireEvent.change(document.querySelector('textarea'), { target: { value: 'Called today' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await confirm('Save changes')
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/api/owner/studios/org1', { notes: 'Called today' }))
  })

  it('withdraws a scheduled cancellation after confirmation', async () => {
    render(<OwnerStudioDetailPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Keep subscription' }))
    expect(api.patch).not.toHaveBeenCalled()
    await confirm('Keep subscription')
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/api/owner/studios/org1', { status: 'active' }))
  })

  it('does not offer a trial to a paid organisation, and saves nothing without changes', async () => {
    render(<OwnerStudioDetailPage />)
    expect((await screen.findByRole('option', { name: 'trial' })).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('There are no changes to save.')).toBeTruthy()
    expect(api.patch).not.toHaveBeenCalled()
  })
})
