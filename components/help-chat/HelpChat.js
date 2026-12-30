'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowRight, HelpCircle, RotateCcw, Send, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import api from '@/lib/api'
import { getCurrentUserId, isAuthenticated, LIST_STATE_PREFIX } from '@/lib/auth'
import { canAccessRoute } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { helpPageLabel, helpSuggestions, isCrmPage } from './helpChatConfig'

const MAX_LENGTH = 1000
const HISTORY_TURNS = 6
const MAX_SAVED = 60
// Longer than the server ever takes, so this only fires when the connection is lost.
const TIMEOUT_MS = 60_000

// Under LIST_STATE_PREFIX so signing out wipes it, and keyed by user so the next person
// on a shared computer never sees it. Survives the reload that switching studio does.
const storageKey = (userId) => `${LIST_STATE_PREFIX}${userId}:help-chat`

function loadChat(userId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey(userId)) || 'null')
    return { open: Boolean(saved?.open), messages: Array.isArray(saved?.messages) ? saved.messages : [] }
  } catch {
    return { open: false, messages: [] }
  }
}

// The app has no typography plugin, so answers need their own list and spacing styles.
// Only these elements render: an answer can't put a link or an image in front of staff.
const MARKDOWN = {
  allowedElements: ['p', 'strong', 'em', 'ol', 'ul', 'li', 'code', 'br'],
  components: {
    p: ({ node, ...props }) => <p className="my-2 first:mt-0 last:mb-0" {...props} />,
    ol: ({ node, ...props }) => <ol className="my-2 list-decimal space-y-1.5 pl-5" {...props} />,
    ul: ({ node, ...props }) => <ul className="my-2 list-disc space-y-1.5 pl-5" {...props} />,
    code: ({ node, ...props }) => <code className="break-words rounded bg-muted px-1 py-0.5 text-[12px]" {...props} />,
  },
}

function Answer({ message, onRate, onNavigate }) {
  const label = message.page && canAccessRoute(message.page) ? helpPageLabel(message.page) : null
  return (
    <div className="max-w-[92%]">
      <div className="break-words rounded-2xl rounded-bl-md border border-border bg-card px-3.5 py-2.5 text-[13px] leading-relaxed text-foreground">
        <ReactMarkdown remarkPlugins={[remarkGfm]} unwrapDisallowed {...MARKDOWN}>
          {message.content}
        </ReactMarkdown>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1 pl-1 text-muted-foreground">
        {label && (
          <Link
            href={message.page}
            onClick={onNavigate}
            className="mr-1 inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[12px] font-medium text-primary hover:bg-muted"
          >
            Open {label} <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        )}
        {message.id && message.rateable && (
          <>
            {[
              [true, ThumbsUp, 'This helped'],
              [false, ThumbsDown, "This didn't help"],
            ].map(([value, Icon, title]) => (
              <button
                key={title}
                type="button"
                title={title}
                aria-label={title}
                aria-pressed={message.helpful === value}
                onClick={() => onRate(message.id, value)}
                className={cn('rounded-md p-1.5 hover:bg-muted hover:text-foreground', message.helpful === value && 'text-primary')}
              >
                <Icon className={cn('h-3.5 w-3.5', message.helpful === value && 'fill-current')} />
              </button>
            ))}
            {message.helpful === false && <span className="text-[11px]">Thanks. Try asking in other words.</span>}
          </>
        )}
      </div>
    </div>
  )
}

