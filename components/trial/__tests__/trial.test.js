import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import TrialCountdown from '../TrialCountdown'
import UpgradeFlow from '../UpgradeFlow'
import DemoChat from '../DemoChat'
import { checkoutReturnPath } from '@/lib/checkoutReturn'
import { TRIAL_LOCKED_EVENT, formatDuration, isTrialLocked, trialCountdownText, trialDaysLeft } from '@/lib/trial'
import { createTurnDetector, pickRecordingType } from '@/lib/demoAudio'

const get = vi.fn()
const post = vi.fn()
let token = 'a'
let n = 0

vi.mock('@/lib/api', () => ({ default: { get: (...a) => get(...a), post: (...a) => post(...a) } }))
vi.mock('@/lib/auth', () => ({
  getCurrentUserId: () => token,
  getCurrentUser: () => ({ role: 'superadmin', email: 'a@b.test' }),
  setSelectedBranch: vi.fn(),
  logout: vi.fn(),
}))
vi.mock('@/lib/permissions', () => ({ canAccessRoute: () => true, getDefaultRedirect: () => '/dashboard' }))

const DAY = 86400000
const plan = (id, name, total, kira) => ({ plan: id, name, total, perStudio: total, listTotal: total, studioCount: 1, smsPerStudio: 3000, callMinutesPerStudio: 1000, kira })
const trial = (over = {}) => ({
  trial: true,
  expired: false,
  trialEndsAt: new Date(Date.now() + 13.5 * DAY).toISOString(),
  daysRemaining: 14,
  canUpgrade: true,
  checkoutAvailable: true,
  studios: ['Ballroom'],
  plans: [plan('core', 'Core', 399, false), plan('core_kira', 'Core + Kira', 698, true)],
  ...over,
})
const reply = (data) => get.mockResolvedValue({ success: true, data })

beforeEach(() => {
  get.mockReset()
  post.mockReset()
  token = `t${++n}`
  window.history.replaceState(null, '', '/')
})

describe('trial helpers', () => {
  it('counts days up and trusts only the server for the lock', () => {
    expect(trialDaysLeft(new Date(DAY + 1).toISOString(), 0)).toBe(2)
    expect(trialDaysLeft(new Date(0).toISOString(), 1)).toBe(0)
    expect(trialCountdownText(1)).toBe('1 day left')
    expect(isTrialLocked({ trial: true, expired: false, trialEndsAt: new Date(0) })).toBe(false)
    expect(isTrialLocked({ trial: true, expired: true })).toBe(true)
    expect(formatDuration(125)).toBe('2:05')
  })

  it('keeps upgrade checkout returns across sign-in', () => {
    expect(checkoutReturnPath('/upgrade', '?checkout=upgrade&session_id=cs_1')).toBe('/upgrade?checkout=upgrade&session_id=cs_1')
    expect(checkoutReturnPath('/upgrade', '?checkout=upgrade_cancel')).toBe('/upgrade?checkout=upgrade_cancel')
    expect(checkoutReturnPath('/upgrade', '?checkout=success&session_id=cs_1')).toBeNull()
  })

  it('ends a spoken turn after a pause', () => {
    const detector = createTurnDetector({ startAt: 0 })
    expect(detector.sample(0.1, 0)).toBe('waiting')
    expect(detector.sample(0.1, 200)).toBe('speaking')
    expect(detector.sample(0, 1000)).toBe('speaking')
    expect(detector.sample(0, 1600)).toBe('done')
    expect(createTurnDetector({ startAt: 0 }).sample(0, 12000)).toBe('idle')
    expect(pickRecordingType((type) => type === 'audio/mp4')).toBe('audio/mp4')
  })
})

