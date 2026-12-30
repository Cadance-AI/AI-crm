import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const nav = vi.hoisted(() => ({ pathname: '/calendar' }))
const access = vi.hoisted(() => ({ allowed: true }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))
vi.mock('@/lib/api', () => ({ default: { post: vi.fn() } }))
vi.mock('@/lib/permissions', () => ({ canAccessRoute: () => access.allowed }))

import api from '@/lib/api'
import { clearPersistedListState } from '@/lib/auth'
import HelpChat from './HelpChat'

const signIn = (id = 'u1') => localStorage.setItem('crm_user_session', JSON.stringify({ token: 't', user: { _id: id, role: 'superadmin' } }))
const answer = (data) => ({ success: true, data: { id: 'a1', outcome: 'answered', page: '/calendar', answer: 'Click **Save**.', ...data } })
const open = async () => userEvent.click(await screen.findByLabelText('Open help'))
const ask = async (text) => userEvent.type(screen.getByLabelText('Your question'), `${text}{Enter}`)

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  api.post.mockReset()
  nav.pathname = '/calendar'
  access.allowed = true
  signIn()
})
afterEach(cleanup)

describe('HelpChat', () => {
  it('stays off customer-facing pages and hidden when signed out', () => {
    for (const path of ['/pay/abc', '/sign-contract/abc', '/unsubscribe', '/auth/login', '/booking-test', '/payment-complete']) {
      nav.pathname = path
      const { container, unmount } = render(<HelpChat />)
      expect(container).toBeEmptyDOMElement()
      unmount()
    }
    nav.pathname = '/calendar'
    localStorage.clear()
    expect(render(<HelpChat />).container).toBeEmptyDOMElement()
  })

  it('answers, formats the reply, links to the page and sends page plus history', async () => {
    api.post.mockResolvedValueOnce(answer()).mockResolvedValueOnce(answer({ id: 'a2', answer: 'Second.' }))
    render(<HelpChat />)
    await open()
    await ask('How do I book?')
    expect((await screen.findByText('Save')).tagName).toBe('STRONG')
    expect(screen.getByText(/Open Calendar/).closest('a')).toHaveAttribute('href', '/calendar')
    await ask('And then?')
    await screen.findByText('Second.')
    expect(api.post).toHaveBeenLastCalledWith('/api/help-chat', {
      question: 'And then?',
      page: '/calendar',
      history: [
        { role: 'user', content: 'How do I book?' },
        { role: 'assistant', content: 'Click **Save**.' },
      ],
    }, { signal: expect.any(AbortSignal) })
  })

  it('does not link to a page the person cannot open', async () => {
    access.allowed = false
    api.post.mockResolvedValue(answer())
    render(<HelpChat />)
    await open()
    await ask('How?')
    await screen.findByText('Save')
    expect(screen.queryByText(/Open Calendar/)).toBeNull()
  })

  it('never renders links, images or HTML from an answer', async () => {
    api.post.mockResolvedValue(answer({ answer: 'See [this](https://evil.example) ![x](https://evil.example/p.png) <img src=x onerror=alert(1)>' }))
    const { container } = render(<HelpChat />)
    await open()
    await ask('How?')
    await screen.findByText(/See this/)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a[href*="evil"]')).toBeNull()
  })

  it('shows an error, retries the same question and does not duplicate it', async () => {
    api.post.mockResolvedValueOnce({ success: false, status: 503, error: 'Not available right now.' }).mockResolvedValueOnce(answer())
    render(<HelpChat />)
    await open()
    await ask('How do I book?')
    await screen.findByText('Not available right now.')
    await userEvent.click(screen.getByText('Try again'))
    await screen.findByText('Save')
    expect(screen.getAllByText('How do I book?')).toHaveLength(1)
    expect(api.post.mock.calls[1][1]).toEqual({ question: 'How do I book?', page: '/calendar', history: [] })
  })

  it('ignores a reply that arrives after starting over', async () => {
    let resolve
    api.post.mockReturnValue(new Promise((r) => { resolve = r }))
    render(<HelpChat />)
    await open()
    await ask('Old question')
    await userEvent.click(screen.getByLabelText('Start a new chat'))
    resolve(answer({ answer: 'Late reply' }))
    await waitFor(() => expect(screen.queryByText('Old question')).toBeNull())
    expect(screen.queryByText('Late reply')).toBeNull()
  })

  it('does not send blank text, a new line, or a word being composed', async () => {
    render(<HelpChat />)
    await open()
    const input = screen.getByLabelText('Your question')
    await userEvent.type(input, '   {Enter}')
    await userEvent.type(input, 'a{Shift>}{Enter}{/Shift}b')
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(api.post).not.toHaveBeenCalled()
    expect(input.value).toContain('a\nb')
  })

  it('keeps the chat through a reload, apart from other users, and wipes it on sign-out', async () => {
    api.post.mockResolvedValue(answer())
    const first = render(<HelpChat />)
    await open()
    await ask('How do I book?')
    await screen.findByText('Save')
    first.unmount()

    const second = render(<HelpChat />)
    expect(await screen.findByText('How do I book?')).toBeInTheDocument()
    second.unmount()

    signIn('u2')
    const other = render(<HelpChat />)
    await screen.findByLabelText('Open help')
    expect(screen.queryByText('How do I book?')).toBeNull()
    other.unmount()

    clearPersistedListState()
    signIn('u1')
    render(<HelpChat />)
    await screen.findByLabelText('Open help')
    expect(screen.queryByText('How do I book?')).toBeNull()
  })

  it('saves feedback and undoes it if saving fails', async () => {
    api.post.mockResolvedValueOnce(answer()).mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false })
    render(<HelpChat />)
    await open()
    await ask('How?')
    await userEvent.click(await screen.findByLabelText('This helped'))
    expect(api.post).toHaveBeenLastCalledWith('/api/help-chat/a1/feedback', { helpful: true })
    expect(screen.getByLabelText('This helped')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByLabelText("This didn't help"))
    await waitFor(() => expect(screen.getByLabelText('This helped')).toHaveAttribute('aria-pressed', 'true'))
  })

  it('closes with Escape and returns focus to the bubble', async () => {
    render(<HelpChat />)
    await open()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByLabelText('Open help')).toHaveFocus()
  })
})