function HelpChatWidget({ userId, pathname }) {
  const [{ open, messages }, setChat] = useState(() => loadChat(userId))
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const requestRef = useRef(0)
  const inputRef = useRef(null)
  const bubbleRef = useRef(null)
  const logRef = useRef(null)

  const setOpen = (value) => setChat((chat) => ({ ...chat, open: value }))
  const setMessages = (update) => setChat((chat) => ({ ...chat, messages: update(chat.messages) }))

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(userId), JSON.stringify({ open, messages: messages.slice(-MAX_SAVED) }))
    } catch {}
  }, [userId, open, messages])

  // Drop a reply that lands after the widget is gone.
  useEffect(() => () => { requestRef.current += 1 }, [])

  useEffect(() => {
    // Put the latest question at the top, so a long answer is read from its first step.
    const log = logRef.current
    const question = open && log && [...log.querySelectorAll('[data-question]')].at(-1)
    if (question) log.scrollTop = question.offsetTop - log.offsetTop - 12
  }, [open, messages.length, pending])

  const ask = useCallback(
    async (question, history) => {
      const request = ++requestRef.current
      setPending(true)
      setError(null)
      const res = await api.post('/api/help-chat', {
        question,
        page: pathname,
        history: history.slice(-HISTORY_TURNS).map(({ role, content }) => ({ role, content })),
      }, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (request !== requestRef.current) return
      setPending(false)
      if (!res.success || !res.data?.answer) {
        const offline = !res.status
        setError(offline ? "Couldn't reach Cadance. Check your internet connection and try again." : res.error || 'Something went wrong. Please try again.')
        return
      }
      const { id, answer, outcome, page } = res.data
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: answer, id, page, rateable: outcome !== 'small_talk', helpful: null },
      ])
    },
    [pathname],
  )

  const send = (text) => {
    const question = text.trim()
    if (!question || pending) return
    // A question that failed is replaced by the new one, so history never has two in a row.
    const history = messages.at(-1)?.role === 'user' ? messages.slice(0, -1) : messages
    setMessages(() => [...history, { role: 'user', content: question }])
    setDraft('')
    ask(question, history)
    inputRef.current?.focus()
  }

  const retry = () => ask(messages.at(-1).content, messages.slice(0, -1))

  const startOver = () => {
    requestRef.current += 1
    setPending(false)
    setError(null)
    setMessages(() => [])
    inputRef.current?.focus()
  }

  const close = () => {
    setOpen(false)
    bubbleRef.current?.focus()
  }

  const rate = async (id, helpful) => {
    const apply = (value) => setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, helpful: value } : m)))
    const before = messages.find((m) => m.id === id)?.helpful ?? null
    apply(helpful)
    const res = await api.post(`/api/help-chat/${id}/feedback`, { helpful })
    if (!res.success) apply(before)
  }

  // A reload while waiting leaves a question with no answer: offer to ask it again.
  const unanswered = !pending && messages.at(-1)?.role === 'user'
  // The Inbox has its message box and Send button in this corner.
  const raised = pathname.startsWith('/inbox')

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
          className={cn(
            // Above page toolbars and filter panels, so steps stay readable while following
            // them. Below side sheets (150) and dialogs (200).
            'fixed inset-x-2 top-2 z-[140] flex flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl print:hidden',
            'sm:inset-x-auto sm:right-5 sm:top-auto sm:w-[400px]',
            'sm:h-[min(620px,calc(100dvh-6.5rem))]',
            // Raised, the bubble would sit in the middle of the window, so cover it. The
            // window has its own close button.
            raised ? 'bottom-2 sm:bottom-5' : 'bottom-20',
          )}
        >
          <header className="flex items-center gap-2 bg-primary px-4 py-3 text-primary-foreground">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">Cadance Help</h2>
              <p className="text-[11px] opacity-90">Ask how to do anything in the CRM</p>
            </div>
            {messages.length > 0 && (
              <button type="button" onClick={startOver} title="Start a new chat" aria-label="Start a new chat" className="rounded-md p-1.5 hover:bg-white/15">
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={close} title="Close help" aria-label="Close help" className="rounded-md p-1.5 hover:bg-white/15">
              <X className="h-4 w-4" />
            </button>
          </header>

          <div ref={logRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3" role="log" aria-live="polite">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Ask me how to do something, or what something means. I can&apos;t see or change your studio&apos;s data.
                </p>
                <div className="flex flex-col items-start gap-2">
                  {helpSuggestions(pathname).map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => send(question)}
                      className="rounded-2xl border border-border bg-card px-3 py-2 text-left text-[13px] text-foreground hover:bg-muted"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((message, index) =>
              message.role === 'user' ? (
                <div key={index} data-question className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-[13px] leading-relaxed text-primary-foreground">
                    {message.content}
                  </p>
                </div>
              ) : (
                <Answer
                  key={index}
                  message={message}
                  onRate={rate}
                  // On a phone the panel covers the page it just opened.
                  onNavigate={() => window.innerWidth < 640 && setOpen(false)}
                />
              ),
            )}
            {pending && (
              <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md border border-border bg-card px-4 py-3" role="status" aria-label="Writing an answer">
                {[0, 150, 300].map((delay) => (
                  <span key={delay} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${delay}ms` }} />
                ))}
              </div>
            )}
            {unanswered && (
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-destructive" role="alert">
                <span>{error || 'This question was not answered.'}</span>
                <button type="button" onClick={retry} className="rounded-full border border-border bg-card px-2.5 py-1 font-medium text-foreground hover:bg-muted">
                  Try again
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
            className="border-t border-border bg-card p-2.5"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                autoFocus
                rows={Math.min(4, Math.max(1, Math.ceil(draft.length / 42), draft.split('\n').length))}
                maxLength={MAX_LENGTH}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  // isComposing: Enter is picking a word in a Japanese or Chinese keyboard.
                  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
                  e.preventDefault()
                  send(draft)
                }}
                placeholder="Type your question…"
                aria-label="Your question"
                // 16px on phones: iOS zooms the page into anything smaller.
                className="min-h-[40px] flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:text-[13px]"
              />
              <button
                type="submit"
                disabled={!draft.trim() || pending}
                aria-label="Send question"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
              AI answers can be wrong. Check before refunds or changes you can&apos;t undo.
            </p>
          </form>
        </section>
      )}
      <button
        ref={bubbleRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-label={open ? 'Close help' : 'Open help'}
        title={open ? 'Close help' : 'Need help?'}
        className={cn(
          'fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 print:hidden sm:right-5',
          raised ? 'bottom-44' : 'bottom-4 sm:bottom-5',
        )}
      >
        {open ? <X className="h-5 w-5" /> : <HelpCircle className="h-6 w-6" />}
      </button>
    </>
  )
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
  return <HelpChatWidget key={userId} userId={userId} pathname={pathname} />
}
