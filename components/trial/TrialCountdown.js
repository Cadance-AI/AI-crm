'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Clock, CreditCard, Sparkles } from 'lucide-react'
import { useTrial } from '@/lib/hooks/useTrial'
import { canAccessRoute } from '@/lib/permissions'
import { cn, formatDate } from '@/lib/utils'
import { TRY_KIRA_PATH, UPGRADE_PATH, trialCountdownText, trialDaysLeft } from '@/lib/trial'

export default function TrialCountdown() {
  const { status, now } = useTrial()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !ref.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!status?.trial || status.expired) return null

  const computed = trialDaysLeft(status.trialEndsAt, now || Date.now())
  const days = computed == null ? status.daysRemaining : Math.max(1, computed)
  const label = trialCountdownText(days)

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`Free trial, ${label}`}
        className={cn(
          'flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold sm:text-[13px]',
          days <= 3
            ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'
            : 'border-primary/30 bg-primary/10 text-primary',
        )}
      >
        <Clock className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden sm:inline lg:hidden xl:inline">Trial ·</span>
        {label}
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-popover text-popover-foreground shadow-lg max-sm:fixed max-sm:right-3 max-sm:top-16">
          <div className="p-4">
            <p className="text-sm font-semibold text-foreground">Free trial: {label}</p>
            {status.trialEndsAt ? <p className="mt-1 text-xs text-muted-foreground">Ends {formatDate(status.trialEndsAt)}</p> : null}
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              The full CRM is yours to explore. Real SMS, calls and live AI unlock when you choose a plan.
            </p>
          </div>
          {canAccessRoute(TRY_KIRA_PATH) ? (
            <Link href={TRY_KIRA_PATH} onClick={() => setOpen(false)} className="flex items-center gap-2 border-t border-border px-4 py-3 text-sm hover:bg-muted">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden />
              Try Kira
            </Link>
          ) : null}
          {status.canUpgrade ? (
            <Link href={UPGRADE_PATH} onClick={() => setOpen(false)} className="flex items-center gap-2 border-t border-border px-4 py-3 text-sm font-medium text-primary hover:bg-muted">
              <CreditCard className="h-4 w-4" aria-hidden />
              Choose a plan
            </Link>
          ) : (
            <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Your super admin can choose a plan.</p>
          )}
        </div>
      ) : null}
    </div>
  )
}
