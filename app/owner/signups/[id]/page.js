'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { TrialErrorState, TrialNotice } from '@/components/trial/TrialFeedback'
import { PageHeading } from '../../components/InfoTip'
import { ownerCardClass } from '../../components/Skeletons'
import { SignupDetails, SignupDetailsSkeleton, StagePill, signupTitle, useSignup } from '../../components/SignupDetails'

export default function OwnerSignupPage() {
  const { id } = useParams()
  const { loading, signup, error, retry, setSignup } = useSignup(id)

  return (
    <div className="space-y-6">
      <Link href="/owner/signups" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All signups
      </Link>
      {loading ? <div className="max-w-3xl"><SignupDetailsSkeleton /></div> : null}
      {error ? <TrialErrorState title="This signup could not be loaded" message={error} onRetry={retry} /> : null}
      {!loading && !error && !signup ? <TrialNotice title="No signup details">Nothing was recorded for this organisation. Only signups from the current trial flow appear here.</TrialNotice> : null}
      {signup ? (
        <>
          <PageHeading eyebrow="Signup" title={signupTitle(signup)} />
          <div className="flex flex-wrap items-center gap-3">
            <StagePill stage={signup.stage} />
            <Link href={`/owner/studios/${signup.organisationID}`} className="text-sm font-medium text-[var(--studio-primary)] hover:underline">
              Open organisation and plan controls
            </Link>
          </div>
          <section className={`max-w-3xl ${ownerCardClass}`}>
            <SignupDetails key={signup.organisationID} signup={signup} onSaved={setSignup} />
          </section>
        </>
      ) : null}
    </div>
  )
}