describe('TrialCountdown', () => {
  it('shows the days left with links to the demo and plans', async () => {
    reply(trial())
    render(<TrialCountdown />)
    const pill = await screen.findByRole('button', { name: 'Free trial, 14 days left' })
    fireEvent.click(pill)
    expect(screen.getByRole('link', { name: 'Try Kira' })).toHaveAttribute('href', '/ai-automation/try-kira')
    expect(screen.getByRole('link', { name: 'Choose a plan' })).toHaveAttribute('href', '/upgrade')
  })

  it('shows nothing outside a signup trial', async () => {
    reply({ trial: false })
    const { container } = render(<TrialCountdown />)
    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('hides when the server reports the trial is locked', async () => {
    reply(trial())
    render(<TrialCountdown />)
    await screen.findByRole('button', { name: /Free trial/ })
    window.dispatchEvent(new Event(TRIAL_LOCKED_EVENT))
    await waitFor(() => expect(screen.queryByRole('button', { name: /Free trial/ })).toBeNull())
  })
})

describe('UpgradeFlow', () => {
  it('asks for confirmation before starting checkout', async () => {
    reply(trial({ expired: true }))
    post.mockResolvedValue({ success: false, status: 409, error: 'Card declined', errorData: { code: 'X' } })
    render(<UpgradeFlow />)
    expect(await screen.findByText('Your free trial has ended')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Choose Core + Kira' }))
    expect(post).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/trial/upgrade', { plan: 'core_kira' }))
    expect(await screen.findByText('Card declined')).toBeInTheDocument()
  })

  it('confirms a checkout return and reports the plan', async () => {
    window.history.replaceState(null, '', '/upgrade?checkout=upgrade&session_id=cs_9')
    reply({ trial: false })
    post.mockResolvedValue({ success: true, data: { upgraded: true, plan: 'core', invoiceNumbers: ['INV-1'] } })
    render(<UpgradeFlow />)
    expect(await screen.findByText("You're on Core")).toBeInTheDocument()
    expect(post).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Invoice INV-1 paid')).toBeInTheDocument()
  })

  it('offers a first studio when the trial has none', async () => {
    reply(trial({ studios: [], firstStudio: { name: 'New Co', address: '1 Main', email: 'n@c.test' } }))
    post.mockResolvedValue({ success: true, data: { _id: 'loc' } })
    render(<UpgradeFlow />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add studio' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/trial/first-studio', expect.objectContaining({ name: 'New Co' })))
  })

  it('does not claim success from a made-up checkout link', async () => {
    window.history.replaceState(null, '', '/upgrade?checkout=done')
    reply(trial())
    render(<UpgradeFlow />)
    expect(await screen.findByText('Choose your plan')).toBeInTheDocument()
    expect(screen.queryByText('Your plan is active')).toBeNull()
  })

  it('treats an unpaid checkout return as not paid', async () => {
    window.history.replaceState(null, '', '/upgrade?checkout=upgrade&session_id=cs_9')
    reply(trial())
    post.mockResolvedValue({ success: true, data: { paid: false, upgraded: false, status: 'open' } })
    render(<UpgradeFlow />)
    expect(await screen.findByText('Payment was not completed')).toBeInTheDocument()
  })

  it('explains a failed plan load and retries', async () => {
    get.mockResolvedValue({ success: false, error: 'Failed to fetch' })
    render(<UpgradeFlow />)
    expect(await screen.findByText('Plans could not be loaded')).toBeInTheDocument()
    reply(trial())
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Choose your plan')).toBeInTheDocument()
  })

  it('sends staff to their super admin', async () => {
    reply(trial({ expired: true, canUpgrade: false, plans: [], studios: [] }))
    render(<UpgradeFlow />)
    expect(await screen.findByText(/super admin to choose/)).toBeInTheDocument()
  })
})

describe('DemoChat', () => {
  it('sends a message and shows the reply', async () => {
    const onUsage = vi.fn()
    post.mockResolvedValue({ success: true, data: { reply: 'Salsa at 6', usage: { ok: 1 } } })
    render(<DemoChat chat={{ remaining: 5, limit: 50 }} onUsage={onUsage} onReload={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Message Kira'), { target: { value: 'Hello' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
    expect(await screen.findByText('Salsa at 6')).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/api/trial/demo/chat', { message: 'Hello', history: [] })
    expect(onUsage).toHaveBeenCalledWith({ ok: 1 })
  })

  it('gives the message back when Kira fails', async () => {
    const onReload = vi.fn()
    post.mockResolvedValue({ success: false, status: 429, error: 'Out of chats', errorData: { code: 'DEMO_CHAT_LIMIT' } })
    render(<DemoChat chat={{ remaining: 1, limit: 50 }} onUsage={vi.fn()} onReload={onReload} />)
    fireEvent.change(screen.getByLabelText('Message Kira'), { target: { value: 'Hello' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
    expect(await screen.findByText('Out of chats')).toBeInTheDocument()
    expect(screen.getByLabelText('Message Kira')).toHaveValue('Hello')
    expect(onReload).toHaveBeenCalled()
  })
})
