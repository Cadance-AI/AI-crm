'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { OrganisationSignupCard } from '../../components/SignupDetails'
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  Save,
  Sparkles,
  Users,
} from 'lucide-react'
import { SectionLabel } from '@/components/dashboard/widgets/shared'
import { ownerApi } from '@/lib/ownerApi'
import InfoTip, { PageHeading, StatusPill } from '../../components/InfoTip'
import InvoicePreviewCard from '../../components/InvoicePreviewCard'
import { StudioDetailSkeleton, ownerCardClass } from '../../components/Skeletons'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import CreditRefund from './CreditRefund'
import { displayName, displayPlace } from '@/lib/displayName'

const STATUSES = ['trial', 'active', 'paused', 'canceled']

const LOCATION_SUBSCRIPTION_LABELS = {
  inherit: 'Use organisation subscription',
  core: 'Core only',
  core_kira: 'Core + Kira',
  none: 'No subscription',
}

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none ring-[var(--studio-primary)] focus:ring-2'

function Field({ label, info, children }) {
  return (
    <label className="block text-sm">
      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
        {label}
        {info ? <InfoTip text={info} /> : null}
      </span>
      {children}
    </label>
  )
}

function formatDate(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function DetailItem({ icon: Icon, label, value, info }) {
  return (
    <div className="rounded-xl border border-border bg-background px-4 py-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {label}
        {info ? <InfoTip text={info} side="top" /> : null}
      </div>
      <p className="mt-1.5 break-words text-sm font-medium text-foreground">{value || '—'}</p>
    </div>
  )
}

function formFromStudio(studio) {
  const subscription = studio.subscription || {}
  return {
    status: subscription.status || 'trial',
    kiraEnabled: Boolean(subscription.kiraEnabled),
    notes: subscription.notes || '',
    trialEndsAt: subscription.trialEndsAt ? String(subscription.trialEndsAt).slice(0, 10) : '',
    outboundSmsUsed: subscription.outboundSmsUsed == null ? '' : String(subscription.outboundSmsUsed),
    callMinutesUsed: subscription.callMinutesUsed == null ? '' : String(subscription.callMinutesUsed),
    discountType: subscription.discountType || 'none',
    discountValue: subscription.discountType && subscription.discountType !== 'none' ? String(subscription.discountValue ?? '') : '',
    discountReason: subscription.discountReason || '',
  }
}

function discountSummary(form) {
  if (!form || form.discountType === 'none' || !form.discountType) return 'No discount'
  if (form.discountType === 'percentage') return `${form.discountValue}% off Core and Kira`
  return `$${Number(form.discountValue || 0).toFixed(2)} off each billed location each month`
}

/** Only edited fields are sent, so saving a note cannot undo a scheduled cancellation. */
function changedFields(form, studio) {
  const saved = formFromStudio(studio)
  const toNumber = (value) => (value === '' ? null : Number(value))
  const values = {
    status: form.status,
    kiraEnabled: form.kiraEnabled,
    notes: form.notes,
    trialEndsAt: form.trialEndsAt || null,
    outboundSmsUsed: toNumber(form.outboundSmsUsed),
    callMinutesUsed: toNumber(form.callMinutesUsed),
    discountType: form.discountType || 'none',
    discountValue: form.discountType === 'none' ? 0 : Number(form.discountValue),
    discountReason: form.discountReason || '',
  }
  return Object.fromEntries(Object.entries(values).filter(([key]) => String(form[key] ?? '') !== String(saved[key] ?? '') || (key === 'discountValue' && Number(values.discountValue) !== Number(saved.discountValue || 0))))
}

export default function OwnerStudioDetailPage() {
  const { id } = useParams()
  const [studio, setStudio] = useState(null)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [locationSaving, setLocationSaving] = useState('')
  const [locationError, setLocationError] = useState('')
  const [pendingLocationChange, setPendingLocationChange] = useState(null)
  const [confirmPlanSave, setConfirmPlanSave] = useState(false)
  const [undoing, setUndoing] = useState(null)

  const changeLocationSubscription = async (locationID, subscription) => {
    setLocationSaving(String(locationID))
    setLocationError('')
    const res = await ownerApi.patch(`/api/owner/studios/${id}/locations/${locationID}/subscription`, { subscription })
    setLocationSaving('')
    if (!res.success) {
      setLocationError(res.error || 'Could not update the location subscription')
      return
    }
    setStudio(res.data)
  }

  useEffect(() => {
    if (!id) return
    ownerApi.get(`/api/owner/studios/${id}`).then((res) => {
      if (!res.success) {
        setError(res.error || 'Failed to load studio')
        return
      }
      setStudio(res.data)
      setForm(formFromStudio(res.data))
    })
  }, [id])

  const requestSave = (e) => {
    e.preventDefault()
    if (!form || !studio) return
    setError('')
    setSavedMsg('')
    if (Object.keys(changedFields(form, studio)).length === 0) {
      setSavedMsg('There are no changes to save.')
      return
    }
    if (form.discountType !== 'none') {
      const value = Number(form.discountValue)
      if (!Number.isFinite(value) || value <= 0) {
        setError('Enter a discount greater than 0.')
        return
      }
      if (form.discountType === 'percentage' && value > 100) {
        setError('A percentage discount cannot be more than 100.')
        return
      }
    }
    setConfirmPlanSave(true)
  }

  const patchPlan = async (changes, message) => {
    setSaving(true)
    setSavedMsg('')
    setError('')
    const res = await ownerApi.patch(`/api/owner/studios/${id}`, changes)
    setSaving(false)
    setConfirmPlanSave(false)
    setUndoing(null)
    if (!res.success) {
      setError(res.error || 'Save failed')
      return
    }
    setStudio(res.data)
    setForm(formFromStudio(res.data))
    setSavedMsg(message)
  }

  const save = () => patchPlan(changedFields(form, studio), 'Saved. The studio’s Account & Billing page will show this.')

  if (error && !studio) return <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
  if (!studio || !form) return <StudioDetailSkeleton />

  const place = displayPlace(studio, { withCountry: true })
  const joined = formatDate(studio.createdAt)
  const trialEnds = formatDate(studio.subscription?.trialEndsAt)
  const smsUsed =
    studio.subscription?.outboundSmsUsed == null
      ? null
      : Number(studio.subscription.outboundSmsUsed).toLocaleString()
  const smsAllowance = (studio.smsAllowance || 0).toLocaleString()
  const callMinutes =
    studio.subscription?.callMinutesUsed == null
      ? null
      : `${Number(studio.subscription.callMinutesUsed).toLocaleString()} min`
  const staff = studio.staff || { total: 0, active: 0, invited: 0, inactive: 0 }
  const branches = studio.locations || []
  const termsByLocation = new Map(
    (studio.locationTerms || []).map((term) => [String(term.locationID), term]),
  )
  const organisationOnTrial = studio.subscription?.status === 'trial'
  const hasBeenPaid = Boolean(studio.subscription?.paidStartedAt)
  const scheduledEnds = [
    studio.subscription?.cancelAtPeriodEnd && {
      key: 'subscription',
      text: `This subscription is canceled and ends on ${formatDate(studio.subscription.currentCycleEnd) || 'the renewal date'}.`,
      action: 'Keep subscription',
      title: 'Keep this subscription?',
      description: 'The scheduled cancellation will be removed and the subscription will renew as normal.',
      changes: { status: studio.subscription.status },
    },
    studio.subscription?.kiraCancelAtPeriodEnd && {
      key: 'kira',
      text: `Kira is turned off and ends on ${formatDate(studio.subscription.kiraRenewsAt) || 'the renewal date'}.`,
      action: 'Keep Kira',
      title: 'Keep Kira?',
      description: 'The scheduled end will be removed and Kira will renew as normal.',
      changes: { kiraEnabled: true },
    },
  ].filter(Boolean)
  const staffSummary =
    staff.total === 0
      ? '0 staff'
      : `${staff.total} total · ${staff.active} active${
          staff.invited ? ` · ${staff.invited} invited` : ''
        }${staff.inactive ? ` · ${staff.inactive} inactive` : ''}`

  return (
    <div className="space-y-6">
      <Link
        href="/owner/studios"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--studio-primary)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All organisations
      </Link>
      <PageHeading
        eyebrow="Organisation"
        title={displayName(studio.name) || 'Organisation'}
        hint="Full studio record, plan controls, and the estimated Cadance invoice for this cycle."
        info={studio.cardCheckout
          ? 'Changes here are what this studio sees under Account & Billing. Saving does not charge a card directly, but any invoice it creates can be paid by card.'
          : 'Changes here are what this studio sees under Account & Billing. They do not charge a card.'}
      />
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={studio.subscription?.status} />
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4" aria-hidden />
          {studio.locationCount} location{studio.locationCount === 1 ? '' : 's'}
        </span>
        {studio.subscription?.kiraEnabled ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--brand-gold)_18%,white)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-gold)]">
            <Sparkles className="h-3 w-3" aria-hidden />
            Kira on
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <Users className="h-4 w-4" aria-hidden />
          {staff.total} staff
        </span>
        {joined ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" aria-hidden />
            Joined {joined}
          </span>
        ) : null}
      </div>

      <section className={ownerCardClass}>
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>Studio details</SectionLabel>
          <InfoTip text="Contact and location come from the organisation record. SMS and call minutes are the numbers saved on this Cadance plan." />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <DetailItem icon={Mail} label="Email" value={studio.email} />
          <DetailItem icon={Phone} label="Phone" value={studio.phone} />
          <DetailItem icon={Building2} label="Address" value={displayName(studio.address)} />
          <DetailItem icon={MapPin} label="Location" value={place} />
          <DetailItem
            icon={CalendarDays}
            label="Trial ends"
            value={trialEnds}
            info="Optional cutoff for the trial. Blank means no end date has been set."
          />
          <DetailItem
            icon={MessageSquare}
            label="SMS used / allowance"
            value={studio.subscription?.status === 'trial' && studio.subscription?.trialMode === 'demo'
              ? 'Locked during trial'
              : smsUsed == null ? `— / ${smsAllowance}` : `${smsUsed} / ${smsAllowance}`}
            info="Outbound SMS used versus the included allowance for this cycle. Blank used means usage has not been entered yet."
          />
          <DetailItem
            icon={PhoneCall}
            label="Call minutes"
            value={callMinutes}
            info="Tracked for visibility. V1 does not charge for voice minutes."
          />
          <DetailItem
            icon={Sparkles}
            label="Kira"
            value={studio.subscription?.kiraEnabled ? 'Enabled' : 'Off'}
          />
          <DetailItem
            icon={MapPin}
            label="Locations billed"
            value={`${studio.locationCount} location${studio.locationCount === 1 ? '' : 's'}`}
          />
          <DetailItem
            icon={Users}
            label="Staff"
            value={staffSummary}
            info="Users on this organisation: active, invited, and inactive. Teachers and admins are included."
          />
        </div>
        {studio.subscription?.notes ? (
          <div className="mt-4 rounded-xl border border-border bg-muted/30 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Internal notes
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{studio.subscription.notes}</p>
          </div>
        ) : null}
      </section>

      {studio.subscription?.trialMode === 'demo' ? <OrganisationSignupCard organisationID={id} /> : null}

      <section className={ownerCardClass}>
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>Studios</SectionLabel>
          <InfoTip text="Every location under this organisation. The billed location count uses these branches for Core and Kira pricing." />
        </div>
        {locationError ? <p className="mt-3 text-sm text-destructive">{locationError}</p> : null}
        {branches.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">This organisation has no studios.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Studio</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Place</th>
                  <th className="px-4 py-2.5 font-medium">Phone</th>
                  <th className="px-4 py-2.5 font-medium">Subscription</th>
                  <th className="px-4 py-2.5 font-medium">Charge</th>
                </tr>
              </thead>
              <tbody>
                {branches.map((branch) => {
                  const branchPlace = displayPlace(branch)
                  const active = String(branch.status || 'active').toLowerCase() === 'active'
                  return (
                    <tr key={branch._id} className="border-b border-border/70 last:border-0">
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2 font-medium text-foreground">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FBEEF4] text-[var(--studio-primary)]">
                            <Building2 className="h-3.5 w-3.5" aria-hidden />
                          </span>
                          {displayName(branch.name) || 'Branch'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            active ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {branch.status || 'active'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{branchPlace || '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground">{branch.phoneNumber || '—'}</td>
                      <td className="px-4 py-3">
                        {(() => {
                          const term = termsByLocation.get(String(branch._id))
                          if (!term) return <span className="text-muted-foreground">—</span>
                          if (organisationOnTrial) {
                            return <span className="text-muted-foreground">{term.subscriptionLabel || 'Trial'}</span>
                          }
                          return (
                            <select
                              aria-label={`Subscription for ${branch.name}`}
                              value={term.subscriptionOverride || 'inherit'}
                              disabled={locationSaving === String(branch._id)}
                              onChange={(e) => {
                                const next = e.target.value
                                if (next === (term.subscriptionOverride || 'inherit')) return
                                setPendingLocationChange({
                                  locationID: branch._id,
                                  name: branch.name,
                                  from: term.subscriptionOverride || 'inherit',
                                  fromLabel: term.subscriptionLabel,
                                  to: next,
                                  charge: Number(term.charge?.total || 0),
                                })
                              }}
                              className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
                            >
                              <option value="inherit">Use organisation subscription</option>
                              <option value="core">Core only</option>
                              <option value="core_kira">Core + Kira</option>
                              <option value="none">No subscription</option>
                            </select>
                          )
                        })()}
                        {termsByLocation.get(String(branch._id))?.subscriptionOverride &&
                        termsByLocation.get(String(branch._id))?.subscriptionOverride !== 'inherit' &&
                        !organisationOnTrial ? (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {termsByLocation.get(String(branch._id)).subscriptionLabel}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-foreground">
                        {termsByLocation.get(String(branch._id))
                          ? `$${Number(termsByLocation.get(String(branch._id)).charge?.total || 0).toFixed(2)}`
                          : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <form onSubmit={requestSave} className={`space-y-4 ${ownerCardClass}`}>
        <SectionLabel>Plan controls</SectionLabel>
        {scheduledEnds.map((item) => (
          <div
            key={item.key}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[var(--studio-primary-light)] px-3 py-3 text-sm"
          >
            <span>{item.text}</span>
            <button
              type="button"
              disabled={saving}
              onClick={() => setUndoing(item)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 font-medium text-foreground disabled:opacity-60"
            >
              {item.action}
            </button>
          </div>
        ))}
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Status"
            info="Trial is the default. Active means you consider them live. Paused and canceled keep the record without treating the plan as in use."
          >
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className={fieldClass}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s} disabled={s === 'trial' && hasBeenPaid}>
                  {s}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Trial ends" info="Optional date for when the trial should end. Leave blank if you have not set one.">
            <input
              type="date"
              value={form.trialEndsAt}
              onChange={(e) => setForm((f) => ({ ...f, trialEndsAt: e.target.value }))}
              className={fieldClass}
            />
          </Field>

          <label className="flex items-start gap-3 rounded-xl border border-border bg-[var(--studio-primary-light)] px-3 py-3 text-sm md:col-span-2">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--studio-primary)]"
              checked={form.kiraEnabled}
              onChange={(e) => setForm((f) => ({ ...f, kiraEnabled: e.target.checked }))}
            />
            <span>
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                Enable Kira
                <InfoTip text={`Optional AI texting and calling. Adds $${Number(studio.catalog?.kira?.pricePerLocation ?? 299)} per location and ${Number(studio.catalog?.kira?.outboundSmsIncluded ?? 1000).toLocaleString()} outbound SMS on top of Core’s ${Number(studio.catalog?.core?.outboundSmsIncluded ?? 3000).toLocaleString()}.`} />
              </span>
              <span className="mt-0.5 block text-muted-foreground">
                ${Number(studio.catalog?.kira?.pricePerLocation ?? 299)} / location · +{Number(studio.catalog?.kira?.outboundSmsIncluded ?? 1000).toLocaleString()} SMS
              </span>
            </span>
          </label>

          <Field
            label="Outbound SMS used"
            info="Manual stand-in until automatic metering is connected. Leave blank if you do not know the number. Used only for the invoice preview."
          >
            <input
              type="number"
              min="0"
              value={form.outboundSmsUsed}
              onChange={(e) => setForm((f) => ({ ...f, outboundSmsUsed: e.target.value }))}
              className={fieldClass}
              placeholder="Unknown"
            />
          </Field>

          <Field
            label="Call minutes used"
            info="Tracked for visibility. V1 does not charge for voice minutes."
          >
            <input
              type="number"
              min="0"
              value={form.callMinutesUsed}
              onChange={(e) => setForm((f) => ({ ...f, callMinutesUsed: e.target.value }))}
              className={fieldClass}
              placeholder="Unknown"
            />
          </Field>

          <Field
            label="Discount"
            info="Applies only to this organisation’s Core and Kira charges. SMS overage and credit purchases stay at the catalog price. Invoices already issued do not change."
          >
            <select
              value={form.discountType}
              onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value, discountValue: e.target.value === 'none' ? '' : f.discountValue }))}
              className={fieldClass}
            >
              <option value="none">No discount</option>
              <option value="percentage">Percentage off</option>
              <option value="fixed">Fixed amount off each location</option>
            </select>
          </Field>

          <Field
            label={form.discountType === 'percentage' ? 'Percent off' : 'Amount off each location'}
            info={form.discountType === 'fixed' ? 'Taken off Core first, then Kira, for each billed location each month.' : 'Applied to this organisation’s Core and Kira charges.'}
          >
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={form.discountType === 'none'}
              value={form.discountValue}
              onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))}
              className={fieldClass}
              placeholder={form.discountType === 'none' ? 'No discount' : '0'}
            />
          </Field>

          <div className="md:col-span-2">
            <Field label="Discount note" info="Shown with this organisation’s discount. Leave blank if you do not need a note.">
              <input
                type="text"
                maxLength={500}
                value={form.discountReason}
                onChange={(e) => setForm((f) => ({ ...f, discountReason: e.target.value }))}
                className={fieldClass}
                placeholder="Optional"
              />
            </Field>
          </div>

          <div className="md:col-span-2">
            <Field label="Internal notes" info="Only Cadance owners see this. It does not appear on the studio’s billing page.">
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className={fieldClass}
              />
            </Field>
          </div>
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {savedMsg ? (
          <p className="flex items-center gap-1.5 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> {savedMsg}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          style={{ background: 'linear-gradient(135deg, #c42a77 0%, #8a0f4d 100%)' }}
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>

      <InvoicePreviewCard studio={studio} />

      <CreditRefund studioId={id} studioName={displayName(studio.name)} locations={branches} />

      <ConfirmDialog
        open={Boolean(pendingLocationChange)}
        title="Change this studio’s subscription?"
        description={
          pendingLocationChange
            ? `${displayName(pendingLocationChange.name) || 'This studio'} currently has ${pendingLocationChange.fromLabel || LOCATION_SUBSCRIPTION_LABELS[pendingLocationChange.from]}. Change it to ${LOCATION_SUBSCRIPTION_LABELS[pendingLocationChange.to]}?`
            : ''
        }
        warnings={
          pendingLocationChange?.to === 'none'
            ? ['This studio will have no subscription and its charge will be $0.00.']
            : []
        }
        confirmLabel="Change subscription"
        tone={pendingLocationChange?.to === 'none' ? 'destructive' : 'default'}
        busy={Boolean(locationSaving)}
        onConfirm={async () => {
          if (!pendingLocationChange) return
          const { locationID, to } = pendingLocationChange
          await changeLocationSubscription(locationID, to)
          setPendingLocationChange(null)
        }}
        onCancel={() => setPendingLocationChange(null)}
      />

      <ConfirmDialog
        open={Boolean(undoing)}
        title={undoing?.title || ''}
        description={undoing?.description || ''}
        confirmLabel={undoing?.action || 'Confirm'}
        busy={saving}
        onConfirm={() => patchPlan(undoing.changes, 'The scheduled end was removed.')}
        onCancel={() => setUndoing(null)}
      />

      <ConfirmDialog
        open={confirmPlanSave}
        title="Save changes to this organisation?"
        description={`These plan settings will be saved for ${displayName(studio.name) || 'this organisation'}.`}
        warnings={[
          `Status: ${form.status}`,
          `Kira: ${form.kiraEnabled ? 'enabled' : 'off'}`,
          `Discount: ${discountSummary(form)}`,
          ...(form.status === 'canceled'
            ? ['Canceling a paid subscription keeps access until the end of the paid period.']
            : []),
        ]}
        confirmLabel="Save changes"
        busy={saving}
        onConfirm={save}
        onCancel={() => setConfirmPlanSave(false)}
      />
    </div>
  )
}
