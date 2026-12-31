'use client'

import Link from 'next/link'
import { Lock } from 'lucide-react'
import { canAccessRoute } from '@/lib/permissions'
import { TRY_KIRA_PATH, UPGRADE_PATH } from '@/lib/trial'

import { useTrial } from '@/lib/hooks/useTrial'

const ROUTES = ['/inbox', '/marketing/campaigns']

/** Shown beside the studio phone field, which cannot connect during a trial. */
export function TrialPhoneHint() {
  const { onTrial } = useTrial()
  if (!onTrial) return null
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
      <Lock className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden />
      Studio phone numbers connect after you choose a plan. Leave this empty during your free trial.
    </p>
  )
}

export default function TrialRestrictionNotice({ pathname, status }) {
  if (!status?.trial || status.expired) return null
  if (!ROUTES.some((route) => pathname === route || pathname?.startsWith(`${route}/`))) return null
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-primary/5 px-4 py-2 text-xs text-foreground sm:text-sm">
      <Lock className="h-3.5 w-3.5 text-primary" aria-hidden />
      <span>Real SMS and calls are locked during your free trial.</span>
      {canAccessRoute(TRY_KIRA_PATH) ? <Link href={TRY_KIRA_PATH} className="font-medium text-primary hover:underline">Try Kira</Link> : null}
      {status.canUpgrade ? <Link href={UPGRADE_PATH} className="font-medium text-primary hover:underline">Choose a plan</Link> : null}
    </div>
  )
}
