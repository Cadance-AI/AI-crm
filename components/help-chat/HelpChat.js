'use client'

import { Component, useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ArrowDown, ChevronDown, ChevronLeft, Maximize2, MessageCircleQuestion, Minimize2, PictureInPicture2, SendHorizontal, SquarePen, X } from 'lucide-react'
import api from '@/lib/api'
import { getCurrentUser, getCurrentUserId, isAuthenticated, LIST_STATE_PREFIX } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { Answer, AssistantAvatar, ChatList, Question, QuickReplies, Typing } from './HelpChatParts'
import { BUBBLE, bubbleRect, clampBubble, isPhone, snapBubble, windowRect } from './helpChatLayout'
import { helpSuggestions, isCrmPage } from './helpChatConfig'
import { useDraggable } from './useDraggable'

const MAX_LENGTH = 1000
const HISTORY_TURNS = 6
const MAX_SAVED = 60
const WELCOME_DELAY_MS = 2500
// Longer than the server ever takes, so this only fires when the connection is lost.
const TIMEOUT_MS = 60_000

// The open chat. Under LIST_STATE_PREFIX so signing out wipes it, and keyed by user so the
// next person on a shared computer never sees it. Survives the reload that switching
// studio does. Older chats come from the server.
const chatKey = (userId) => `${LIST_STATE_PREFIX}${userId}:help-chat`
// Kept after signing out: where this person likes the bubble, and that they've met it.
const POSITION_KEY = 'help-chat:position'
const welcomedKey = (userId) => `help-chat:welcomed:${userId}`

function read(storage, key) {
  try {
    return JSON.parse(storage.getItem(key) || 'null')
  } catch {
    return null
  }
}

function write(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {}
}

function loadChat(userId) {
  const saved = read(sessionStorage, chatKey(userId))
  return {
    open: Boolean(saved?.open),
    expanded: Boolean(saved?.expanded),
    conversationID: saved?.conversationID || null,
    messages: Array.isArray(saved?.messages) ? saved.messages : [],
  }
}

function loadPosition() {
  const saved = read(localStorage, POSITION_KEY)
  const { bubble, window: moved } = saved || {}
  return {
    bubble: ['left', 'right'].includes(bubble?.side) && Number.isFinite(bubble.bottom) ? bubble : null,
    window: Number.isFinite(moved?.left) && Number.isFinite(moved?.top) ? moved : null,
  }
}

function useViewport() {
  const measure = () => ({
    width: window.innerWidth,
    height: window.innerHeight,
    visibleHeight: window.visualViewport?.height ?? window.innerHeight,
    visibleTop: window.visualViewport?.offsetTop ?? 0,
  })
  const [viewport, setViewport] = useState(measure)
  useEffect(() => {
    const update = () => setViewport(measure())
    const visual = window.visualViewport
    window.addEventListener('resize', update)
    visual?.addEventListener('resize', update)
    visual?.addEventListener('scroll', update)
    return () => {
      window.removeEventListener('resize', update)
      visual?.removeEventListener('resize', update)
      visual?.removeEventListener('scroll', update)
    }
  }, [])
  return viewport
}

const HEADER_BUTTON =
  'grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70'

