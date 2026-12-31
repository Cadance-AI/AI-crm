import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), patch: vi.fn() }, getApiBaseUrl: () => 'https://api.test' }))
// The real toast helper over a fake sonner, so a message in a shape it can't show fails here.
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/auth', () => ({ getEffectiveBranch: vi.fn(() => 'b'), getCurrentUser: () => null }))

const { default: api } = await import('@/lib/api')
const { toast } = await import('sonner')
const { Tabs } = await import('@/components/ui/tabs')
const { default: WebsiteChatTab, initialStudio, studioNotes } = await import('../WebsiteChatTab')
const { buildChatEmbed, buildChatPreviewDoc, buildChatTestUrl, chatWidgetAttrs } = await import('@/lib/chat-embed')

const base = 'https://api.test/public/chat'
const studio = (locationID, extra = {}) => ({ locationID, name: `Studio ${locationID.toUpperCase()}`, enabled: false, agentName: 'Kira', prompt: true, knowledgeBase: true, playbook: true, ...extra })

describe('chat embed code', () => {
  it('stays short when nothing was changed', () => {
    expect(buildChatEmbed({ base, format: 'script', locationId: 'a' })).toBe(
      `<div data-cadance-chat data-location="a"></div>\n<script src="${base}/widget.js" async></script>`,
    )
  })

  it('cannot be broken out of by a title or greeting', () => {
    const code = buildChatEmbed({ base, format: 'script', locationId: 'a', greeting: '"><script>alert(1)</script>' })
    expect(code).not.toContain('<script>alert')
    const doc = new DOMParser().parseFromString(code, 'text/html')
    expect(doc.querySelector('[data-cadance-chat]').getAttribute('data-greeting')).toBe('"><script>alert(1)</script>')
  })

  it('gives a frame and a link for one studio, without a bubble position', () => {
    const link = buildChatEmbed({ base, format: 'link', locationId: 'a', accent: '#112233', position: 'left' })
    expect(link).toBe(`${base}/page/a?accent=%23112233`)
    expect(buildChatEmbed({ base, format: 'iframe', locationId: 'a', accent: '#112233', title: 'Hi & bye' })).toContain('title=Hi+%26+bye&amp;accent=')
  })

  it('previews offline and never leaks that into the copied code', () => {
    const widgetCode = 'var a = "$&";'
    expect(buildChatPreviewDoc({ base, format: 'script', locationId: 'a' })).toBe('')
    expect(buildChatPreviewDoc({ base, format: 'script', locationId: 'a', widgetCode })).toContain(`<script>${widgetCode}</script>`)
    expect(buildChatPreviewDoc({ base, format: 'script', locationId: 'a', studioName: 'A', agentName: 'Kira', widgetCode })).toContain('data-cadance-chat data-preview data-agent="Kira" data-studio="A" data-location="a"')
    expect(buildChatPreviewDoc({ base, format: 'iframe', locationId: 'a', widgetCode })).toContain('data-mode="inline"')
    expect(buildChatEmbed({ base, format: 'script', locationId: 'a' })).not.toContain('preview')
  })

  it('carries settings through the test page link', () => {
    const url = buildChatTestUrl({ locationId: 'a', title: 'T', greeting: 'Hello?', accent: '#112233', bg: '#001133', text: '#ffffff', font: 'Lora', position: 'left' })
    expect(chatWidgetAttrs(url.split('?')[1])).toEqual({
      'data-location': 'a', 'data-title': 'T', 'data-greeting': 'Hello?', 'data-accent': '#112233', 'data-bg': '#001133',
      'data-text': '#ffffff', 'data-font': 'Lora', 'data-theme': 'dark', 'data-position': 'left',
    })
  })
})

describe('which studio starts picked', () => {
  const studios = [studio('a', { enabled: true }), studio('b'), studio('c')]
  it('prefers the page, then the top bar, then the ones that are on', () => {
    expect(initialStudio({ studios, working: ['c'], activeBranch: 'b' })).toBe('c')
    expect(initialStudio({ studios, working: [], activeBranch: 'b' })).toBe('b')
    expect(initialStudio({ studios, working: [], activeBranch: null })).toBe('a')
    expect(initialStudio({ studios: [], working: [], activeBranch: null })).toBeNull()
  })
  it('says what is missing', () => {
    expect(studioNotes(studio('a', { prompt: false }))).toMatch(/No active prompt/)
    expect(studioNotes(studio('a', { playbook: false }))).toMatch(/No active conversation playbook/)
  })
})

describe('WebsiteChatTab', () => {
  const show = () => render(<Tabs value="website-chat" onValueChange={() => {}}><WebsiteChatTab activeView="website-chat" workingLocationID={[]} /></Tabs>)

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => '/* widget */' })))
    api.get.mockResolvedValue({ success: true, data: [studio('a', { prompt: false }), studio('b')] })
  })

  it('writes the code for the active studio and warns that its chat is off', async () => {
    show()
    expect(await screen.findByLabelText('Embed code')).toHaveTextContent('data-location="b"')
    expect(screen.getByText(/The same Kira who answers your texts/)).toBeInTheDocument()
    expect(screen.getByText(/The chat is off for Studio B/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open the test website' })).toBeDisabled()
    expect(screen.getByText(/Switch on the chat for Studio B/)).toBeInTheDocument()
  })

  it('gives each studio its own code and its own greeting', async () => {
    show()
    const code = await screen.findByLabelText('Embed code')
    fireEvent.change(screen.getByLabelText('Greeting'), { target: { value: 'Welcome to Studio B' } })
    expect(code).toHaveTextContent('data-location="b" data-greeting="Welcome to Studio B"')
    fireEvent.click(screen.getByLabelText('Get the code for Studio A'))
    expect(code).toHaveTextContent('data-location="a"')
    expect(code).not.toHaveTextContent('Studio B')
    fireEvent.click(screen.getByLabelText('Get the code for Studio B'))
    expect(code).toHaveTextContent('Welcome to Studio B')
  })

  it('switches a studio on, and cannot switch on one without a prompt', async () => {
    api.patch.mockResolvedValue({ success: true, data: {} })
    show()
    expect(await screen.findByLabelText('Website chat for Studio A')).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Website chat for Studio B'))
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/api/web-chat/settings/b', { enabled: true }))
    await waitFor(() => expect(screen.queryByText(/The chat is off for/)).toBeNull())
    expect(screen.getByRole('link', { name: 'Open the test website' }).getAttribute('href')).toMatch(/^\/chat-test\?location=b/)
    expect(toast.success).toHaveBeenCalledWith('Website chat is on', { description: 'Kira answers website visitors for Studio B.' })
  })

  it('leaves the switch alone when saving fails', async () => {
    api.patch.mockResolvedValue({ success: false, error: 'No permission' })
    show()
    fireEvent.click(await screen.findByLabelText('Website chat for Studio B'))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Not changed', { description: 'No permission' }))
    expect(screen.getByLabelText('Website chat for Studio B')).toHaveAttribute('aria-checked', 'false')
  })
})
