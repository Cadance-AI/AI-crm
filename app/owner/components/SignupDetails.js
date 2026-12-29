'use client'

import { useCallback, useEffect, useState } from 'react'
import { ownerApi } from '@/lib/ownerApi'
import { cn, formatCurrency } from '@/lib/utils'
import { formatDuration, trialErrorMessage } from '@/lib/trial'
import { TrialNotice } from '@/components/trial/TrialFeedback'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Bone, ownerCardClass } from './Skeletons'

export const FOLLOW_UPS = [
  { id: 'new', label: 'New' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'interested', label: 'Interested' },
  { id: 'not_interested', label: 'Not interested' },
]

const STAGES = {
  trialing: { label: 'On trial', tone: 'bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  expired: { label: 'Trial expired', tone: 'bg-amber-500/10 text-amber-700 dark:text-amber-400' },
  upgraded: { label: 'Upgraded', tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
}
const PLANS = { core: 'Core', core_kira: 'Core + Kira' }

export const followUpLabel = (id) => FOLLOW_UPS.find((item) => item.id === id)?.label || id

export function signupWhen(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function StagePill({ stage }) {
  const item = STAGES[stage] || { label: stage || 'Unknown', tone: 'bg-muted text-muted-foreground' }
  return <span className={cn('inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', !STAGES[stage] && 'capitalize', item.tone)}>{item.label}</span>
}

export function signupTitle(row) {
  const name = row.organisationName || ''
  if (!name) return 'Unnamed organisation'
  return name === name.toLowerCase() ? name.replace(/(^|\s)(\S)/g, (_, gap, letter) => gap + letter.toUpperCase()) : name
}

const titleCase = (value) => (value && value === value.toLowerCase() ? value.replace(/(^|[\s-])(\S)/g, (_, gap, letter) => gap + letter.toUpperCase()) : value)
const region = (value) => (value && value.length <= 3 ? value.toUpperCase() : titleCase(value))

export function signupPlace(row, { withStreet = false } = {}) {
  return [withStreet ? titleCase(row.address) : null, titleCase(row.city), region(row.state), region(row.country)].filter(Boolean).join(', ')
}

function Item({ label, value, href, capitalize = false }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn('mt-0.5 break-words text-sm text-foreground', capitalize && 'capitalize')}>
        {value && href ? <a href={href} className="text-[var(--studio-primary)] hover:underline">{value}</a> : value || '—'}
      </dd>
    </div>
  )
}

const tel = (phone) => (phone ? `tel:${phone}` : undefined)
const mail = (email) => (email ? `mailto:${email}` : undefined)

export function SignupDetails({ signup, onSaved }) {
  const [status, setStatus] = useState(signup.followUp.status)
  const [note, setNote] = useState(signup.followUp.note)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState({ error: '', ok: '' })
  const saved = signup.followUp
  const dirty = status !== signup.followUp.status || note.trim() !== (signup.followUp.note || '')
  const address = signupPlace(signup, { withStreet: true })

  useEffect(() => {
    if (!dirty) return
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function save() {
    if (busy) return
    setBusy(true)
    setMessage({ error: '', ok: '' })
    const res = await ownerApi.patch(`/api/owner/signups/${signup.organisationID}`, { status, note })
      .catch(() => ({ success: false }))
    setBusy(false)
    setConfirming(false)
    if (!res.success || !res.data?.followUp) {
      return setMessage({ error: trialErrorMessage(res.success ? { status: 500 } : res, 'We could not save this follow-up. Your changes are still here. Please try again.'), ok: '' })
    }
    const label = followUpLabel(res.data.followUp.status)
    setNote(res.data.followUp.note)
    setMessage({ error: '', ok: `${signupTitle(signup)} is now marked "${label}".` })
    onSaved(res.data)
  }

  return (
    <div className="space-y-5">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Item label="Contact" value={signup.contactName} />
        <Item label="Contact email" value={signup.contactEmail} href={mail(signup.contactEmail)} />
        <Item label="Contact phone" value={signup.contactPhone} href={tel(signup.contactPhone)} />
        <Item label="Organisation" value={signup.organisationName} capitalize />
        <Item label="Organisation email" value={signup.organisationEmail} href={mail(signup.organisationEmail)} />
        <Item label="Organisation phone" value={signup.organisationPhone} href={tel(signup.organisationPhone)} />
        <div className="sm:col-span-2"><Item label="Address" value={address} /></div>
        <Item label="Signed up" value={signupWhen(signup.signedUpAt)} />
        <Item label="Last sign-in" value={signup.lastSignInAt ? signupWhen(signup.lastSignInAt) : 'Never'} />
        <Item label="Trial ends" value={`${signupWhen(signup.trialEndsAt)}${signup.daysRemaining ? ` (${signup.daysRemaining} ${signup.daysRemaining === 1 ? 'day' : 'days'} left)` : ''}`} />
        <Item label="Studios" value={String(signup.studioCount)} />
        <Item label="Try Kira chats" value={`${signup.demo.chatReplies} of ${signup.demo.chatLimit}`} />
        <Item label="Try Kira voice" value={`${formatDuration(signup.demo.voiceSeconds)} of ${formatDuration(signup.demo.voiceLimitSeconds)}`} />
        <Item label="Last Try Kira use" value={signupWhen(signup.demo.lastUsedAt)} />
        <Item label="Paid to Cadance" value={formatCurrency(signup.paidTotal || 0)} />
        {signup.upgrade ? <Item label="Upgrade" value={`${PLANS[signup.upgrade.plan] || signup.upgrade.plan} · ${signupWhen(signup.upgrade.completedAt)}`} /> : null}
      </dl>

      <form className="space-y-3 border-t border-border pt-4" onSubmit={(event) => { event.preventDefault(); if (dirty) setConfirming(true) }}>
        <label className="block text-sm">
          <span className="font-medium text-foreground">Follow-up status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
            {FOLLOW_UPS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-foreground">Notes</span>
          <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={4}
            placeholder="What was discussed and the next step"
            className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
        </label>
        {signup.followUp.updatedAt ? (
          <p className="text-xs text-muted-foreground">Last updated {signupWhen(signup.followUp.updatedAt)}{signup.followUp.updatedBy ? ` by ${signup.followUp.updatedBy}` : ''}</p>
        ) : null}
        {note.length > 1800 ? <p className="text-right text-xs text-muted-foreground">{note.length}/2000</p> : null}
        {message.error ? <TrialNotice tone="error" title="Follow-up not saved" onDismiss={() => setMessage({ error: '', ok: '' })}>{message.error}</TrialNotice> : null}
        {message.ok && !dirty ? <TrialNotice tone="success" title="Follow-up saved" onDismiss={() => setMessage({ error: '', ok: '' })}>{message.ok}</TrialNotice> : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={!dirty || busy}>Save follow-up</Button>
          {dirty ? <Button type="button" variant="ghost" disabled={busy} onClick={() => { setStatus(saved.status); setNote(saved.note || ''); setMessage({ error: '', ok: '' }) }}>Discard changes</Button> : null}
        </div>
      </form>

      <ConfirmDialog
        open={confirming}
        title="Save this follow-up?"
        description={`${signupTitle(signup)} will be marked "${followUpLabel(status)}". Customers do not see these notes.`}
        confirmLabel="Save"
        busyLabel="Saving…"
        busy={busy}
        onConfirm={save}
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}

export function SignupDetailsSkeleton() {
  return (
    <div role="status" aria-label="Loading signup details" className={ownerCardClass}>
      <Bone className="mb-5 h-5 w-40" />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 10 }, (_, index) => (
          <div key={index} className="space-y-2"><Bone className="h-3 w-20" /><Bone className="h-4 w-44 max-w-full" /></div>
        ))}
      </div>
      <Bone className="mt-6 h-10 w-full" />
      <Bone className="mt-3 h-24 w-full" />
    </div>
  )
}

export function useSignup(organisationID) {
  const [state, setState] = useState({ loading: true, signup: null, error: '' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setState({ loading: true, signup: null, error: '' })
    ownerApi.get(`/api/owner/signups/${encodeURIComponent(organisationID)}`).catch(() => ({ success: false })).then((res) => {
      if (!active) return
      if (res.success) setState({ loading: false, signup: res.data || null, error: '' })
      else setState({ loading: false, signup: null, error: trialErrorMessage(res, 'We could not load these signup details.') })
    })
    return () => { active = false }
  }, [organisationID, attempt])
  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const setSignup = useCallback((signup) => setState({ loading: false, signup, error: '' }), [])
  return { ...state, retry, setSignup }
}

/** Shows nothing for organisations without recorded signup details. */
export function OrganisationSignupCard({ organisationID }) {
  const { loading, signup, error, retry, setSignup } = useSignup(organisationID)
  if (loading) return <SignupDetailsSkeleton />
  if (error) {
    return <TrialNotice tone="error" title="Signup details unavailable" action={<button type="button" className="font-medium text-primary" onClick={retry}>Try again</button>}>{error}</TrialNotice>
  }
  if (!signup) return null
  return (
    <section className={ownerCardClass}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">Signup details</h2>
        <StagePill stage={signup.stage} />
      </div>
      <SignupDetails key={signup.organisationID} signup={signup} onSaved={setSignup} />
    </section>
  )
}
