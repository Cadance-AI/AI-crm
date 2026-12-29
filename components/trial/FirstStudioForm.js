'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import api from '@/lib/api'
import { setSelectedBranch } from '@/lib/auth'
import { TRIAL_STUDIO_ADDED_EVENT, trialErrorCode, trialErrorMessage } from '@/lib/trial'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TrialNotice } from './TrialFeedback'

const titleCase = (value = '') => (value === value.toLowerCase() ? value.replace(/(^|\s)(\S)/g, (_, gap, ch) => gap + ch.toUpperCase()) : value)

function validate(form) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Enter a studio name.'
  if (!form.address.trim()) errors.address = 'Enter the studio address.'
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email address.'
  return errors
}

const FIELDS = [
  { key: 'name', label: 'Studio name', max: 120, autoComplete: 'organization' },
  { key: 'address', label: 'Address', max: 240, autoComplete: 'street-address' },
  { key: 'email', label: 'Studio email', max: 254, type: 'email', autoComplete: 'email' },
]

export default function FirstStudioForm({ initial, onCreated }) {
  const [form, setForm] = useState({ name: titleCase(initial?.name || ''), address: titleCase(initial?.address || ''), email: initial?.email || '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [problems, setProblems] = useState({})

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const found = validate(form)
    setProblems(found)
    setError('')
    if (Object.keys(found).length) {
      document.getElementById(`first-studio-${Object.keys(found)[0]}`)?.focus()
      return
    }
    setBusy(true)
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const body = { name: form.name.trim(), address: form.address.trim(), email: form.email.trim(), timezone }
    const res = await api.post('/api/trial/first-studio', body)
    const code = trialErrorCode(res)
    if (res.success || code === 'STUDIO_EXISTS' || code === 'NOT_ON_TRIAL') {
      const id = res.data?._id
      if (id) {
        setSelectedBranch(String(id), { silent: true })
        window.dispatchEvent(new Event(TRIAL_STUDIO_ADDED_EVENT))
      }
      await onCreated(res.success ? body.name : '')
      setBusy(false)
      return
    }
    setError(trialErrorMessage(res, 'We could not add your studio. Please try again.'))
    setBusy(false)
  }

  return (
    <form noValidate onSubmit={submit} className="mx-auto w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">Add your studio</h2>
        <p className="mt-1 text-sm text-muted-foreground">Cadance plans are billed per studio. Add your first studio to continue.</p>
      </div>
      {FIELDS.map(({ key, label, max, type = 'text', autoComplete }) => (
        <div key={key} className="space-y-1.5">
          <Label htmlFor={`first-studio-${key}`}>{label}</Label>
          <Input
            id={`first-studio-${key}`}
            type={type}
            value={form[key]}
            maxLength={max}
            autoComplete={autoComplete}
            disabled={busy}
            aria-invalid={Boolean(problems[key]) || undefined}
            aria-describedby={problems[key] ? `first-studio-${key}-error` : undefined}
            onChange={(event) => {
              const value = event.target.value
              setForm((current) => ({ ...current, [key]: value }))
              if (problems[key]) setProblems((current) => ({ ...current, [key]: undefined }))
            }}
          />
          {problems[key] ? <p id={`first-studio-${key}-error`} className="text-xs text-destructive">{problems[key]}</p> : null}
        </div>
      ))}
      {error ? <TrialNotice tone="error">{error}</TrialNotice> : null}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {busy ? 'Adding studio…' : 'Add studio'}
      </Button>
    </form>
  )
}
