'use client'

import { useState } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'

const MAX = 1000

/** Reply to a visitor in the website chat. Plain text only: the widget shows nothing else. */
export default function WebChatInput({ onSendMessage, sending = false }) {
  const [text, setText] = useState('')

  async function send() {
    const content = text.trim()
    if (!content || sending) return
    const ok = await onSendMessage?.({ content, channel: 'Web' })
    // Keep what was typed if it didn't go, and anything typed since if it did.
    if (ok === true) setText((now) => (now.trim() === content ? '' : now))
  }

  return (
    <div className="border-t border-border bg-card/80 px-3 py-3 sm:px-4">
      <div className="flex items-end gap-2">
        <textarea
          aria-label="Reply in the website chat"
          rows={2}
          maxLength={MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Reply in the website chat"
          className="min-w-0 flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-[color:var(--studio-primary)]"
        />
        <Button type="button" variant="gradient" size="sm" onClick={send} disabled={sending || !text.trim()}>
          <Send className="mr-1.5 h-3.5 w-3.5" />
          {sending ? 'Sending…' : 'Send'}
        </Button>
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        They see this in the chat on your site, which closes a day after its last message. Replying turns the AI off for this contact.
      </p>
    </div>
  )
}
