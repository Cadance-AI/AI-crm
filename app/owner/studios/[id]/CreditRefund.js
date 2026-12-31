'use client'

import { useEffect, useState } from 'react'
import { ownerApi } from '@/lib/ownerApi'
import { displayName } from '@/lib/displayName'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SectionLabel } from '@/components/dashboard/widgets/shared'
import { ownerCardClass } from '../../components/Skeletons'

const count = (value) => Number(value || 0).toLocaleString()

function usageText({ sms, calls }) {
  const parts = []
  if (sms) parts.push(`SMS ${count(sms.used)} / ${count(sms.limit)}`)
  if (calls?.limit != null) parts.push(`Calls ${count(calls.used)} / ${count(calls.limit)} minutes`)
  return parts.join(' · ')
}

export default function CreditRefund({ studioId, studioName, locations = [] }) {
  const [account, setAccount] = useState(null)
  const [sms, setSms] = useState('')
  const [minutes, setMinutes] = useState('')
  const [reason, setReason] = useState('')
  const [locationID, setLocationID] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = () => {
    ownerApi.get(`/api/owner/studios/${studioId}/credits`).then((res) => {
      if (res.success) setAccount(res.data || null)
      else setError(res.error || 'Could not load credits')
    }).catch(() => setError('Could not load credits'))
  }

  useEffect(() => {
    if (studioId) load()
  }, [studioId])

  const smsCount = sms === '' ? 0 : Number(sms)
  const minuteCount = minutes === '' ? 0 : Number(minutes)
  const studioNames = new Map(locations.map((location) => [String(location._id), displayName(location.name)]))
  const studioUsage = Array.isArray(account?.locations) ? account.locations : []
  const recentRefunds = (Array.isArray(account?.credits) ? account.credits : []).filter(
    (row) => row.source === 'owner_refund' && row.locationID && studioNames.has(String(row.locationID)),
  )

  return (
    <section className={ownerCardClass}>
      <SectionLabel>Refund usage credits</SectionLabel>
      <p className="mt-2 text-sm text-muted-foreground">
        Adds SMS segments or call minutes to one studio in {studioName || 'this organisation'} for the current cycle only. Other studios cannot use them. This is not a dollar credit on an invoice.
      </p>
      <label className="mt-3 block text-sm">
        Studio
        <select
          aria-label="Refund studio"
          value={locationID}
          onChange={(event) => setLocationID(event.target.value)}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
        >
          <option value="">Choose a studio</option>
          {locations.map((location) => (
            <option key={String(location._id)} value={String(location._id)}>{displayName(location.name)}</option>
          ))}
        </select>
      </label>
      {studioUsage.length || account?.sms ? (
        <div className="mt-3 space-y-1 text-sm text-foreground">
          {studioUsage.map((row) => (
            <p key={String(row.locationID)}>
              {displayName(row.name) || 'Studio'}: {usageText(row) || 'No usage yet'}
            </p>
          ))}
          {!studioUsage.length ? (
            <p>
              {usageText(account)}
              {account.calls?.limit == null ? ' · Trial call limit is AI minutes only' : ''}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          SMS segments
          <input
            type="number"
            min="0"
            step="1"
            value={sms}
            onChange={(event) => setSms(event.target.value)}
            className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
          />
        </label>
        <label className="text-sm">
          Call minutes
          <input
            type="number"
            min="0"
            step="1"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
          />
        </label>
      </div>
      <label className="mt-3 block text-sm">
        Reason
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
          placeholder="Agent messages sent in error"
        />
      </label>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
      {saved ? <p className="mt-2 text-sm text-emerald-700">{saved}</p> : null}
      <button
        type="button"
        className="mt-4 rounded-xl border border-border px-4 py-2 text-sm font-semibold"
        onClick={() => {
          setError('')
          setSaved('')
          if (!Number.isInteger(smsCount) || !Number.isInteger(minuteCount) || smsCount < 0 || minuteCount < 0) {
            setError('Credits must be whole numbers.')
            return
          }
          if (smsCount < 1 && minuteCount < 1) {
            setError('Add SMS segments, call minutes, or both.')
            return
          }
          if (reason.trim().length < 3) {
            setError('Enter a reason.')
            return
          }
          if (!locationID) {
            setError('Choose a studio.')
            return
          }
          setConfirm(true)
        }}
      >
        Refund credits
      </button>
      {recentRefunds.length ? (
        <div className="mt-4">
          <p className="text-sm font-medium text-foreground">Recent refunds</p>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {recentRefunds.slice(0, 8).map((row) => (
              <li key={row.id}>
                {count(row.quantity)} {row.kind === 'sms' ? 'SMS segments' : 'call minutes'}
                {' · '}
                {studioNames.get(String(row.locationID))}
                {row.reason ? ` · ${row.reason}` : ''}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirm}
        title="Refund these credits?"
        description={`${smsCount ? `${smsCount.toLocaleString()} SMS segments` : ''}${smsCount && minuteCount ? ' and ' : ''}${minuteCount ? `${minuteCount.toLocaleString()} call minutes` : ''} will be added to ${studioNames.get(String(locationID)) || 'the selected studio'} for the current cycle and expire when it ends. Other studios cannot use them.`}
        warnings={['This does not change any invoice total.']}
        confirmLabel="Refund credits"
        busy={busy}
        onConfirm={async () => {
          setBusy(true)
          const res = await ownerApi.post(`/api/owner/studios/${studioId}/credits`, {
            smsSegments: smsCount,
            callMinutes: minuteCount,
            reason: reason.trim(),
            requestID: crypto.randomUUID(),
            locationID,
          }).catch(() => ({ success: false }))
          setBusy(false)
          setConfirm(false)
          if (!res.success) {
            setError(res.error || 'Could not refund credits')
            return
          }
          setSaved('Credits were added for this cycle.')
          setSms('')
          setMinutes('')
          setReason('')
          load()
        }}
        onCancel={() => setConfirm(false)}
      />
    </section>
  )
}