function HelpChatWidget({ userId, pathname }) {
  const [chat, setChat] = useState(() => loadChat(userId))
  const { open, expanded, conversationID, messages } = chat
  const [view, setView] = useState('chat')
  const [chats, setChats] = useState(null)
  const [chatsError, setChatsError] = useState(null)
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const [unread, setUnread] = useState(false)
  const [welcome, setWelcome] = useState(false)
  const [position, setPosition] = useState(loadPosition)
  const [bubbleDrag, setBubbleDrag] = useState(null)
  const [windowDrag, setWindowDrag] = useState(null)
  const [moreBelow, setMoreBelow] = useState(false)
  const requestRef = useRef(0)
  const openRef = useRef(open)
  const focusRef = useRef(false)
  const inputRef = useRef(null)
  const bubbleRef = useRef(null)
  const logRef = useRef(null)
  const viewport = useViewport()
  const phone = isPhone(viewport)

  const patch = useCallback((change) => setChat((prev) => ({ ...prev, ...change })), [])
  const setMessages = useCallback((update) => setChat((prev) => ({ ...prev, messages: update(prev.messages) })), [])

  useEffect(() => {
    write(sessionStorage, chatKey(userId), { open, expanded, conversationID, messages: messages.slice(-MAX_SAVED) })
  }, [userId, open, expanded, conversationID, messages])

  // Drop a reply that lands after the widget is gone.
  useEffect(() => () => { requestRef.current += 1 }, [])

  // ── Position ────────────────────────────────────────────────────────────
  // The Inbox has its message box and Send button in the default corner.
  const resting = bubbleRect(viewport, position.bubble, pathname.startsWith('/inbox'))
  const bubble = bubbleDrag ? clampBubble(viewport, bubbleDrag) : resting
  const frame = windowRect(viewport, { moved: windowDrag || position.window, expanded, bubble: resting })

  const savePosition = (change) => {
    const next = { ...position, ...change }
    setPosition(next)
    write(localStorage, POSITION_KEY, next)
  }
  const bubbleDragging = useDraggable({
    getOrigin: () => resting,
    onMove: setBubbleDrag,
    onEnd: (point) => {
      setBubbleDrag(null)
      savePosition({ bubble: snapBubble(viewport, point) })
    },
  })
  const windowDragging = useDraggable({
    disabled: phone || expanded,
    getOrigin: () => frame,
    onMove: setWindowDrag,
    onEnd: (point) => {
      setWindowDrag(null)
      const { left, top } = windowRect(viewport, { moved: point, expanded: false, bubble: resting })
      savePosition({ window: { left, top } })
    },
  })

  // ── Opening and closing ─────────────────────────────────────────────────
  const dismissWelcome = () => {
    setWelcome(false)
    write(localStorage, welcomedKey(userId), true)
  }
  const show = () => {
    dismissWelcome()
    setUnread(false)
    focusRef.current = true
    patch({ open: true })
  }
  const close = () => {
    patch({ open: false })
    bubbleRef.current?.focus()
  }

  useEffect(() => {
    openRef.current = open
    // Only when they asked for it: not after a reload, and not on a phone, where the
    // keyboard would cover the answer.
    if (open && view === 'chat' && focusRef.current && !phone) inputRef.current?.focus()
    focusRef.current = false
  }, [open, view, conversationID, phone])

  useEffect(() => {
    if (open || read(localStorage, welcomedKey(userId))) return undefined
    const timer = setTimeout(() => setWelcome(true), WELCOME_DELAY_MS)
    return () => clearTimeout(timer)
    // Once per visit, not again each time the window closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  const checkMoreBelow = () => {
    const log = logRef.current
    setMoreBelow(Boolean(log) && log.scrollHeight - log.scrollTop - log.clientHeight > 40)
  }

  useEffect(() => {
    // Put the latest question at the top, so a long answer is read from its first step.
    const log = logRef.current
    const question = open && log && [...log.querySelectorAll('[data-question]')].at(-1)
    if (question) log.scrollTop = question.offsetTop - log.offsetTop - 12
    checkMoreBelow()
  }, [open, view, messages.length, pending, expanded, frame.height])

  // ── Asking ──────────────────────────────────────────────────────────────
  const ask = async (question, history) => {
    const request = ++requestRef.current
    setPending(true)
    setError(null)
    const res = await api.post(
      '/api/help-chat',
      {
        question,
        page: pathname,
        conversationID,
        history: history.slice(-HISTORY_TURNS).map(({ role, content }) => ({ role, content })),
      },
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    )
    if (request !== requestRef.current) return
    setPending(false)
    if (!res.success || !res.data?.answer) {
      const offline = !res.status
      setError(offline ? "Couldn't reach Cadance. Check your internet connection and try again." : res.error || 'Something went wrong. Please try again.')
      return
    }
    const { id, answer, outcome, page, followUps } = res.data
    if (!openRef.current) setUnread(true)
    setChat((prev) => ({
      ...prev,
      conversationID: res.data.conversationID || prev.conversationID,
      messages: [
        ...prev.messages,
        { role: 'assistant', content: answer, id, page, followUps, rateable: outcome !== 'small_talk', helpful: null, at: Date.now() },
      ],
    }))
  }

  const send = (text) => {
    const question = text.trim()
    if (!question || pending) return
    // A question that failed is replaced by the new one, so history never has two in a row.
    const history = messages.at(-1)?.role === 'user' ? messages.slice(0, -1) : messages
    setMessages(() => [...history, { role: 'user', content: question, at: Date.now() }])
    setDraft('')
    ask(question, history)
    if (!phone) inputRef.current?.focus()
  }

  const retry = () => ask(messages.at(-1).content, messages.slice(0, -1))

  const rate = async (id, helpful) => {
    const apply = (value) => setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, helpful: value } : m)))
    const before = messages.find((m) => m.id === id)?.helpful ?? null
    apply(helpful)
    const res = await api.post(`/api/help-chat/${id}/feedback`, { helpful })
    if (!res.success) apply(before)
  }

  // ── Chats ───────────────────────────────────────────────────────────────
  const leaveChat = () => {
    requestRef.current += 1
    setPending(false)
    setError(null)
  }

  const newChat = () => {
    leaveChat()
    focusRef.current = true
    patch({ conversationID: null, messages: [] })
    setView('chat')
    if (!phone) inputRef.current?.focus()
  }

  const showChats = async () => {
    setView('chats')
    setChatsError(null)
    const res = await api.get('/api/help-chat/conversations')
    if (res.success && Array.isArray(res.data)) setChats(res.data)
    else setChatsError('Could not load your past chats.')
  }

  const openChat = async (id) => {
    if (id === conversationID) {
      setView('chat')
      return
    }
    leaveChat()
    const request = requestRef.current
    const res = await api.get(`/api/help-chat/conversations/${id}`)
    if (request !== requestRef.current) return
    if (!res.success || !Array.isArray(res.data)) {
      setChatsError('Could not open that chat.')
      return
    }
    focusRef.current = true
    patch({
      conversationID: id,
      messages: res.data.flatMap((turn) => {
        const at = new Date(turn.createdAt).getTime()
        return [
          { role: 'user', content: turn.question, at },
          { role: 'assistant', content: turn.answer, id: turn.id, page: turn.page, rateable: turn.outcome !== 'small_talk', helpful: turn.helpful, at },
        ]
      }),
    })
    setView('chat')
  }

  // A reload while waiting leaves a question with no answer: offer to ask it again.
  const unanswered = !pending && messages.at(-1)?.role === 'user'
  const followUps = !pending && messages.at(-1)?.followUps
  const firstName = String(getCurrentUser()?.name || '').trim().split(/\s+/)[0]
  const canMove = !phone && !expanded

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="Cadance Help"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            e.stopPropagation()
            close()
          }}
          style={frame}
          className={cn(
            // Above page toolbars and filter panels, so steps stay readable while following
            // them. Below side sheets (150) and dialogs (200).
            'fixed z-[140] flex flex-col overflow-hidden bg-background shadow-2xl motion-safe:animate-scale-in print:hidden sm:rounded-2xl sm:border sm:border-border',
            windowDragging.dragging && 'select-none',
          )}
        >
          <header
            {...windowDragging.handlers}
            onDoubleClick={(e) => canMove && !e.target.closest('button') && savePosition({ window: null })}
            title={canMove ? 'Drag to move' : undefined}
            className={cn(
              'flex shrink-0 select-none items-center gap-1 px-2.5 py-3 text-white',
              canMove && 'touch-none',
              canMove && (windowDragging.dragging ? 'cursor-grabbing' : 'cursor-grab'),
            )}
            style={{ background: 'var(--studio-gradient-css)' }}
          >
            {view === 'chat' ? (
              <button type="button" onClick={showChats} title="Past chats" aria-label="Past chats" className={HEADER_BUTTON}>
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : (
              <span className="w-1.5" />
            )}
            {view === 'chat' && <AssistantAvatar size={34} className="mr-1.5 ring-2 ring-white/30" />}
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[14.5px] font-semibold leading-tight">{view === 'chat' ? 'Cadance Assistant' : 'Your chats'}</h2>
              <p className="truncate text-[11.5px] text-white/85">{view === 'chat' ? 'Ask me how anything works' : 'Saved for 180 days'}</p>
            </div>
            {view === 'chat' && messages.length > 0 && (
              <button type="button" onClick={newChat} title="Start a new chat" aria-label="Start a new chat" className={HEADER_BUTTON}>
                <SquarePen className="h-4 w-4" />
              </button>
            )}
            {canMove && position.window && (
              <button type="button" onClick={() => savePosition({ window: null })} title="Move back to the corner" aria-label="Move back to the corner" className={HEADER_BUTTON}>
                <PictureInPicture2 className="h-4 w-4" />
              </button>
            )}
            {!phone && (
              <button
                type="button"
                onClick={() => patch({ expanded: !expanded })}
                title={expanded ? 'Make smaller' : 'Make bigger'}
                aria-label={expanded ? 'Make smaller' : 'Make bigger'}
                className={HEADER_BUTTON}
              >
                {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            )}
            <button type="button" onClick={close} title="Close" aria-label="Close help" className={HEADER_BUTTON}>
              <ChevronDown className="h-5 w-5" />
            </button>
          </header>

          {view === 'chats' ? (
            <ChatList chats={chats} error={chatsError} onRetry={showChats} onOpen={openChat} onNew={newChat} />
          ) : (
            <>
              <div ref={logRef} onScroll={checkMoreBelow} className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4" role="log" aria-live="polite">
                <div className={cn('space-y-4', expanded && 'mx-auto max-w-[640px]')}>
                  {messages.length === 0 && (
                    <div className="space-y-4">
                      <div className="flex items-start gap-2">
                        <AssistantAvatar className="mt-0.5" />
                        <div className="rounded-2xl rounded-tl-md border border-border bg-card px-3.5 py-3 text-[13.5px] leading-relaxed text-foreground shadow-sm">
                          <p className="font-semibold">{firstName ? `Hi ${firstName} 👋` : 'Hi 👋'}</p>
                          <p className="mt-1">Ask me how to do something in Cadance, or what something means.</p>
                          <p className="mt-2 text-[12px] text-muted-foreground">I can&apos;t see or change your studio&apos;s data.</p>
                        </div>
                      </div>
                      <QuickReplies questions={helpSuggestions(pathname)} onPick={send} className="pl-9" />
                    </div>
                  )}
                  {messages.map((message, index) =>
                    message.role === 'user' ? (
                      <Question key={index} message={message} />
                    ) : (
                      // On a phone the window covers the page it just opened.
                      <Answer key={index} message={message} onRate={rate} onNavigate={() => (phone || expanded) && patch({ open: false })} />
                    ),
                  )}
                  {followUps?.length > 0 && <QuickReplies questions={followUps} onPick={send} className="pl-9" />}
                  {pending && <Typing />}
                  {unanswered && (
                    <div className="ml-9 flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-[12.5px] text-foreground" role="alert">
                      <span className="min-w-0 flex-1">{error || 'This question was not answered.'}</span>
                      <button type="button" onClick={retry} className="rounded-lg border border-border bg-card px-2.5 py-1 font-semibold hover:bg-muted">
                        Try again
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  send(draft)
                }}
                className="relative shrink-0 border-t border-border bg-card px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-3"
              >
                {moreBelow && (
                  <button
                    type="button"
                    onClick={() => logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' })}
                    aria-label="Scroll to the end"
                    title="Scroll to the end"
                    className="absolute -top-11 left-1/2 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-md hover:bg-muted"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                )}
                <div className="flex items-end gap-1.5 rounded-2xl border border-input bg-background p-1.5 transition-shadow focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/25">
                  <textarea
                    ref={inputRef}
                    rows={Math.min(5, Math.max(1, Math.ceil(draft.length / (expanded ? 80 : 40)), draft.split('\n').length))}
                    maxLength={MAX_LENGTH}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      // isComposing: Enter is picking a word in a Japanese or Chinese keyboard.
                      if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
                      e.preventDefault()
                      send(draft)
                    }}
                    placeholder="Ask a question…"
                    aria-label="Your question"
                    // 16px on phones: iOS zooms the page into anything smaller.
                    className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-[13.5px]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || pending}
                    aria-label="Send question"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted disabled:text-muted-foreground"
                  >
                    <SendHorizontal className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-center text-[11px] text-muted-foreground">
                  AI can make mistakes. Double-check refunds and deletions.
                </p>
              </form>
            </>
          )}
        </section>
      )}

      {welcome && !open && !bubbleDrag && (
        <div
          className="fixed z-40 w-[250px] motion-safe:animate-slide-up print:hidden"
          style={{
            bottom: viewport.height - bubble.top + 12,
            ...(bubble.left < viewport.width / 2 ? { left: bubble.left } : { right: viewport.width - bubble.left - BUBBLE }),
          }}
        >
          <button type="button" onClick={show} className="flex w-full items-start gap-2.5 rounded-2xl border border-border bg-card p-3.5 pr-8 text-left text-[13px] leading-snug text-foreground shadow-xl hover:bg-muted">
            <AssistantAvatar />
            <span>
              <span className="font-semibold">Need a hand?</span>
              <br />
              Ask me how to do anything in Cadance.
            </span>
          </button>
          <button type="button" onClick={dismissWelcome} aria-label="Dismiss message" title="Dismiss" className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <button
        ref={bubbleRef}
        type="button"
        {...bubbleDragging.handlers}
        onClick={() => {
          if (bubbleDragging.wasDragged()) return
          if (open) close()
          else show()
        }}
        aria-expanded={open}
        aria-label={open ? 'Close help' : unread ? 'Open help, new answer' : 'Open help'}
        title={open ? 'Close help' : 'Need help? Drag to move'}
        style={{
          left: bubble.left,
          top: bubble.top,
          width: BUBBLE,
          height: BUBBLE,
          background: 'var(--studio-gradient-css)',
          transition: bubbleDrag ? 'none' : 'left 0.2s ease-out, top 0.2s ease-out, transform 0.15s',
        }}
        className={cn(
          'fixed z-40 grid touch-none select-none place-items-center rounded-full text-white shadow-lg hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 print:hidden',
          bubbleDrag ? 'scale-105 cursor-grabbing' : 'cursor-pointer hover:scale-105',
        )}
      >
        {open ? <ChevronDown className="h-6 w-6" /> : <MessageCircleQuestion className="h-7 w-7" />}
        {unread && !open && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-background bg-destructive" />}
      </button>
    </>
  )
}

/**
 * The chatbot is mounted above every page, so an error while drawing it would blank the
 * whole CRM. Drop the chatbot instead. A saved chat could be the cause, so clear that too.
 */
class HelpChatBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('[HelpChat] hidden after an error:', error)
    try {
      sessionStorage.removeItem(chatKey(this.props.userId))
      localStorage.removeItem(POSITION_KEY)
    } catch {}
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * How-to chatbot, mounted once for the whole app so a chat stays open while staff move
 * between pages. The session is read after mount because the server can't see it, and
 * again on navigation because signing in doesn't reload the app.
 */
export default function HelpChat() {
  const pathname = usePathname()
  const [userId, setUserId] = useState(null)

  useEffect(() => {
    setUserId(isAuthenticated() ? getCurrentUserId() : null)
  }, [pathname])

  if (!userId || !isCrmPage(pathname)) return null
  return (
    <HelpChatBoundary key={userId} userId={userId}>
      <HelpChatWidget userId={userId} pathname={pathname} />
    </HelpChatBoundary>
  )
}
