import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import AiAccessNotice from '../AiAccessNotice'

const get = vi.fn()

vi.mock('@/lib/api', () => ({ default: { get: (...args) => get(...args) } }))

const reply = (data) => get.mockResolvedValue({ success: true, data })

describe('AiAccessNotice', () => {
  beforeEach(() => get.mockReset())

  it('says Kira is required for a Core studio', async () => {
    reply({ allowed: false, code: 'KIRA_REQUIRED', message: 'AI texting needs Kira.', blockedStudios: [] })
    render(<AiAccessNotice />)
    expect(await screen.findByText('Kira required')).toBeInTheDocument()
    expect(screen.getByText(/AI texting needs Kira\./)).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith('/api/organisation/ai-access')
  })

  it('names the studios without AI when all branches are shown', async () => {
    reply({ allowed: true, blockedStudios: ['Core Studio', 'None Studio'] })
    render(<AiAccessNotice />)
    expect(await screen.findByText(/Core Studio, None Studio/)).toBeInTheDocument()
  })

  it('shows nothing when AI is included', async () => {
    reply({ allowed: true, blockedStudios: [] })
    const { container } = render(<AiAccessNotice />)
    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('shows nothing when the check fails', async () => {
    get.mockResolvedValue({ success: false, error: 'Network error' })
    const { container } = render(<AiAccessNotice />)
    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })
})
