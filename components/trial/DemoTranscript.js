'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

export default function DemoTranscript({ messages, pending = null, empty }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [messages, pending])

  return (
    <div ref={ref} role="log" aria-live="polite" aria-busy={Boolean(pending)} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      {messages.length === 0 ? empty : null}
      {messages.map((message, index) => (
        <div key={index} className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}>
          <p className={cn(
            'max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm',
            message.role === 'user' ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm bg-muted text-foreground',
          )}>
            <span className="sr-only">{message.role === 'user' ? 'You: ' : 'Kira: '}</span>
            {message.text}
          </p>
        </div>
      ))}
      {pending ? (
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-muted px-4 py-3" aria-hidden>
            {[0, 150, 300].map((delay) => <span key={delay} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${delay}ms` }} />)}
          </span>
          <span className="text-xs text-muted-foreground">{pending}</span>
        </div>
      ) : null}
    </div>
  )
}
