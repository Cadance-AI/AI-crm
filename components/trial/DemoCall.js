'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2, Mic, Phone, PhoneOff, Volume2 } from 'lucide-react'
import { canRecordDemoAudio } from '@/lib/demoAudio'
import { createDemoCallSession } from '@/lib/demoCallSession'
import { cn } from '@/lib/utils'
import { formatDuration } from '@/lib/trial'
import { Button } from '@/components/ui/button'
import DemoTranscript from './DemoTranscript'
import { TrialNotice } from './TrialFeedback'

const MIN_SECONDS = 15
const LABELS = {
  connecting: 'Connecting to Kira…',
  speaking: 'Kira is speaking',
  listening: 'Your turn. Speak now',
  hearing: 'Listening…',
  thinking: 'Kira is thinking…',
  ending: 'Ending call…',
}

// Start and End swap places, so the second click of a double click must not undo the first.
const once = (action) => (event) => { if (event.detail <= 1) action() }

export default function DemoCall({ voice, onUsage, onReload }) {
  const [phase, setPhase] = useState('idle')
  const [messages, setMessages] = useState([])
  const [error, setError] = useState('')
  const [finished, setFinished] = useState(null)
  const [endsAt, setEndsAt] = useState(null)
  const [left, setLeft] = useState(0)
  const [supported, setSupported] = useState(true)
  const sessionRef = useRef(null)
  const callbacks = useRef({ onUsage, onReload })
  callbacks.current = { onUsage, onReload }

  useEffect(() => {
    setSupported(canRecordDemoAudio())
    const hangUp = () => {
      if (!sessionRef.current) return
      sessionRef.current.dispose()
      sessionRef.current = null
      setPhase('idle')
      setEndsAt(null)
    }
    window.addEventListener('pagehide', hangUp)
    return () => {
      window.removeEventListener('pagehide', hangUp)
      sessionRef.current?.dispose()
      sessionRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!endsAt) return
    const tick = () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))
    tick()
    const timer = setInterval(tick, 500)
    return () => clearInterval(timer)
  }, [endsAt])

  const active = phase !== 'idle'
  const out = voice.remainingSeconds < MIN_SECONDS

  function start() {
    if (active || out || sessionRef.current) return
    setError('')
    setFinished(null)
    setMessages([])
    setEndsAt(null)
    const before = voice.remainingSeconds
    let after = before
    const current = () => sessionRef.current === session
    const session = createDemoCallSession({
      onPhase: (value) => { if (current()) setPhase(value) },
      onMessages: (value) => { if (current()) setMessages(value) },
      onError: (value) => { if (current()) setError(value) },
      onUsage: (usage) => {
        after = usage?.voice?.remainingSeconds ?? after
        callbacks.current.onUsage(usage)
      },
      onStarted: (seconds) => setEndsAt(Date.now() + seconds * 1000),
      onEnded: (settled, connected) => {
        if (!current()) return
        sessionRef.current = null
        setEndsAt(null)
        setPhase('idle')
        if (connected && settled) setFinished({ used: Math.max(0, before - after), remaining: after })
        if (!settled) callbacks.current.onReload()
      },
    })
    sessionRef.current = session
    session.start()
  }

  return (
    <section aria-label="Call Kira" className="flex h-[560px] max-h-[75vh] min-h-[420px] flex-col rounded-2xl border border-border bg-card">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Voice call</h2>
          <p className="text-xs text-muted-foreground">Talk to Kira from your browser. Up to {Math.round(voice.callMaxSeconds / 60)} minutes per call.</p>
        </div>
        {endsAt ? (
          <span className={cn('rounded-full px-2 py-0.5 text-sm font-medium tabular-nums', left <= 15 ? 'bg-destructive/10 text-destructive' : 'bg-muted text-foreground')} aria-label={`Time left in this call ${formatDuration(left)}`}>
            {formatDuration(left)}
          </span>
        ) : null}
      </header>
      <DemoTranscript
        messages={messages}
        pending={phase === 'thinking' ? 'Kira is thinking…' : null}
        empty={(
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            {phase === 'connecting' ? <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden /> : <Phone className="h-8 w-8 text-primary" aria-hidden />}
            <p className="max-w-xs text-sm text-muted-foreground">
              {phase === 'connecting' ? 'Getting Kira ready. Allow microphone access if your browser asks.' : 'Start a call and wait for Kira to greet you, then speak. Kira answers when you pause.'}
            </p>
          </div>
        )}
      />
      {error ? <TrialNotice tone="error" className="mx-3 mb-3" onDismiss={() => setError('')}>{error}</TrialNotice> : null}
      <div className="flex flex-col items-center gap-3 border-t border-border p-4 text-center">
        {active ? (
          <>
            <p role="status" className="flex items-center gap-2 text-sm font-medium text-foreground">
              {phase === 'speaking' ? <Volume2 className="h-4 w-4 text-primary" aria-hidden />
                : phase === 'listening' || phase === 'hearing' ? <Mic className={cn('h-4 w-4 text-primary', phase === 'hearing' && 'animate-pulse')} aria-hidden />
                  : <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />}
              {LABELS[phase]}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {phase === 'listening' || phase === 'hearing' ? <Button variant="outline" onClick={() => sessionRef.current?.finishSpeaking()}>I&apos;m done</Button> : null}
              {phase === 'speaking' ? <Button variant="outline" onClick={() => sessionRef.current?.skipReply()}>Skip</Button> : null}
              <Button variant="destructive" disabled={phase === 'ending'} onClick={once(() => sessionRef.current?.end())}>
                <PhoneOff className="h-4 w-4" aria-hidden />
                {phase === 'connecting' ? 'Cancel' : 'End call'}
              </Button>
            </div>
          </>
        ) : (
          <>
            {finished && !error ? (
              <p role="status" className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                Call ended. {formatDuration(finished.used)} used, {formatDuration(finished.remaining)} left.
              </p>
            ) : null}
            <Button onClick={once(start)} disabled={out || !supported}>
              <Phone className="h-4 w-4" aria-hidden />
              {messages.length ? 'Call again' : 'Start demo call'}
            </Button>
            {!supported ? <p className="text-xs text-muted-foreground">This browser cannot record audio. Try an up-to-date Chrome, Edge, Firefox or Safari.</p> : null}
            {supported && out ? <p className="text-xs text-muted-foreground">You have used your demo voice minutes. Choose Core + Kira to keep going.</p> : null}
          </>
        )}
      </div>
    </section>
  )
}
