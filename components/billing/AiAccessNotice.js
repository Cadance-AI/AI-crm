'use client'

import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import api from '@/lib/api'
import { canAccessRoute } from '@/lib/permissions'
import { TRY_KIRA_PATH } from '@/lib/trial'

const TITLES = {
  KIRA_REQUIRED: 'Kira required',
  SUBSCRIPTION_REQUIRED: 'No subscription',
  SUBSCRIPTION_CANCELED: 'Subscription ended',
  TRIAL_ENDED: 'Trial ended',
  TRIAL_DEMO_ONLY: 'Available after you choose a plan',
}

/** Says when AI texting and calling are not included. Shows nothing if they are, or if the check fails. */
export default function AiAccessNotice() {
  const [access, setAccess] = useState(null)

  useEffect(() => {
    let active = true
    api.get('/api/organisation/ai-access').then((res) => {
      if (active && res.success) setAccess(res.data)
    })
    return () => {
      active = false
    }
  }, [])

  if (!access) return null
  const blockedStudios = access.blockedStudios || []
  if (access.allowed !== false && blockedStudios.length === 0) return null

  const title = access.allowed === false ? TITLES[access.code] || 'AI unavailable' : 'AI is off for some studios'
  const message =
    access.allowed === false
      ? access.message
      : `AI texting and AI calling are not included for ${blockedStudios.join(', ')}.`

  return (
    <div role="status" className="mb-4 flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0 text-sm">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 text-muted-foreground">{message} AI email replies and follow-ups are off too.</p>
        {access.code === 'TRIAL_DEMO_ONLY' && canAccessRoute(TRY_KIRA_PATH) ? (
          <Link href={TRY_KIRA_PATH} className="mt-1.5 inline-block font-medium text-primary hover:underline">Try Kira</Link>
        ) : null}
      </div>
    </div>
  )
}
