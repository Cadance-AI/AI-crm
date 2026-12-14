export default function UsageMeter({
  title,
  used,
  limit,
  unit,
  tier,
  note,
  primaryLabel,
  onPrimary,
  primaryDisabled,
  secondaryLabel,
  onSecondary,
}) {
  const hasLimit = Number.isFinite(limit) && limit > 0
  const usedValue = Number.isFinite(used) ? used : null
  const pct = hasLimit && usedValue != null ? Math.min(100, Math.round((usedValue / limit) * 100)) : 0
  const bar = pct >= 100 ? 'bg-[#f2545b]' : pct >= 80 ? 'bg-[#ff7a59]' : 'bg-[#00bda5]'

  return (
    <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[22px] font-semibold leading-none text-[#33475b]">{title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {primaryLabel ? (
            <button
              type="button"
              onClick={onPrimary}
              disabled={primaryDisabled}
              className="h-8 rounded-full bg-[#ff7a59] px-3 text-xs font-semibold text-white hover:bg-[#ff8f73] disabled:cursor-default disabled:opacity-60"
            >
              {primaryLabel}
            </button>
          ) : null}
          {secondaryLabel ? (
            <button
              type="button"
              onClick={onSecondary}
              className="h-8 rounded-full border border-[#cbd6e2] bg-white px-3 text-xs font-medium text-[#33475b] hover:bg-[#f5f8fa]"
            >
              {secondaryLabel}
            </button>
          ) : null}
        </div>
      </div>

      {tier ? <p className="mt-5 text-sm text-[#33475b]">{tier}</p> : <div className="mt-5" />}

      <div className="mt-3 flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-[#33475b]">
            {usedValue == null ? '—' : usedValue.toLocaleString()}
            {hasLimit ? ` of ${limit.toLocaleString()}` : ''}
            {unit ? ` ${unit}` : ''} used
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#eaf0f6]">
            <div className={`h-full rounded-full ${bar}`} style={{ width: `${hasLimit ? pct : 0}%` }} />
          </div>
        </div>
        <span className="pb-0.5 text-sm font-medium text-[#33475b]">{hasLimit ? `${pct}%` : ''}</span>
      </div>

      {note ? <p className="mt-4 text-xs leading-5 text-[#516f90]">{note}</p> : null}
    </section>
  )
}
