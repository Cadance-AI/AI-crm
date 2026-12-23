import { CORE, KIRA, SMS_OVERAGE_RATE, buildCadanceInvoicePreview, formatMoney } from './billingData'

/**
 * Cadance plan invoice preview (V1 SS). Family/lesson payments are listed
 * separately in Transactions — this card is only Core + Kira + SMS overage.
 */
export default function CadanceInvoicePreview({
  locationCount = 1,
  kiraEnabled = false,
  outboundSmsUsed = 0,
  callMinutesUsed = null,
  preview: previewOverride = null,
  trial = false,
}) {
  const preview = previewOverride || buildCadanceInvoicePreview({
    locationCount,
    kiraEnabled,
    outboundSmsUsed,
  })
  const showKira = previewOverride ? previewOverride.kiraLocations > 0 : kiraEnabled

  return (
    <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold leading-none text-[#33475b]">{trial ? 'Estimated invoice after trial' : 'Cadance invoice'}</h2>
          <p className="mt-2 text-sm text-[#516f90]">
            {trial ? 'Nothing is due during the trial. This is the estimated monthly price afterwards.' : 'What the studio invoice shows in V1.'} Voice minutes are tracked but never charged.
          </p>
        </div>
        <p className="text-[28px] font-semibold leading-none text-[#33475b]">
          {formatMoney(preview.total, { cents: true })}
        </p>
      </div>

      <ul className="mt-5 divide-y divide-[#eaf0f6] border-y border-[#eaf0f6]">
        {preview.lines.map((line) => (
          <li key={line.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <span className="text-[#33475b]">{line.label}</span>
            <span className="font-semibold text-[#33475b]">{formatMoney(line.amount, { cents: true })}</span>
          </li>
        ))}
        {!showKira ? (
          <li className="flex items-center justify-between gap-3 py-3 text-sm text-[#516f90]">
            <span>Kira add-on (not enabled)</span>
            <span>{formatMoney(0, { cents: true })}</span>
          </li>
        ) : null}
        {preview.overageSegments <= 0 ? (
          <li className="flex items-center justify-between gap-3 py-3 text-sm text-[#516f90]">
            <span>SMS overage (none)</span>
            <span>{formatMoney(0, { cents: true })}</span>
          </li>
        ) : null}
        <li className="flex items-center justify-between gap-3 py-3 text-sm text-[#516f90]">
          <span>Voice / call minutes (tracked only)</span>
          <span>{formatMoney(0, { cents: true })}</span>
        </li>
      </ul>

      <p className="mt-4 text-xs leading-5 text-[#516f90]">
        Rates: Core {formatMoney(CORE.pricePerLocation)}/location, Kira{' '}
        {formatMoney(KIRA.pricePerLocation)}/location, SMS overage ${SMS_OVERAGE_RATE.toFixed(2)}/segment.
        {callMinutesUsed != null
          ? ` Connected call minutes this cycle: ${Number(callMinutesUsed).toLocaleString()}.`
          : ' Call-minute counters land here when metering is connected.'}{' '}
        Live checkout is off — this is a preview only.
      </p>
    </section>
  )
}
