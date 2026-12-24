'use client'

import { useEffect, useState } from 'react'
import { Gauge, Layers, Sparkles } from 'lucide-react'
import { ownerApi } from '@/lib/ownerApi'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import InfoTip, { PageHeading } from '../components/InfoTip'
import { CatalogSkeleton, ownerCardClass } from '../components/Skeletons'

const titleClass = 'text-base font-bold uppercase tracking-[0.02em] text-[var(--studio-primary)]'
const fieldClass = 'mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm'

function IconTile({ icon: Icon }) {
  return (
    <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] bg-[#FBEEF4] text-[var(--studio-primary)]">
      <Icon className="h-4 w-4" aria-hidden />
    </span>
  )
}

function formFromCatalog(catalog) {
  return {
    corePricePerLocation: catalog.core?.pricePerLocation ?? '',
    coreOutboundSmsIncluded: catalog.core?.outboundSmsIncluded ?? '',
    coreCallMinutesIncluded: catalog.core?.callMinutesIncluded ?? '',
    kiraPricePerLocation: catalog.kira?.pricePerLocation ?? '',
    kiraOutboundSmsIncluded: catalog.kira?.outboundSmsIncluded ?? '',
    kiraCallMinutesIncluded: catalog.kira?.callMinutesIncluded ?? '',
    smsOverageRate: catalog.smsOverageRate ?? '',
    callMinuteRate: catalog.callMinuteRate ?? '',
    creditPurchaseMin: catalog.creditPurchaseMin ?? '',
    creditPurchaseMax: catalog.creditPurchaseMax ?? '',
  }
}

function Field({ label, value, onChange, step = '1' }) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-foreground">{label}</span>
      <input
        type="number"
        step={step}
        min="0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClass}
      />
    </label>
  )
}

