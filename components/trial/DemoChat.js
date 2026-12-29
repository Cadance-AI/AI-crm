'use client'

import { useRef, useState } from 'react'
import { Send, RotateCcw } from 'lucide-react'
import api from '@/lib/api'
import { trialErrorCode, trialErrorMessage } from '@/lib/trial'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import DemoTranscript from './DemoTranscript'
import { TrialNotice } from './TrialFeedback'
import { DEMO_MESSAGE_MAX, demoHistory } from './demoHistory'

const STARTERS = ['Hi, what classes do you offer for beginners?', 'How much is an intro lesson?', 'Can I bring a friend?']

export default function DemoChat({ chat, onUsage, onReload }) {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const sending = useRef(false)
  const input = useRef(null)
  const out = chat.remaining <= 0

  async function send(value) {
    const message = value.trim()
    if (!message || sending.current || out) return
    sending.current = true
    const history = demoHistory(messages)
    setMessages((list) => [...list, { role: 'user', text: message }])
    setDraft('')
    setError('')
    setPending(true)
    const res = await api.post('/api/trial/demo/chat', { message, history })
    sending.current = false
    setPending(false)
    if (res.success && res.data?.reply) {
      setMessages((list) => [...list, { role: 'kira', text: res.data.reply }])
      onUsage(res.data.usage)
      input.current?.focus()
      return
    }
    setMessages((list) => list.slice(0, -1))
    setDraft((typed) => typed || message)
    setError(trialErrorMessage(res.success ? { status: 502 } : res, 'Kira could not answer. Your message was not counted. Please try again.'))
    if (trialErrorCode(res) === 'DEMO_CHAT_LIMIT') onReload()
  }

  return (
    <section aria-label="Chat with Kira" className="flex h-[560px] max-h-[75vh] min-h-[420px] flex-col rounded-2xl border border-border bg-card">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Chat</h2>
          <p className="text-xs text-muted-foreground">Text Kira as if you were a new student.</p>
        </div>
        {messages.length ? (
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => { setMessages([]); setError(''); input.current?.focus() }}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            Start over
          </Button>
        ) : null}
      </header>
      <DemoTranscript
        messages={messages}
        pending={pending ? 'Kira is replying…' : null}
        empty={out ? null : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="mb-1 text-sm text-muted-foreground">Start with one of these:</p>
            {STARTERS.map((starter) => (
              <button key={starter} type="button" onClick={() => send(starter)}
                className="rounded-full border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-muted">
                {starter}
              </button>
            ))}
          </div>
        )}
      />
      {out ? (
        <TrialNotice className="m-3" title="Demo chats used up">You have used all {chat.limit} demo chats. Choose Core + Kira to keep going.</TrialNotice>
      ) : (
        <>
          {error ? (
            <TrialNotice tone="error" className="mx-3 mb-3" onDismiss={() => setError('')}
              action={draft.trim() ? <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => send(draft)}>Send again</button> : null}>
              {error}
            </TrialNotice>
          ) : null}
          <form className="border-t border-border p-3" onSubmit={(event) => { event.preventDefault(); send(draft) }}>
            <div className="flex items-end gap-2">
              <Textarea
                ref={input}
                aria-label="Message Kira"
                rows={1}
                value={draft}
                maxLength={DEMO_MESSAGE_MAX}
                placeholder="Type a message and press Enter"
                className="min-h-10 resize-none"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    send(draft)
                  }
                }}
              />
              <Button type="submit" size="icon" className="shrink-0" aria-label="Send message" disabled={pending || !draft.trim()}>
                <Send className="h-4 w-4" aria-hidden />
              </Button>
            </div>
            {draft.length > DEMO_MESSAGE_MAX - 100 ? <p className="mt-1 text-right text-xs text-muted-foreground">{draft.length}/{DEMO_MESSAGE_MAX}</p> : null}
          </form>
        </>
      )}
    </section>
  )
}
