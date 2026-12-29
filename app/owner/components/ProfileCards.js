'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Check, Circle, Eye, EyeOff, History, KeyRound, Loader2, LogOut, Mail, Save } from 'lucide-react'
import { SectionLabel } from '@/components/dashboard/widgets/shared'
import { TrialNotice } from '@/components/trial/TrialFeedback'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ownerApi } from '@/lib/ownerApi'
import { trialErrorMessage } from '@/lib/trial'
import { cn } from '@/lib/utils'
import { detailsIssues, emailIssues, ownerWhen, passwordIssues, passwordRules, SECURITY_EVENTS } from '../lib/ownerProfile'
import InfoTip from './InfoTip'
import { ownerCardClass } from './Skeletons'

const inputClass =
  'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--studio-primary)] focus:ring-2 focus:ring-[var(--studio-primary)]/20 disabled:opacity-60'
const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 hover:brightness-110'
const buttonStyle = { background: 'linear-gradient(135deg, #c42a77 0%, #8a0f4d 100%)' }

export async function ownerCall(method, path, body) {
  try {
    return await ownerApi[method](path, body)
  } catch {
    return { success: false }
  }
}

function Card({ title, info, children }) {
  return (
    <section className={cn(ownerCardClass, 'min-w-0')}>
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>{title}</SectionLabel>
        {info ? <InfoTip text={info} /> : null}
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

function Field({ label, error, hint, optional, password, ...props }) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const note = error || hint
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {optional ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">Optional</span> : null}
      </label>
      <div className="relative">
        <input
          id={id}
          {...props}
          type={password ? (shown ? 'text' : 'password') : props.type || 'text'}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={cn(inputClass, password && 'pr-11', error && 'border-destructive')}
        />
        {password ? (
          <button
            type="button"
            onClick={() => setShown((value) => !value)}
            aria-label={`${shown ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
          >
            {shown ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        ) : null}
      </div>
      {note ? (
        <p id={`${id}-note`} className={cn('mt-1 text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>{note}</p>
      ) : null}
    </div>
  )
}

function Submit({ busy, disabled, icon: Icon, busyLabel, children }) {
  return (
    <button type="submit" disabled={busy || disabled} className={buttonClass} style={buttonStyle}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Icon className="h-4 w-4" aria-hidden />}
      {busy ? busyLabel : children}
    </button>
  )
}

/** Shared submit state: one request at a time, field errors and a result notice. */
function useAction(failure) {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [issues, setIssues] = useState({})
  const [notice, setNotice] = useState(null)

  async function run(request, onDone, onFail) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setNotice(null)
    const res = await request()
    lock.current = false
    setBusy(false)
    const data = res.success ? res.data : null
    if (!data || !(data._id || (data.profile?._id && data.token))) {
      const message = res.status === 502 && res.error ? res.error : trialErrorMessage(res.success ? { status: 500 } : res, failure)
      const field = res.errorData?.field
      setIssues(field ? { [field]: message } : {})
      setNotice({ tone: 'error', title: res.status && res.status < 500 ? 'Nothing was changed' : 'Could not finish this', text: message })
      onFail?.(res)
      return
    }
    setIssues({})
    setNotice({ tone: 'success', ...onDone(data) })
  }

  const clear = (key) => {
    setIssues((prev) => (prev[key] ? { ...prev, [key]: '' } : prev))
    setNotice(null)
  }

  const view = notice ? (
    <TrialNotice tone={notice.tone} title={notice.title} onDismiss={() => setNotice(null)}>{notice.text}</TrialNotice>
  ) : null

  return { busy, issues, setIssues, run, clear, view }
}

function useForm(initial, action) {
  const [form, setForm] = useState(initial)
  const bind = (key) => ({
    value: form[key],
    error: action.issues[key],
    disabled: action.busy,
    onChange: (event) => {
      const { value } = event.target
      setForm((prev) => ({ ...prev, [key]: value }))
      action.clear(key)
    },
  })
  const valid = (issues) => {
    action.setIssues(issues)
    return Object.keys(issues).length === 0
  }
  return { form, setForm, bind, valid }
}

const detailsOf = (owner) => ({ name: owner.name || '', phone: owner.phone || '', jobTitle: owner.jobTitle || '' })

export function DetailsCard({ owner, onSaved }) {
  const action = useAction('We could not save your details. Please try again.')
  const { form, setForm, bind, valid } = useForm(detailsOf(owner), action)
  const saved = detailsOf(owner)
  const dirty = Object.keys(saved).some((key) => form[key].trim() !== saved[key])

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const submit = (event) => {
    event.preventDefault()
    if (!dirty || !valid(detailsIssues(form))) return
    action.run(() => ownerCall('patch', '/api/owner/me', form), (data) => {
      setForm(detailsOf(data))
      onSaved(data)
      return { title: 'Profile saved', text: 'Your details have been updated.' }
    })
  }

  return (
    <Card title="Your details" info="Your name appears in the owner panel and on the changes you make.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Name" autoComplete="name" maxLength={80} {...bind('name')} />
        <Field label="Job title" optional autoComplete="organization-title" maxLength={80} {...bind('jobTitle')} />
        <Field label="Phone" optional type="tel" autoComplete="tel" maxLength={24} placeholder="+1 555 010 0100" {...bind('phone')} />
        {action.view}
        <div className="flex flex-wrap items-center gap-2">
          <Submit busy={action.busy} disabled={!dirty} icon={Save} busyLabel="Saving…">Save changes</Submit>
          {dirty ? (
            <Button type="button" variant="ghost" disabled={action.busy} onClick={() => { setForm(saved); action.setIssues({}); action.clear() }}>
              Discard
            </Button>
          ) : null}
        </div>
      </form>
    </Card>
  )
}

const EMPTY_EMAIL = { email: '', confirm: '', currentPassword: '' }

function useNow(active) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return undefined
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

const secondsUntil = (value, now) => Math.max(0, Math.ceil((new Date(value).getTime() - now) / 1000))

export function EmailCard({ owner, onSaved }) {
  const action = useAction('We could not change your email. Please try again.')
  const { form, setForm, bind, valid } = useForm(EMPTY_EMAIL, action)
  const [code, setCode] = useState('')
  const [confirming, setConfirming] = useState(false)
  const pending = owner.pendingEmailChange
  const now = useNow(Boolean(pending))
  const next = form.email.trim().toLowerCase()
  const expiresIn = pending ? secondsUntil(pending.expiresAt, now) : 0
  const resendIn = pending ? secondsUntil(pending.resendAt, now) : 0

  const lost = (res) => {
    if (res.status === 410 || res.status === 502) {
      setCode('')
      onSaved({ ...owner, pendingEmailChange: null })
    }
  }

  const submit = (event) => {
    event.preventDefault()
    if (!valid(emailIssues(form, owner.email))) return
    action.run(
      () => ownerCall('post', '/api/owner/me/email', { email: next, currentPassword: form.currentPassword }),
      (data) => {
        setForm(EMPTY_EMAIL)
        setCode('')
        onSaved(data)
        return { title: 'Verification code sent', text: `We sent a 6-digit code to ${next}.` }
      },
    )
  }

  const check = (event) => {
    event.preventDefault()
    if (!/^\d{6}$/.test(code)) return action.setIssues({ code: 'Enter the 6-digit code.' })
    action.setIssues({})
    setConfirming(true)
  }

  const change = async () => {
    await action.run(
      () => ownerCall('post', '/api/owner/me/email/verify', { code }),
      (data) => {
        setCode('')
        onSaved(data.profile, data.token)
        return { title: 'Email changed', text: `Sign in with ${data.profile.email} from now on. Other devices were signed out.` }
      },
      lost,
    )
    setConfirming(false)
  }

  const resend = () => action.run(
    () => ownerCall('post', '/api/owner/me/email/resend', {}),
    (data) => {
      setCode('')
      onSaved(data)
      return { title: 'New code sent', text: 'Use the latest code. The earlier one no longer works.' }
    },
    lost,
  )

  const cancel = () => action.run(
    () => ownerCall('post', '/api/owner/me/email/cancel', {}),
    (data) => {
      setCode('')
      onSaved(data)
      return { title: 'Email change cancelled', text: `Your sign-in email is still ${data.email}.` }
    },
  )

  return (
    <Card title="Sign-in email" info="This is the address you use to sign in. Changing it needs your current password and a code sent to the new address.">
      <div className="rounded-xl bg-muted/60 px-3.5 py-2.5">
        <p className="text-xs text-muted-foreground">Current email</p>
        <p className="break-all text-sm font-medium text-foreground">{owner.email}</p>
      </div>
      {pending ? (
        <form onSubmit={check} noValidate className="space-y-4">
          <p className="text-sm text-foreground">
            Enter the code sent to <span className="break-all font-semibold">{pending.email}</span>.
          </p>
          <Field
            label="Verification code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            value={code}
            disabled={action.busy || !expiresIn}
            error={action.issues.code}
            hint={expiresIn ? `Expires in ${Math.floor(expiresIn / 60)}:${String(expiresIn % 60).padStart(2, '0')}` : 'This code has expired. Cancel and start again.'}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
              action.clear('code')
            }}
          />
          {action.view}
          <div className="flex flex-wrap items-center gap-2">
            <Submit busy={action.busy} disabled={!expiresIn} icon={Mail} busyLabel="Working…">Verify and change email</Submit>
            {pending.canResend && expiresIn ? (
              <Button type="button" variant="outline" disabled={action.busy || resendIn > 0} onClick={resend}>
                {resendIn ? `Resend in ${resendIn}s` : 'Resend code'}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" disabled={action.busy} onClick={cancel}>Cancel</Button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="New email" type="email" autoComplete="off" maxLength={254} {...bind('email')} />
          <Field label="Confirm new email" type="email" autoComplete="off" maxLength={254} {...bind('confirm')} />
          <Field label="Current password" password autoComplete="current-password" maxLength={128} {...bind('currentPassword')} />
          {action.view}
          <Submit busy={action.busy} icon={Mail} busyLabel="Sending code…">Send verification code</Submit>
        </form>
      )}
      <ConfirmDialog
        open={confirming}
        title="Change your sign-in email?"
        description={`You will sign in with ${pending?.email || 'the new address'} from now on.`}
        warnings={['The old email will stop working.', 'Your other devices will be signed out.']}
        confirmLabel="Change email"
        busyLabel="Changing…"
        busy={action.busy}
        onConfirm={change}
        onCancel={() => setConfirming(false)}
      />
    </Card>
  )
}

const EMPTY_PASSWORD = { currentPassword: '', newPassword: '', confirm: '' }

export function PasswordCard({ owner, onSaved }) {
  const action = useAction('We could not change your password. Please try again.')
  const { form, setForm, bind, valid } = useForm(EMPTY_PASSWORD, action)
  const [confirming, setConfirming] = useState(false)

  const submit = (event) => {
    event.preventDefault()
    if (valid(passwordIssues(form))) setConfirming(true)
  }

  const change = async () => {
    await action.run(
      () => ownerCall('post', '/api/owner/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword }),
      (data) => {
        setForm(EMPTY_PASSWORD)
        onSaved(data.profile, data.token)
        return { title: 'Password changed', text: 'Use your new password next time you sign in. Other devices were signed out.' }
      },
    )
    setConfirming(false)
  }

  return (
    <Card title="Password" info="You must enter your current password. Attempts are limited to stop guessing.">
      <p className="text-xs text-muted-foreground">Last changed: {ownerWhen(owner.passwordChangedAt)}</p>
      <form onSubmit={submit} noValidate className="space-y-4">
        <input type="email" autoComplete="username" value={owner.email} readOnly hidden />
        <Field label="Current password" password autoComplete="current-password" maxLength={128} {...bind('currentPassword')} />
        <div>
          <Field label="New password" password autoComplete="new-password" maxLength={72} {...bind('newPassword')} />
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {passwordRules(form.newPassword).map((rule) => (
              <li key={rule.label} className={cn('flex items-center gap-1 text-xs', rule.met ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground')}>
                {rule.met ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Circle className="h-3 w-3" aria-hidden />}
                {rule.label}
              </li>
            ))}
          </ul>
        </div>
        <Field label="Confirm new password" password autoComplete="new-password" maxLength={72} {...bind('confirm')} />
        {action.view}
        <Submit busy={action.busy} icon={KeyRound} busyLabel="Updating…">Update password</Submit>
      </form>
      <ConfirmDialog
        open={confirming}
        title="Change your password?"
        description="Your current password will stop working straight away."
        warnings={['Your other devices will be signed out.']}
        confirmLabel="Change password"
        busyLabel="Updating…"
        busy={action.busy}
        onConfirm={change}
        onCancel={() => setConfirming(false)}
      />
    </Card>
  )
}

export function SecurityCard({ owner, onSaved }) {
  const action = useAction('We could not sign out your other devices. Please try again.')
  const [confirming, setConfirming] = useState(false)
  const events = owner.securityEvents || []
  const facts = [
    ['Current sign-in', ownerWhen(owner.lastLoginAt)],
    ['Previous sign-in', ownerWhen(owner.previousLoginAt)],
    ['Password changed', ownerWhen(owner.passwordChangedAt)],
    ['Email changed', ownerWhen(owner.emailChangedAt, 'Never changed')],
  ]

  const signOutOthers = async () => {
    await action.run(() => ownerCall('post', '/api/owner/me/sessions/sign-out-others', {}), (data) => {
      onSaved(data.profile, data.token)
      return { title: 'Other devices signed out', text: 'Only this device is still signed in.' }
    })
    setConfirming(false)
  }

  return (
    <Card title="Security and sessions" info="If you see a sign-in you do not recognise, change your password.">
      <dl className="grid gap-4 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-sm text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-3 border-t border-border pt-4">
        {action.view}
        <Button type="button" variant="outline" disabled={action.busy} onClick={() => setConfirming(true)}>
          <LogOut className="h-4 w-4" aria-hidden />
          Sign out other devices
        </Button>
      </div>
      <div className="border-t border-border pt-4">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <History className="h-4 w-4 text-muted-foreground" aria-hidden /> Recent activity
        </p>
        {events.length ? (
          <ul className="mt-2 max-h-64 divide-y divide-border overflow-y-auto">
            {events.map((item, index) => (
              <li key={`${item.at}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2 text-sm">
                <span className="min-w-0">
                  <span className="text-foreground">{SECURITY_EVENTS[item.action] || 'Account activity'}</span>
                  {item.detail ? <span className="block break-all text-xs text-muted-foreground">{item.detail}</span> : null}
                </span>
                <span className="text-xs text-muted-foreground">{ownerWhen(item.at, '')}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Sign-ins and account changes will appear here.</p>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        title="Sign out other devices?"
        description="Every other browser signed in to this account will need to sign in again. You stay signed in here."
        confirmLabel="Sign out others"
        busyLabel="Signing out…"
        busy={action.busy}
        onConfirm={signOutOthers}
        onCancel={() => setConfirming(false)}
      />
    </Card>
  )
}
