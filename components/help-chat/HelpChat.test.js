import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const nav = vi.hoisted(() => ({ pathname: '/calendar' }))
const access = vi.hoisted(() => ({ allowed: true }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))
vi.mock('@/lib/api', () => ({ default: { post: vi.fn(), get: vi.fn() } }))
vi.mock('@/lib/permissions', () => ({ canAccessRoute: () => access.allowed }))

import api from '@/lib/api'
import { clearPersistedListState } from '@/lib/auth'
import HelpChat from './HelpChat'

// jsdom has no PointerEvent, so fireEvent would drop the coordinates.
window.PointerEvent ??= class extends MouseEvent {
  constructor(type, init = {}) {
    super(type, init)
    this.pointerId = init.pointerId
  }
}

const signIn = (id = 'u1') => localStorage.setItem('crm_user_session', JSON.stringify({ token: 't', user: { _id: id, role: 'superadmin' } }))
const answer = (data) => ({ success: true, data: { id: 'a1', outcome: 'answered', page: '/calendar', answer: 'Click **Save**.', conversationID: 'c1', followUps: [], ...data } })
const open = async () => userEvent.click(await screen.findByLabelText('Open help'))
const ask = async (text) => userEvent.type(screen.getByLabelText('Your question'), `${text}{Enter}`)

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  api.post.mockReset()
  api.get.mockReset()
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
      conversationID: 'c1',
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
    expect(api.post.mock.calls[1][1]).toEqual({ question: 'How do I book?', page: '/calendar', conversationID: null, history: [] })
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

  it('offers follow-up questions under the latest answer only', async () => {
    api.post.mockResolvedValueOnce(answer({ followUps: ['How do I undo it?'] })).mockResolvedValueOnce(answer({ id: 'a2', answer: 'Second.' }))
    render(<HelpChat />)
    await open()
    await ask('How?')
    await userEvent.click(await screen.findByRole('button', { name: 'How do I undo it?' }))
    await screen.findByText('Second.')
    expect(api.post.mock.calls[1][1].question).toBe('How do I undo it?')
    expect(screen.queryByRole('button', { name: 'How do I undo it?' })).toBeNull()
  })

  it('lists past chats, opens one and carries it on', async () => {
    api.get.mockResolvedValueOnce({ success: true, data: [{ id: 'old', title: 'Refund a card', preview: 'Click **Refund**.', updatedAt: new Date().toISOString() }] })
    api.get.mockResolvedValueOnce({
      success: true,
      data: [{ id: 'x1', question: 'Refund a card', answer: 'Old answer.', outcome: 'answered', page: null, helpful: true, createdAt: new Date().toISOString() }],
    })
    api.post.mockResolvedValue(answer({ conversationID: 'old' }))
    render(<HelpChat />)
    await open()
    await userEvent.click(screen.getByLabelText('Past chats'))
    expect(await screen.findByText('Click Refund.')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Refund a card'))
    await screen.findByText('Old answer.')
    expect(screen.getByLabelText('This helped')).toHaveAttribute('aria-pressed', 'true')
    await ask('More?')
    await screen.findByText('Save')
    expect(api.post.mock.calls[0][1]).toMatchObject({ conversationID: 'old', history: [{ role: 'user', content: 'Refund a card' }, { role: 'assistant', content: 'Old answer.' }] })
  })

  it('says so when past chats cannot load, and a new chat still works', async () => {
    api.get.mockResolvedValue({ success: false, status: 500 })
    render(<HelpChat />)
    await open()
    await userEvent.click(screen.getByLabelText('Past chats'))
    await screen.findByText('Could not load your past chats.')
    await userEvent.click(screen.getByRole('button', { name: 'New chat' }))
    expect(screen.getByLabelText('Your question')).toBeInTheDocument()
  })

  it('marks the bubble when an answer arrives while closed', async () => {
    let resolve
    api.post.mockReturnValue(new Promise((r) => { resolve = r }))
    render(<HelpChat />)
    await open()
    await ask('How?')
    await userEvent.keyboard('{Escape}')
    resolve(answer())
    await userEvent.click(await screen.findByLabelText('Open help, new answer'))
    expect(screen.getByText('Save')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByLabelText('Open help')).toBeInTheDocument()
  })

  it('drags the bubble without opening it, snaps to a side and remembers the place', async () => {
    const drag = (el, from, to) => {
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: from[0], clientY: from[1] })
      fireEvent.pointerMove(window, { pointerId: 1, clientX: to[0], clientY: to[1] })
      fireEvent.pointerUp(window, { pointerId: 1, clientX: to[0], clientY: to[1] })
      fireEvent.click(el)
    }
    const first = render(<HelpChat />)
    const bubble = await screen.findByLabelText('Open help')
    expect(bubble.style.left).toBe(`${window.innerWidth - 56 - 20}px`)
    drag(bubble, [980, 720], [60, 300])
    expect(screen.queryByRole('dialog')).toBeNull()
    // Beside the 136px sidebar.
    expect(bubble.style.left).toBe('156px')
    const top = bubble.style.top
    first.unmount()
    render(<HelpChat />)
    const again = await screen.findByLabelText('Open help')
    expect([again.style.left, again.style.top]).toEqual(['156px', top])
    await userEvent.click(again)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('moves the window by its header, and back to the corner', async () => {
    render(<HelpChat />)
    await open()
    const dialog = screen.getByRole('dialog')
    const home = dialog.style.left
    const header = dialog.querySelector('header')
    fireEvent.pointerDown(header, { button: 0, pointerId: 1, clientX: 700, clientY: 100 })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 400, clientY: 110 })
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 400, clientY: 110 })
    expect(parseFloat(dialog.style.left)).toBe(parseFloat(home) - 300)
    await userEvent.click(screen.getByLabelText('Move back to the corner'))
    expect(dialog.style.left).toBe(home)
  })

  it('disappears instead of taking the page down when it breaks, and works again after a reload', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    // A saved chat that cannot be drawn.
    sessionStorage.setItem('list-state:u1:help-chat', JSON.stringify({ open: true, messages: [null] }))
    const page = render(<><p>CRM page</p><HelpChat /></>)
    expect(screen.getByText('CRM page')).toBeInTheDocument()
    expect(screen.queryByLabelText('Open help')).toBeNull()
    page.unmount()
    render(<><p>CRM page</p><HelpChat /></>)
    expect(await screen.findByLabelText('Open help')).toBeInTheDocument()
    quiet.mockRestore()
  })
})
