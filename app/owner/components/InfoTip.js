'use client'

import { useState } from 'react'
import { CheckCircle2, Clock, PauseCircle, XCircle } from 'lucide-react'

const TIP_WIDTH = 256

/**
 * The bubble is `position: fixed` and placed from the icon's screen position,
 * so table / card `overflow-hidden` can never clip it and it stays on screen.
 */
export default function InfoTip({ text, side = 'bottom' }) {
  const [pos, setPos] = useState(null)

  const show = (event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const margin = 12
    const left = Math.min(
      Math.max(margin, rect.left + rect.width / 2 - TIP_WIDTH / 2),
      window.innerWidth - TIP_WIDTH - margin,
    )
    const below = side !== 'top' && rect.bottom + 120 < window.innerHeight
    setPos(below ? { left, top: rect.bottom + 8 } : { left, bottom: window.innerHeight - rect.top + 8 })
  }
  const hide = () => setPos(null)

  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={text}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--studio-primary)]/30 bg-[var(--studio-primary-light)] text-[10px] font-semibold leading-none text-[var(--studio-primary)] outline-none hover:bg-[var(--studio-primary)] hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--studio-primary)]"
      >
        i
      </button>
      {pos ? (
        <span
          role="tooltip"
          style={{ position: 'fixed', width: TIP_WIDTH, ...pos }}
          className="pointer-events-none z-[100] rounded-xl bg-[#1c1120] px-3 py-2 text-left text-xs font-normal normal-case leading-5 tracking-normal text-white shadow-lg"
        >
          {text}
        </span>
      ) : null}
    </span>
  )
}

export function PageHeading({ eyebrow, title, hint, info }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--studio-primary)]">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
          {title}
          {info ? <InfoTip text={info} /> : null}
        </h2>
        {hint ? <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  )
}

const STATUS_STYLES = {
  trial: 'bg-sky-100 text-sky-800',
  active: 'bg-emerald-100 text-emerald-800',
  paused: 'bg-amber-100 text-amber-800',
  canceled: 'bg-rose-100 text-rose-800',
}

const STATUS_ICONS = {
  trial: Clock,
  active: CheckCircle2,
  paused: PauseCircle,
  canceled: XCircle,
}

export function StatusPill({ status }) {
  const key = String(status || '').toLowerCase()
  const Icon = STATUS_ICONS[key]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[key] || 'bg-muted text-muted-foreground'}`}
    >
      {Icon ? <Icon className="h-3 w-3" aria-hidden /> : null}
      {status || '—'}
    </span>
  )
}
