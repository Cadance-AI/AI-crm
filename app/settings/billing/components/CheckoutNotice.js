'use client'

import { CheckCircle2, CircleAlert, Loader2, X } from 'lucide-react'

const TONES = {
  success: {
    wrap: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    icon: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  pending: {
    wrap: 'border-[#cde7ee] bg-[#f3fafc] text-[#33475b]',
    icon: 'text-[#0091ae]',
    Icon: Loader2,
  },
  warning: {
    wrap: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: 'text-amber-700',
    Icon: CircleAlert,
  },
  error: {
    wrap: 'border-red-200 bg-red-50 text-red-950',
    icon: 'text-red-700',
    Icon: CircleAlert,
  },
}

export default function CheckoutNotice({ notice, onDismiss }) {
  if (!notice) return null
  const tone = TONES[notice.tone] || TONES.pending
  const Icon = tone.Icon

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-4 flex items-start gap-3 rounded-xl border px-4 py-3 shadow-sm ${tone.wrap}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.icon} ${notice.tone === 'pending' ? 'animate-spin' : ''}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{notice.title}</p>
        {notice.detail ? <p className="mt-0.5 text-sm leading-5 opacity-90">{notice.detail}</p> : null}
      </div>
      {onDismiss && notice.tone !== 'pending' ? (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md p-1 opacity-70 hover:opacity-100"
          aria-label="Dismiss payment message"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  )
}
