'use client'

import { useEffect, useState } from 'react'
import {
  Building2,
  CalendarDays,
  Download,
  MapPin,
  MessageSquare,
  Pencil,
  Sparkles,
  X,
} from 'lucide-react'
import { formatMoney } from '@/app/settings/billing/components/billingData'
import { displayName, displayPlace } from '@/lib/displayName'
import {
  DEFAULT_BILLING_DETAILS,
  getOwnerBillingDetails,
  setOwnerBillingDetails,
} from '../lib/ownerBillingDetails'
import { downloadInvoicePreview } from '../lib/downloadInvoicePreview'
import InfoTip, { StatusPill } from './InfoTip'
import { ownerCardClass } from './Skeletons'

function formatDate(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

const inputClass =
  'mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[var(--studio-primary)] focus:ring-2 focus:ring-[var(--studio-primary)]/20'

export default function InvoicePreviewCard({ studio }) {
  const invoice = studio?.invoicePreview || { lines: [], total: 0 }
  const [billing, setBilling] = useState(DEFAULT_BILLING_DETAILS)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(DEFAULT_BILLING_DETAILS)

  useEffect(() => {
    const saved = getOwnerBillingDetails()
    setBilling(saved)
    setDraft(saved)
  }, [])

  const place = displayPlace(studio || {}, { withCountry: true })
  const issued = formatDate(new Date())
  const locationCount = studio?.locationCount ?? 0
  const cardCheckout = Boolean(studio?.cardCheckout)

  const saveBilling = (event) => {
    event.preventDefault()
    const next = setOwnerBillingDetails(draft)
    setBilling(next)
    setEditing(false)
  }

  return (
    <section className={`${ownerCardClass} overflow-hidden p-0`}>
      {/* Header — Airbnb-style receipt title */}
      <div className="border-b border-border px-6 py-5 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--studio-primary)]">
              Cadance Billing V1
            </p>
            <h3 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Preview: Cadance cycle for {displayName(studio?.name) || 'studio'}
            </h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Generated {issued}
              {studio?.subscription?.status ? ` · Plan status ${studio.subscription.status}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
              Preview · Not charged
            </span>
            <StatusPill status={studio?.subscription?.status} />
            <InfoTip text={`This matches the V1 invoice lines: Core, Kira if on, SMS overage if any. Voice is $0. ${cardCheckout ? 'This preview is an estimate and does not charge a card.' : 'Card checkout is off.'}`} />
            <button
              type="button"
              onClick={() => downloadInvoicePreview(studio, billing)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-[var(--studio-primary)] hover:text-[var(--studio-primary)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Download PDF
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Left — studio / cycle details */}
        <div className="space-y-5 border-b border-border px-6 py-6 sm:px-8 lg:border-b-0 lg:border-r">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Bill to</p>
            <p className="mt-2 text-base font-semibold text-foreground">{displayName(studio?.name)}</p>
            <div className="mt-2 space-y-1 text-sm text-muted-foreground">
              {studio?.email ? <p>{studio.email}</p> : null}
              {studio?.phone ? <p>{studio.phone}</p> : null}
              {studio?.address ? <p>{displayName(studio.address)}</p> : null}
              {place ? <p>{place}</p> : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-muted/30 px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Cycle
              </p>
              <p className="mt-1.5 text-sm font-semibold text-foreground">Current billing cycle</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Estimate only</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> Locations
              </p>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {locationCount} billed
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Per-location Core / Kira</p>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex items-center gap-2 text-foreground">
              <Building2 className="h-4 w-4 text-[var(--studio-primary)]" aria-hidden />
              <span>
                Core subscription · {formatMoney(399)} / location
              </span>
            </div>
            <div className="flex items-center gap-2 text-foreground">
              <Sparkles className="h-4 w-4 text-[var(--brand-gold)]" aria-hidden />
              <span>
                Kira {studio?.subscription?.kiraEnabled ? 'on' : 'off'}
                {studio?.subscription?.kiraEnabled ? ` · ${formatMoney(299)} / location` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2 text-foreground">
              <MessageSquare className="h-4 w-4 text-[var(--studio-primary)]" aria-hidden />
              <span>
                {(studio?.smsAllowance ?? 0).toLocaleString()} outbound SMS included this cycle
              </span>
            </div>
          </div>
        </div>

        {/* Right — charges + payment / billing */}
        <div className="space-y-4 px-6 py-6 sm:px-8">
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="border-b border-border bg-muted/40 px-4 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Charges
              </p>
            </div>
            <ul className="divide-y divide-border">
              {(invoice.lines || []).map((line) => (
                <li key={line.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-foreground">{line.label}</span>
                  <span className="shrink-0 font-medium tabular-nums text-foreground">
                    {formatMoney(line.amount, { cents: true })}
                  </span>
                </li>
              ))}
              {!invoice.lines?.length ? (
                <li className="px-4 py-3 text-sm text-muted-foreground">No charges in this preview.</li>
              ) : null}
            </ul>
            <div className="flex items-center justify-between gap-3 bg-muted/70 px-4 py-3.5">
              <span className="text-sm font-bold text-foreground">Estimated total</span>
              <span className="text-base font-bold tabular-nums text-[var(--studio-primary)]">
                {formatMoney(invoice.total ?? 0, { cents: true })}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border">
            <div className="border-b border-border px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Payment
                </p>
                <span className="text-xs font-medium text-muted-foreground">{cardCheckout ? 'Preview only' : 'Checkout off'}</span>
              </div>
              <p className="mt-2 text-sm text-foreground">No payment collected for this preview.</p>
              <div className="mt-2 flex justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Total paid</span>
                <span className="font-semibold tabular-nums">{formatMoney(0, { cents: true })}</span>
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Billing details
                  </p>
                  <div className="mt-2 space-y-0.5 text-sm leading-5 text-foreground">
                    <p className="font-medium">{billing.companyName}</p>
                    {billing.department ? <p>{billing.department}</p> : null}
                    {billing.address ? <p className="text-muted-foreground">{billing.address}</p> : null}
                    {billing.taxId ? <p className="text-muted-foreground">Tax ID: {billing.taxId}</p> : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(billing)
                    setEditing(true)
                  }}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--studio-primary)] hover:underline"
                >
                  <Pencil className="h-3 w-3" aria-hidden />
                  Edit
                </button>
              </div>
              <p className="mt-3 text-[11px] leading-4 text-muted-foreground">
                Your company address, tax number (VAT/GST), department, or other issuer details for the PDF.
              </p>
            </div>
          </div>

          <p className="text-xs leading-5 text-muted-foreground">
            Voice charge in V1: $0. Lesson payments stay separate. This is an estimate, not a final invoice.
          </p>
        </div>
      </div>

      {editing ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <form
            onSubmit={saveBilling}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl"
            role="dialog"
            aria-label="Edit billing details"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-bold text-foreground">Edit billing details</h4>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block text-sm font-medium">
                Company name
                <input
                  className={inputClass}
                  value={draft.companyName}
                  onChange={(e) => setDraft((d) => ({ ...d, companyName: e.target.value }))}
                  required
                />
              </label>
              <label className="block text-sm font-medium">
                Department
                <input
                  className={inputClass}
                  value={draft.department}
                  onChange={(e) => setDraft((d) => ({ ...d, department: e.target.value }))}
                />
              </label>
              <label className="block text-sm font-medium">
                Address
                <textarea
                  rows={3}
                  className={inputClass}
                  value={draft.address}
                  onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                />
              </label>
              <label className="block text-sm font-medium">
                Tax ID (VAT / GST)
                <input
                  className={inputClass}
                  value={draft.taxId}
                  onChange={(e) => setDraft((d) => ({ ...d, taxId: e.target.value }))}
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{ background: 'linear-gradient(135deg, #c42a77 0%, #8a0f4d 100%)' }}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
              >
                Save details
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  )
}
