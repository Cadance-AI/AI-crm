import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUpRight, Check, ChevronRight, Copy, MessageCircle, RefreshCw, SquarePen, ThumbsDown, ThumbsUp } from 'lucide-react'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { canAccessRoute } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { helpPageLabel } from './helpChatConfig'

export function AssistantAvatar({ size = 28, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn('grid shrink-0 place-items-center rounded-full', className)}
      style={{ width: size, height: size, background: 'var(--brand-mark-gradient-css)' }}
    >
      <BrandLogo size={Math.round(size * 0.55)} />
    </span>
  )
}

// The app has no typography plugin, so answers need their own list and spacing styles.
// Only these elements render: an answer can't put a link or an image in front of staff.
const MARKDOWN = {
  allowedElements: ['p', 'strong', 'em', 'ol', 'ul', 'li', 'code', 'br'],
  components: {
    p: ({ node, ...props }) => <p className="my-2.5 first:mt-0 last:mb-0" {...props} />,
    strong: ({ node, ...props }) => <strong className="font-semibold text-foreground" {...props} />,
    ol: ({ node, ...props }) => <ol className="my-2.5 list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary" {...props} />,
    ul: ({ node, ...props }) => <ul className="my-2 list-disc space-y-1.5 pl-5 marker:text-muted-foreground" {...props} />,
    code: ({ node, ...props }) => <code className="break-words rounded bg-muted px-1 py-0.5 text-[12px]" {...props} />,
  },
}

export const formatTime = (at) => (at ? new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '')

export function formatWhen(value, now = new Date()) {
  const date = new Date(value)
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((day(now) - day(date)) / 86_400_000)
  if (days <= 0) return formatTime(date)
  if (days === 1) return 'Yesterday'
  if (days < 7) return date.toLocaleDateString([], { weekday: 'short' })
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

/** What a pasted answer should look like in an email or a text: no Markdown marks. */
export const plainText = (markdown) => markdown.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1')

const ACTION = 'grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plainText(text))
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {}
  }
  const label = copied ? 'Copied' : 'Copy answer'
  return (
    <button type="button" onClick={copy} title={label} aria-label={label} className={ACTION}>
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

export function Question({ message }) {
  return (
    <div data-question className="flex flex-col items-end motion-safe:animate-fade-in">
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[13.5px] leading-relaxed text-primary-foreground">
        {message.content}
      </p>
      {message.at && <span className="mt-1 pr-1 text-[11px] text-muted-foreground">{formatTime(message.at)}</span>}
    </div>
  )
}

export function Answer({ message, onRate, onNavigate }) {
  const label = message.page && canAccessRoute(message.page) ? helpPageLabel(message.page) : null
  return (
    <div className="flex items-start gap-2 motion-safe:animate-fade-in">
      <AssistantAvatar className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="w-fit max-w-full break-words rounded-2xl rounded-tl-md border border-border bg-card px-3.5 py-3 text-[13.5px] leading-relaxed text-foreground shadow-sm">
          <ReactMarkdown remarkPlugins={[remarkGfm]} unwrapDisallowed {...MARKDOWN}>
            {message.content}
          </ReactMarkdown>
          {label && (
            <Link
              href={message.page}
              onClick={onNavigate}
              className="mt-3 flex w-fit items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-[12.5px] font-semibold text-primary transition-colors hover:bg-primary/15"
            >
              Open {label} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-0.5">
          <CopyButton text={message.content} />
          {message.id &&
            message.rateable &&
            [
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
                className={cn(ACTION, message.helpful === value && 'bg-primary/10 text-primary hover:text-primary')}
              >
                <Icon className={cn('h-3.5 w-3.5', message.helpful === value && 'fill-current')} />
              </button>
            ))}
          {message.helpful != null && (
            <span className="ml-1 text-[11px] text-muted-foreground">
              {message.helpful ? 'Thanks for the feedback' : 'Thanks. Try asking in other words.'}
            </span>
          )}
          {message.helpful == null && message.at && <span className="ml-1 text-[11px] text-muted-foreground">{formatTime(message.at)}</span>}
        </div>
      </div>
    </div>
  )
}

export function Typing() {
  return (
    <div className="flex items-start gap-2" role="status" aria-label="Writing an answer">
      <AssistantAvatar className="mt-0.5" />
      <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-border bg-card px-4 py-3.5 shadow-sm">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="h-1.5 w-1.5 rounded-full bg-muted-foreground motion-safe:animate-bounce" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </div>
    </div>
  )
}

export function QuickReplies({ questions, onPick, className }) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {questions.map((question) => (
        <button
          key={question}
          type="button"
          onClick={() => onPick(question)}
          className="rounded-full border border-primary/40 bg-card px-3 py-1.5 text-left text-[12.5px] font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {question}
        </button>
      ))}
    </div>
  )
}

/** Past chats, like the conversation list in other chat apps. */
export function ChatList({ chats, error, onRetry, onOpen, onNew }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {error ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-[13px] text-muted-foreground" role="alert">
            {error}
            <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 font-medium text-foreground hover:bg-muted">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : !chats ? (
          <div role="status" aria-label="Loading your chats" className="space-y-2 p-1">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-muted motion-safe:animate-pulse" />
            ))}
          </div>
        ) : chats.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-muted-foreground">
            <MessageCircle className="h-7 w-7" aria-hidden="true" />
            <p className="text-[13px]">No past chats yet. Your questions will be saved here.</p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {chats.map((chat) => (
              <li key={chat.id}>
                <button
                  type="button"
                  onClick={() => onOpen(chat.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <AssistantAvatar size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-foreground">{chat.title}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{formatWhen(chat.updatedAt)}</span>
                    </span>
                    <span className="block truncate text-[12px] text-muted-foreground">{plainText(chat.preview).replace(/\s+/g, ' ')}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="border-t border-border bg-card p-3">
        <button
          type="button"
          onClick={onNew}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[13.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <SquarePen className="h-4 w-4" aria-hidden="true" /> New chat
        </button>
      </div>
    </div>
  )
}
