'use client'

import { useEffect, useState } from 'react'
import { Phone, PhoneIncoming, PhoneOutgoing, Bot, User, Loader2, Info, X } from 'lucide-react'
import { cn, formatDateTime } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Dialog } from '@/components/ui/dialog'
import { getToken, getEffectiveBranch } from '@/lib/auth'
import { getApiBaseUrl } from '@/lib/api'
import AiCallRecordingPlayer from '@/components/ai-calling/AiCallRecordingPlayer'
import SuccessEvaluationDisplay from '@/components/ai-calling/SuccessEvaluationDisplay'
import { formatStudioTime } from '@/lib/studioLocalDate'

function statusTone(status) {
  const s = String(status || '').toLowerCase()
  if (['ended', 'completed', 'answered'].includes(s)) {
    return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
  }
  if (['failed', 'busy', 'no-answer', 'canceled', 'cancelled', 'missed'].includes(s)) {
    return 'bg-destructive/10 text-destructive border-destructive/20'
  }
  if (['initiated', 'queued', 'ringing', 'in-progress', 'voicemail'].includes(s)) {
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'
  }
  return 'bg-muted text-muted-foreground border-border'
}

export function HumanRecordingPlayer({ callRecordId, recordingPath = 'human-call' }) {
  const [audioUrl, setAudioUrl] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [started, setStarted] = useState(false)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!callRecordId || !started) return undefined
    let objectUrl = null
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const token = getToken()
        const branch = getEffectiveBranch()
        const headers = {}
        if (token) headers.Authorization = `Bearer ${token}`
        if (branch) headers['x-location-id'] = branch
        const basePath =
          recordingPath === 'inbound-call' ? 'inbound-call' : 'human-call'
        const res = await fetch(
          `${getApiBaseUrl()}/api/${basePath}/${encodeURIComponent(callRecordId)}/recording`,
          { headers },
        )
        if (!res.ok) {
          const body = await res.json().catch(() => null)
          throw new Error(body?.message || 'Recording not available yet.')
        }
        const blob = await res.blob()
        objectUrl = URL.createObjectURL(blob)
        if (!cancelled) setAudioUrl(objectUrl)
      } catch (err) {
        if (!cancelled) {
          setAudioUrl(null)
          setError(err?.message || 'Could not load recording')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [callRecordId, recordingPath, started, retryKey])

  if (!started) {
    return (
      <button
        type="button"
        onClick={() => setStarted(true)}
        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[color:var(--studio-primary)] hover:underline"
      >
        <Phone className="h-3 w-3" />
        Play recording
      </button>
    )
  }

  if (loading) {
    return (
      <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        Loading recording…
      </p>
    )
  }
  if (error) {
    return (
      <div className="mt-2 space-y-1">
        <p className="text-xs text-muted-foreground">{error}</p>
        <button
          type="button"
          onClick={() => setRetryKey((k) => k + 1)}
          className="text-xs font-medium text-[color:var(--studio-primary)] hover:underline"
        >
          Retry
        </button>
      </div>
    )
  }
  if (!audioUrl) return null

  return <audio controls className="mt-2 w-full max-w-sm" src={audioUrl} preload="none" />
}

