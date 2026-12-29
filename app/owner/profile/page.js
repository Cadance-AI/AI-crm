'use client'

import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, UserRound } from 'lucide-react'
import { Bone, TrialErrorState } from '@/components/trial/TrialFeedback'
import { getOwnerToken, setOwnerSession } from '@/lib/ownerAuth'
import { trialErrorMessage } from '@/lib/trial'
import { getInitials } from '@/lib/utils'
import { PageHeading } from '../components/InfoTip'
import { DetailsCard, EmailCard, ownerCall, PasswordCard, SecurityCard } from '../components/ProfileCards'
import { ownerCardClass } from '../components/Skeletons'

function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading profile" className="space-y-[18px]">
      <div className="space-y-2">
        <Bone className="h-7 w-40" />
        <Bone className="h-4 w-full max-w-md" />
      </div>
      <div className={`${ownerCardClass} flex items-center gap-4`}>
        <Bone className="h-16 w-16 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Bone className="h-5 w-48 max-w-full" />
          <Bone className="h-4 w-64 max-w-full" />
          <Bone className="h-5 w-32 rounded-full" />
        </div>
      </div>
      <div className="grid gap-[18px] xl:grid-cols-2">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className={`${ownerCardClass} space-y-4`}>
            <Bone className="h-4 w-32" />
            <Bone className="h-11 w-full rounded-xl" />
            <Bone className="h-11 w-full rounded-xl" />
            <Bone className="h-11 w-full rounded-xl" />
            <Bone className="h-10 w-36 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  )
}

export default function OwnerProfilePage() {
  const [owner, setOwner] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await ownerCall('get', '/api/owner/me')
    if (res.success && res.data?._id) {
      setOwner(res.data)
      setError('')
    } else if (res.status !== 401) {
      setError(trialErrorMessage(res.success ? { status: 500 } : res, 'We could not load your profile. Please try again.'))
    }
    if (res.status !== 401) setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const saved = (next, token) => {
    setOwner(next)
    const { _id, email, name, role } = next
    setOwnerSession({ token: token || getOwnerToken(), owner: { _id, email, name, role } })
    window.dispatchEvent(new Event('cadance-owner-updated'))
  }

  if (error) return <TrialErrorState title="Profile unavailable" message={error} onRetry={load} retrying={loading} />
  if (!owner) return <ProfileSkeleton />

  const since = owner.createdAt
    ? new Date(owner.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : null

  return (
    <div className="space-y-[18px]">
      <PageHeading
        eyebrow="Owner admin"
        title="Profile"
        hint="Manage your details, sign-in email, password and sessions."
        info="This is separate from any studio login. It only controls access to this owner panel."
      />

      <section className={`${ownerCardClass} flex flex-wrap items-center gap-4`}>
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-sidebar-gradient text-xl font-bold text-white shadow-md" aria-hidden>
          {getInitials(owner.name || 'Owner')}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-foreground">{owner.name || 'Owner'}</p>
          <p className="break-words text-sm text-muted-foreground">
            {[owner.jobTitle, owner.email, owner.phone].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--studio-primary)_12%,transparent)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--studio-primary)]">
              <UserRound className="h-3 w-3" aria-hidden /> {owner.role || 'owner'}
            </span>
            {since ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                <ShieldCheck className="h-3 w-3" aria-hidden /> Since {since}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-[18px] xl:grid-cols-2">
        <div className="min-w-0 space-y-[18px]">
          <DetailsCard owner={owner} onSaved={saved} />
          <EmailCard owner={owner} onSaved={saved} />
        </div>
        <div className="min-w-0 space-y-[18px]">
          <PasswordCard owner={owner} onSaved={saved} />
          <SecurityCard owner={owner} onSaved={saved} />
        </div>
      </div>
    </div>
  )
}
