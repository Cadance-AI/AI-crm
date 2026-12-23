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
  stats = [],
}) {
  const hasLimit = Number.isFinite(limit) && limit > 0
  const usedValue = Number.isFinite(used) ? used : null
  const pct = hasLimit && usedValue != null ? Math.min(100, Math.round((usedValue / limit) * 100)) : 0
  const bar = pct >= 100 ? 'bg-[#f2545b]' : pct >= 80 ? 'bg-primary' : 'bg-[#00bda5]'

  return (
    <section className="rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#33475b]">{title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {primaryLabel ? (
            <button
              type="button"
              onClick={onPrimary}
              disabled={primaryDisabled}
              className="h-8 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-default disabled:opacity-60"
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

      {tier ? <p className="mt-1 text-sm text-[#516f90]">{tier}</p> : null}

      <div className="mt-4 flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-[#516f90]">
            <span className="text-[22px] font-semibold leading-none tabular-nums text-[#33475b]">
              {usedValue == null ? '—' : usedValue.toLocaleString()}
            </span>
            {hasLimit ? ` of ${limit.toLocaleString()}` : ''}
            {unit ? ` ${unit}` : ''} used
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#eaf0f6]">
            <div className={`h-full rounded-full ${bar}`} style={{ width: `${hasLimit ? pct : 0}%` }} />
          </div>
        </div>
        <span className="pb-0.5 text-sm font-medium text-[#33475b]">{hasLimit ? `${pct}%` : ''}</span>
      </div>

      {stats.length ? (
        <dl className="mt-4 grid grid-cols-3 gap-3">
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0 rounded-md border border-[#e5e8eb] px-3 py-2">
              <dt className="text-xs text-[#516f90]">{stat.label}</dt>
              <dd className="mt-1 text-sm font-semibold text-[#33475b]">{stat.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {note ? <p className="mt-4 text-xs leading-5 text-[#516f90]">{note}</p> : null}
    </section>
  )
}