function formatAiDuration(startedAt, endedAt) {
  if (!startedAt || !endedAt) return '—'
  const secs = Math.max(0, Math.round((new Date(endedAt) - new Date(startedAt)) / 1000))
  if (Number.isNaN(secs)) return '—'
  const mins = Math.floor(secs / 60)
  const rem = secs % 60
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`
}

function AiCallDetailDialog({ call, contactName, onClose }) {
  if (!call) return null
  const raw = call.rawAiCall || {}
  const summary =
    raw.analysis?.summary || raw.summary || call.content || 'No summary available'
  const evaluation = raw.analysis?.successEvaluation
  const rubric = raw.dbAssistantId?.successEvaluationRubric
  const turnMessages =
    Array.isArray(raw.artifact?.messages) && raw.artifact.messages.length > 0
      ? raw.artifact.messages
      : Array.isArray(raw.messages)
        ? raw.messages
        : []
  const chatMessages = turnMessages.filter((m) => m.role !== 'system')
  const transcriptText = raw.transcript || raw.artifact?.transcript || null
  const hasStoredRecording = Boolean(
    raw.artifact?.recordingUrl ||
      raw.recordingUrl ||
      raw.artifact?.stereoRecordingUrl ||
      raw.stereoRecordingUrl ||
      call.recordingUrl,
  )
  const canStreamRecording = Boolean(
    (raw._id || call.callDetailId) &&
      (hasStoredRecording ||
        raw.endedAt ||
        ['ended', 'completed', 'done'].includes(
          String(raw.status || call.status || '').toLowerCase(),
        )),
  )
  const recordingId = raw._id || call.callDetailId

  return (
    <Dialog open={Boolean(call)} onClose={onClose} maxWidth="5xl">
      <div className="flex h-[min(90vh,860px)] max-h-[90vh] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-foreground truncate">
                {contactName || raw.customer?.number || 'AI Call'}
              </h3>
              <Badge
                variant="outline"
                className={cn('text-[10px] font-medium capitalize', statusTone(raw.status || call.status))}
              >
                {raw.status || call.status || 'unknown'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {call.assistantName || raw.assistantName || 'AI Assistant'}
              {call.phoneNumber ? ` · ${call.phoneNumber}` : ''}
              {raw.startedAt ? ` · ${formatDateTime(raw.startedAt)}` : call.timestamp ? ` · ${formatDateTime(call.timestamp)}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[340px_1fr] lg:overflow-hidden">
          <div className="space-y-4 border-b border-border px-5 py-4 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Duration', value: formatAiDuration(raw.startedAt, raw.endedAt) },
                { label: 'Started', value: raw.startedAt ? formatStudioTime(raw.startedAt) : '—' },
                { label: 'Ended', value: raw.endedAt ? formatStudioTime(raw.endedAt) : '—' },
                { label: 'End reason', value: raw.endedReason || call.endedReason || '—' },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-lg border border-border bg-muted/30 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-foreground" title={String(value)}>
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Summary
              </p>
              <p className="rounded-lg bg-muted/50 p-3 text-sm text-foreground whitespace-pre-wrap">
                {summary}
              </p>
            </div>

            {evaluation && (
              <SuccessEvaluationDisplay
                evaluation={evaluation}
                rubric={rubric}
                variant="full"
              />
            )}

            {canStreamRecording && recordingId && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recording
                </p>
                <div className="flex flex-col gap-2">
                  <AiCallRecordingPlayer
                    key={`${recordingId}-mono`}
                    callDetailId={recordingId}
                    channel="mono"
                    className="w-full"
                  />
                  {(raw.artifact?.stereoRecordingUrl || raw.stereoRecordingUrl) && (
                    <AiCallRecordingPlayer
                      key={`${recordingId}-stereo`}
                      callDetailId={recordingId}
                      channel="stereo"
                      className="w-full"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex min-h-0 flex-col px-5 py-4 lg:overflow-hidden">
            <p className="mb-2 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Transcript
            </p>
            {chatMessages.length > 0 ? (
              <div className="min-h-[320px] flex-1 space-y-2.5 overflow-y-auto rounded-lg border border-dashed border-border bg-muted/30 p-4">
                {chatMessages.map((msg, idx) => {
                  const isUser = msg.role !== 'bot' && msg.role !== 'assistant'
                  return (
                    <div
                      key={idx}
                      className={cn('flex w-full', isUser ? 'justify-end' : 'justify-start')}
                    >
                      <div
                        className={cn(
                          'max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm',
                          isUser
                            ? 'bg-[color:var(--studio-primary)] text-white'
                            : 'bg-card border border-border text-foreground',
                        )}
                      >
                        <p className="mb-0.5 text-[11px] font-semibold opacity-75">
                          {isUser ? contactName || 'Caller' : call.assistantName || 'AI'}
                        </p>
                        <p className="whitespace-pre-wrap break-words">{msg.message || msg.content || ''}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : transcriptText ? (
              <div className="min-h-[320px] flex-1 overflow-y-auto rounded-lg border border-dashed border-border bg-muted/30 p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                {transcriptText}
              </div>
            ) : (
              <p className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                No transcript available for this call.
              </p>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}

export default function CallLogList({ calls = [], contactName = 'Contact' }) {
  const [selectedAiCall, setSelectedAiCall] = useState(null)

  if (!calls.length) {
    return (
      <div className="text-center text-muted-foreground text-sm py-8 px-4">
        No call logs yet. Place a call to see it here.
      </div>
    )
  }

  return (
    <>
      <div className="space-y-3 py-1">
        {calls.map((call) => {
          const isAi = call.callKind === 'ai'
          const isForwarded = call.callKind === 'forwarded'
          const isInbound = call.direction === 'inbound'
          const Icon = isAi ? Bot : isInbound ? PhoneIncoming : PhoneOutgoing
          return (
            <div
              key={`${call.channel || 'Call'}-${call.id}`}
              onClick={isAi ? () => setSelectedAiCall(call) : undefined}
              role={isAi ? 'button' : undefined}
              tabIndex={isAi ? 0 : undefined}
              onKeyDown={
                isAi
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedAiCall(call)
                      }
                    }
                  : undefined
              }
              className={cn(
                'rounded-xl border border-border bg-card px-3.5 py-3 shadow-sm transition-colors',
                isAi && 'cursor-pointer hover:border-[color:var(--studio-primary)]/50 hover:bg-muted/20',
              )}
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    'inline-flex h-9 w-9 items-center justify-center rounded-full shrink-0',
                    isAi
                      ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400'
                      : 'bg-[color:var(--studio-primary-light)] text-[color:var(--studio-primary)]',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {isAi
                        ? 'AI call'
                        : isForwarded
                          ? 'Forwarded call'
                          : isInbound
                            ? 'Inbound call'
                            : 'Outbound call'}
                    </p>
                    <Badge
                      variant="outline"
                      className={cn('text-[10px] font-medium capitalize', statusTone(call.status))}
                    >
                      {call.status || 'unknown'}
                    </Badge>
                    {isAi && (
                      <Badge variant="outline" className="text-[10px]">
                        <Bot className="h-3 w-3 mr-1" />
                        AI
                      </Badge>
                    )}
                    {isForwarded && (
                      <Badge variant="outline" className="text-[10px]">
                        <Phone className="h-3 w-3 mr-1" />
                        Studio phone
                      </Badge>
                    )}
                    {!isAi && !isForwarded && (
                      <Badge variant="outline" className="text-[10px]">
                        <User className="h-3 w-3 mr-1" />
                        Human
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isInbound ? contactName : 'You'}
                    {call.fromNumber ? ` · from ${call.fromNumber}` : ''}
                    {call.phoneNumber ? ` · to ${call.phoneNumber}` : ''}
                    {call.assistantName ? ` · ${call.assistantName}` : ''}
                    {call.duration != null ? ` · ${call.duration}s` : ''}
                  </p>
                  {call.content && (
                    <p className="mt-2 text-sm text-foreground/90 whitespace-pre-wrap break-words line-clamp-3">
                      {call.content}
                    </p>
                  )}
                  {!isAi && call.hasRecording && call.callRecordId ? (
                    <HumanRecordingPlayer
                      callRecordId={call.callRecordId}
                      recordingPath={isForwarded ? 'inbound-call' : 'human-call'}
                    />
                  ) : null}
                  {isAi && call.callDetailId && call.recordingUrl ? (
                    <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                      <AiCallRecordingPlayer callDetailId={call.callDetailId} channel="mono" />
                    </div>
                  ) : null}
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-[11px] text-muted-foreground">
                      {formatDateTime(call.timestamp)}
                    </p>
                    {isAi && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[color:var(--studio-primary)]">
                        <Info className="h-3.5 w-3.5" />
                        View details
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <AiCallDetailDialog
        call={selectedAiCall}
        contactName={contactName}
        onClose={() => setSelectedAiCall(null)}
      />
    </>
  )
}
