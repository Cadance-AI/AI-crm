'use client'

import Link from 'next/link'
import { useBilling } from '@/components/billing/BillingProvider'

export default function TrialBanner() {
  const { entitlements, error } = useBilling()

  if (error) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
        {error.message}
        {error.requestId ? <span className="ml-2 text-xs opacity-80">Request {error.requestId}</span> : null}
      </div>
    )
  }

  if (!entitlements) return null

  if (entitlements.trialActive) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-100">
        AI trial: {entitlements.trialDaysLeft ?? 0} days left. Messaging is on. Phone AI is not included.
        Trial replies used {entitlements.trialRepliesUsed || 0} of {entitlements.trialReplyCap || 300}. When the 14 days end, AI stops. Your setup is saved.
      </div>
    )
  }

  if (entitlements.trialExpired && entitlements.planCode === 'studio') {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-100">
        The messaging AI trial has ended. Your setup is saved.{' '}
        <Link href="/settings/billing" className="font-semibold underline">
          Upgrade to Growth
        </Link>
      </div>
    )
  }

  return null
}