export default function OwnerCatalogPage() {
  const [catalog, setCatalog] = useState(null)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    ownerApi.get('/api/owner/catalog').then((res) => {
      if (!res.success) {
        setError(res.error || 'Failed to load catalog')
        return
      }
      setCatalog(res.data)
      setForm(formFromCatalog(res.data))
    })
  }, [])

  const setField = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))

  const validate = () => {
    const corePrice = Number(form.corePricePerLocation)
    const kiraPrice = Number(form.kiraPricePerLocation)
    const sms = Number(form.coreOutboundSmsIncluded)
    const kiraSms = Number(form.kiraOutboundSmsIncluded)
    const minutes = Number(form.coreCallMinutesIncluded)
    const kiraMinutes = Number(form.kiraCallMinutesIncluded)
    const smsRate = Number(form.smsOverageRate)
    const minuteRate = Number(form.callMinuteRate)
    const minimum = Number(form.creditPurchaseMin)
    const maximum = Number(form.creditPurchaseMax)
    if (![corePrice, kiraPrice].every((value) => Number.isFinite(value) && value >= 0.01)) {
      return 'Core and Kira prices must be at least $0.01.'
    }
    if (![sms, kiraSms, minutes, kiraMinutes].every((value) => Number.isInteger(value) && value >= 0)) {
      return 'Included SMS and call minutes must be whole numbers.'
    }
    if (![smsRate, minuteRate].every((value) => Number.isFinite(value) && value > 0)) {
      return 'Credit prices must be greater than 0.'
    }
    if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || minimum < 1 || maximum < minimum) {
      return 'The maximum purchase cannot be less than the minimum purchase.'
    }
    return ''
  }

  if (error && !catalog) return <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
  if (!catalog || !form) return <CatalogSkeleton />

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Products"
        title="Catalog"
        hint="Change Core, Kira, included usage, and credit prices. New invoices and credit purchases use the saved values. Invoices already issued stay as they were."
        info="Included SMS and call minutes apply to the current usage cycle. Credits already bought keep the quantity from that purchase."
      />

      <div className="grid gap-6 md:grid-cols-2">
        <section className={ownerCardClass}>
          <div className="flex items-center gap-2.5">
            <IconTile icon={Layers} />
            <h3 className={titleClass}>Core</h3>
          </div>
          <div className="mt-4 grid gap-3">
            <Field label="Price per location" value={form.corePricePerLocation} onChange={setField('corePricePerLocation')} step="0.01" />
            <Field label="Outbound SMS included" value={form.coreOutboundSmsIncluded} onChange={setField('coreOutboundSmsIncluded')} />
            <Field label="Call minutes included" value={form.coreCallMinutesIncluded} onChange={setField('coreCallMinutesIncluded')} />
          </div>
        </section>

        <section className={ownerCardClass}>
          <div className="flex items-center gap-2.5">
            <IconTile icon={Sparkles} />
            <h3 className={titleClass}>Kira add-on</h3>
          </div>
          <div className="mt-4 grid gap-3">
            <Field label="Price per location" value={form.kiraPricePerLocation} onChange={setField('kiraPricePerLocation')} step="0.01" />
            <Field label="Extra outbound SMS" value={form.kiraOutboundSmsIncluded} onChange={setField('kiraOutboundSmsIncluded')} />
            <Field label="Extra call minutes" value={form.kiraCallMinutesIncluded} onChange={setField('kiraCallMinutesIncluded')} />
          </div>
        </section>
      </div>

      <section className={ownerCardClass}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <IconTile icon={Gauge} />
            <h3 className={titleClass}>Credit prices</h3>
          </div>
          <InfoTip text="Studios buy whole SMS segments or call minutes. The charge is only for those whole credits." />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="SMS price per segment" value={form.smsOverageRate} onChange={setField('smsOverageRate')} step="0.0001" />
          <Field label="Call-minute price" value={form.callMinuteRate} onChange={setField('callMinuteRate')} step="0.0001" />
          <Field label="Minimum purchase" value={form.creditPurchaseMin} onChange={setField('creditPurchaseMin')} step="0.01" />
          <Field label="Maximum purchase" value={form.creditPurchaseMax} onChange={setField('creditPurchaseMax')} step="0.01" />
        </div>
      </section>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {saved ? <p className="text-sm text-emerald-700">{saved}</p> : null}

      <button
        type="button"
        className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
        style={{ background: 'linear-gradient(135deg, #c42a77 0%, #8a0f4d 100%)' }}
        onClick={() => {
          setSaved('')
          const problem = validate()
          if (problem) {
            setError(problem)
            return
          }
          setError('')
          setConfirm(true)
        }}
      >
        Save catalog
      </button>

      <ConfirmDialog
        open={confirm}
        title="Save these catalog changes?"
        description="New subscription invoices, the current cycle’s included usage, and credit purchases will use these values. Invoices already issued will not change. Credits already bought keep the quantity from that purchase."
        warnings={['This changes pricing and limits for every organisation.']}
        confirmLabel="Save catalog"
        busy={busy}
        onConfirm={async () => {
          setBusy(true)
          const res = await ownerApi.patch('/api/owner/catalog', {
            corePricePerLocation: Number(form.corePricePerLocation),
            coreOutboundSmsIncluded: Number(form.coreOutboundSmsIncluded),
            coreCallMinutesIncluded: Number(form.coreCallMinutesIncluded),
            kiraPricePerLocation: Number(form.kiraPricePerLocation),
            kiraOutboundSmsIncluded: Number(form.kiraOutboundSmsIncluded),
            kiraCallMinutesIncluded: Number(form.kiraCallMinutesIncluded),
            smsOverageRate: Number(form.smsOverageRate),
            callMinuteRate: Number(form.callMinuteRate),
            creditPurchaseMin: Number(form.creditPurchaseMin),
            creditPurchaseMax: Number(form.creditPurchaseMax),
          })
          setBusy(false)
          setConfirm(false)
          if (!res.success) {
            setError(res.error || 'Could not save catalog')
            return
          }
          setCatalog(res.data)
          setForm(formFromCatalog(res.data))
          setSaved('Catalog saved.')
        }}
        onCancel={() => setConfirm(false)}
      />
    </div>
  )
}
