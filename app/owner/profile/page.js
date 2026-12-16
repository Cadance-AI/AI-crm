'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, KeyRound, Loader2, Save, ShieldCheck, TriangleAlert, UserRound } from 'lucide-react'
import { SectionLabel } from '@/components/dashboard/widgets/shared'
import { ownerApi } from '@/lib/ownerApi'
import { getOwnerToken, getOwnerUser, setOwnerSession } from '@/lib/ownerAuth'
import InfoTip, { PageHeading } from '../components/InfoTip'
import { Bone, ownerCardClass } from '../components/Skeletons'

const inputClass =
  'mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--studio-primary)] focus:ring-2 focus:ring-[var(--studio-primary)]/20'
const buttonClass =
  'inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 hover:brightness-110'
const buttonStyle = { background: 'linear-gradient(135deg, #c42a77 0%, #8a0f4d 100%)' }

function Notice({ kind, children }) {
  if (!children) return null
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm ${
        kind === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-emerald-50 text-emerald-800'
      }`}
    >
      {kind === 'error' ? (
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      )}
      <span>{children}</span>
    </p>
  )
}

function passwordIssue(value) {
  if (value.length < 10) return 'Use at least 10 characters.'
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Include at least one letter and one number.'
  return ''
}

function ProfileCard({ owner, onSaved }) {
  const [name, setName] = useState(owner.name || '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState({ kind: '', text: '' })

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setMsg({ kind: '', text: '' })
    const res = await ownerApi.patch('/api/owner/me', { name })
    setSaving(false)
    if (!res.success) return setMsg({ kind: 'error', text: res.error })
    onSaved(res.data)
    setMsg({ kind: 'ok', text: 'Profile saved.' })
  }

  return (
    <section className={ownerCardClass}>
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Your details</SectionLabel>
        <InfoTip text="Your name shows in the sidebar. Email is your sign-in and can’t be changed here." />
      </div>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <label className="block text-sm font-medium">
          Name
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input className={`${inputClass} cursor-not-allowed bg-muted/50 text-muted-foreground`} value={owner.email || ''} disabled readOnly />
        </label>
        <Notice kind={msg.kind}>{msg.text}</Notice>
        <button type="submit" disabled={saving || name.trim() === owner.name} className={buttonClass} style={buttonStyle}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Save className="mr-2 h-4 w-4" aria-hidden />}
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </section>
  )
}

function PasswordCard() {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState({ kind: '', text: '' })
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setMsg({ kind: '', text: '' })
    const issue = passwordIssue(form.next)
    if (issue) return setMsg({ kind: 'error', text: issue })
    if (form.next !== form.confirm) return setMsg({ kind: 'error', text: 'New passwords do not match.' })
    setSaving(true)
    const res = await ownerApi.post('/api/owner/me/password', {
      currentPassword: form.current,
      newPassword: form.next,
    })
    setSaving(false)
    if (!res.success) return setMsg({ kind: 'error', text: res.error })
    setForm({ current: '', next: '', confirm: '' })
    setMsg({ kind: 'ok', text: 'Password updated. Use it next time you sign in.' })
  }

  return (
    <section className={ownerCardClass}>
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Change password</SectionLabel>
        <InfoTip text="You must enter your current password. Attempts are rate limited per account to stop guessing." />
      </div>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <label className="block text-sm font-medium">
          Current password
          <input type="password" autoComplete="current-password" className={inputClass} value={form.current} onChange={set('current')} required />
        </label>
        <label className="block text-sm font-medium">
          New password
          <input type="password" autoComplete="new-password" className={inputClass} value={form.next} onChange={set('next')} required />
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            At least 10 characters, with a letter and a number.
          </span>
        </label>
        <label className="block text-sm font-medium">
          Confirm new password
          <input type="password" autoComplete="new-password" className={inputClass} value={form.confirm} onChange={set('confirm')} required />
        </label>
        <Notice kind={msg.kind}>{msg.text}</Notice>
        <button type="submit" disabled={saving} className={buttonClass} style={buttonStyle}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <KeyRound className="mr-2 h-4 w-4" aria-hidden />}
          {saving ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </section>
  )
}

export default function OwnerProfilePage() {
  const [owner, setOwner] = useState(null)

  useEffect(() => {
    ownerApi.get('/api/owner/me').then((res) => {
      if (res.success) setOwner(res.data)
      else setOwner(getOwnerUser() || {})
    })
  }, [])

  const saved = (next) => {
    setOwner(next)
    setOwnerSession({ token: getOwnerToken(), owner: next })
    window.dispatchEvent(new Event('cadance-owner-updated'))
  }

  if (!owner) {
    return (
      <div className="space-y-[18px]">
        <Bone className="h-8 w-40" />
        <Bone className="h-28 w-full rounded-[20px]" />
        <div className="grid gap-[18px] xl:grid-cols-2">
          <Bone className="h-72 rounded-[20px]" />
          <Bone className="h-72 rounded-[20px]" />
        </div>
      </div>
    )
  }

  const initial = (owner.name || owner.email || 'O').slice(0, 1).toUpperCase()
  const since = owner.createdAt
    ? new Date(owner.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : null

  return (
    <div className="space-y-[18px]">
      <PageHeading
        eyebrow="Owner admin"
        title="Profile"
        hint="Your Cadance owner account. Update your name and keep your password fresh."
        info="This is separate from any studio login. It only controls access to this owner panel."
      />

      <section className={`${ownerCardClass} flex flex-wrap items-center gap-4`}>
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-sidebar-gradient text-2xl font-bold text-white shadow-md">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-foreground">{owner.name || 'Owner'}</p>
          <p className="truncate text-sm text-muted-foreground">{owner.email}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FBEEF4] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--studio-primary)]">
            <UserRound className="h-3 w-3" aria-hidden /> {owner.role || 'owner'}
          </span>
          {since ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
              <ShieldCheck className="h-3 w-3" aria-hidden /> Since {since}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
            <KeyRound className="h-3 w-3" aria-hidden /> Password protected
          </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2 [&>*]:min-w-0">
        <ProfileCard owner={owner} onSaved={saved} />
        <PasswordCard />
      </div>
    </div>
  )
}
