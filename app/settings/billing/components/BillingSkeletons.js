const cardClass = 'min-w-0 rounded-lg border border-[#e5e8eb] bg-white p-5 shadow-sm'

export function Bone({ className = '' }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-[#eaf0f6] motion-reduce:animate-none ${className}`} />
}

/** Announces one loading message to screen readers while the bones are shown. */
function Loading({ label, className = '', children }) {
  return (
    <div role="status" aria-label={label} className={className}>
      {children}
    </div>
  )
}

const list = (count) => Array.from({ length: count }, (_, index) => index)

/** Same shape as the three overview figures. */
export function FiguresSkeleton() {
  return (
    <Loading label="Loading billing details" className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
      {list(3).map((column) => (
        <div key={column}>
          <Bone className="h-4 w-28" />
          <Bone className="mt-3 h-7 w-36" />
          <div className="mt-4 border-t border-[#eaf0f6]">
            {list(3).map((row) => (
              <div key={row} className="flex justify-between gap-4 border-b border-[#eaf0f6] py-2.5 last:border-0">
                <Bone className="h-4 w-24" />
                <Bone className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Loading>
  )
}

export function MeterSkeleton({ label = 'Loading usage' }) {
  return (
    <Loading label={label} className={cardClass}>
      <Bone className="h-5 w-36" />
      <Bone className="mt-3 h-4 w-64 max-w-full" />
      <Bone className="mt-5 h-6 w-40" />
      <Bone className="mt-3 h-2 w-full rounded-full" />
      <div className="mt-4 grid grid-cols-3 gap-3">
        {list(3).map((item) => (
          <Bone key={item} className="h-14 rounded-md" />
        ))}
      </div>
      <Bone className="mt-4 h-3 w-3/4" />
    </Loading>
  )
}

export function CardSkeleton({ label, className = 'h-40' }) {
  return (
    <Loading label={label} className={cardClass}>
      <Bone className="h-5 w-40" />
      <Bone className={`mt-4 w-full rounded-md ${className}`} />
    </Loading>
  )
}

export function LocationCardsSkeleton() {
  return (
    <Loading label="Loading locations" className={cardClass}>
      <Bone className="h-5 w-48" />
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list(3).map((item) => (
          <div key={item} className="rounded-md border border-[#e5e8eb] p-3">
            <Bone className="h-4 w-32" />
            <div className="mt-3 flex justify-between">
              <Bone className="h-5 w-20 rounded-full" />
              <Bone className="h-5 w-16" />
            </div>
            <Bone className="mt-3 h-3 w-28" />
          </div>
        ))}
      </div>
    </Loading>
  )
}

export function StatsSkeleton({ count = 4 }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {list(count).map((item) => (
        <div key={item} className="rounded-md border border-[#e5e8eb] px-3 py-2">
          <Bone className="h-3 w-20" />
          <Bone className="mt-2 h-6 w-16" />
        </div>
      ))}
    </div>
  )
}

export function TableSkeleton({ label, rows = 4, columns = 6 }) {
  return (
    <Loading label={label} className="mt-4 overflow-hidden rounded-md border border-[#e5e8eb]">
      <div className="border-b border-[#e5e8eb] bg-[#f5f8fa] px-3 py-3">
        <Bone className="h-3 w-40 bg-[#dfe7ef]" />
      </div>
      {list(rows).map((row) => (
        <div key={row} className="flex gap-6 border-b border-[#e5e8eb] px-3 py-3.5 last:border-0">
          {list(columns).map((column) => (
            <Bone key={column} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </Loading>
  )
}

export function UsageSkeleton() {
  return (
    <section className={cardClass}>
      <Bone className="h-5 w-48" />
      <Bone className="mb-4 mt-3 h-4 w-96 max-w-full" />
      <StatsSkeleton count={8} />
      <Bone className="mt-4 h-48 w-full rounded-md" />
      <TableSkeleton label="Loading usage" />
    </section>
  )
}

export function InvoiceTotalSkeleton() {
  return (
    <Loading label="Loading invoices" className="mt-4">
      <Bone className="h-7 w-36" />
      <Bone className="mt-3 h-4 w-56 max-w-full" />
      <Bone className="mt-2 h-4 w-40" />
    </Loading>
  )
}
