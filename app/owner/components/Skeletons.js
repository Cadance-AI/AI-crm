'use client'

export const ownerCardClass =
  'rounded-[20px] border-2 border-border bg-card p-5 text-card-foreground shadow-sm transition-[box-shadow,border-color] duration-200 hover:border-[color-mix(in_srgb,var(--studio-primary)_28%,hsl(var(--border)))] hover:shadow-md'

export function Bone({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} />
}

export function HeadingSkeleton() {
  return (
    <div className="space-y-2">
      <Bone className="h-3 w-28" />
      <Bone className="h-7 w-48" />
      <Bone className="h-4 w-full max-w-lg" />
    </div>
  )
}

export function StatSkeleton() {
  return (
    <div className="rounded-[20px] border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2.5">
        <Bone className="h-[34px] w-[34px] rounded-[10px]" />
        <Bone className="h-3 w-20" />
      </div>
      <Bone className="my-3 h-8 w-16" />
      <Bone className="h-5 w-28 rounded-full" />
    </div>
  )
}

export function ChartSkeleton({ className = '' }) {
  return (
    <div className={`${ownerCardClass} ${className}`}>
      <Bone className="h-4 w-32" />
      <Bone className="mt-5 h-[220px] w-full rounded-xl" />
    </div>
  )
}

export function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <HeadingSkeleton />
      <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <StatSkeleton key={i} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <ChartSkeleton />
    </div>
  )
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="overflow-hidden rounded-[20px] border-2 border-border bg-card shadow-sm">
      <div className="border-b border-border bg-muted/50 px-5 py-3">
        <Bone className="h-3 w-40" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border/70 px-5 py-4 last:border-0">
          <div className="flex-1 space-y-2">
            <Bone className="h-4 w-40" />
            <Bone className="h-3 w-52" />
          </div>
          <Bone className="h-6 w-16 rounded-full" />
          <Bone className="h-4 w-10" />
          <Bone className="h-4 w-20" />
        </div>
      ))}
    </div>
  )
}

export function StudioDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Bone className="h-4 w-24" />
      <HeadingSkeleton />
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className={`${ownerCardClass} space-y-4`}>
          <Bone className="h-4 w-32" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Bone key={i} className="h-11 w-full rounded-xl" />
          ))}
        </div>
        <div className={`${ownerCardClass} space-y-3`}>
          <Bone className="h-4 w-36" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Bone key={i} className="h-5 w-full" />
          ))}
        </div>
      </div>
    </div>
  )
}

export function AuditTableSkeleton({ rows = 8 }) {
  return (
    <div className="overflow-hidden rounded-[20px] border-2 border-border bg-card shadow-sm">
      <div className="flex gap-4 border-b border-border bg-muted/50 px-4 py-3">
        <Bone className="h-3 w-24" />
        <Bone className="h-3 w-16" />
        <Bone className="h-3 w-28" />
        <Bone className="h-3 w-32" />
        <Bone className="ml-auto h-3 w-16" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border/70 px-4 py-4 last:border-0">
          <Bone className="h-4 w-28" />
          <Bone className="h-4 w-14" />
          <div className="w-36 space-y-2">
            <Bone className="h-4 w-28" />
            <Bone className="h-3 w-20" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <Bone className="h-4 w-3/4" />
            <Bone className="h-3 w-1/2" />
          </div>
          <Bone className="h-4 w-24" />
        </div>
      ))}
      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
        <Bone className="h-4 w-32" />
        <div className="flex gap-2">
          <Bone className="h-8 w-16 rounded-lg" />
          <Bone className="h-8 w-8 rounded-lg" />
          <Bone className="h-8 w-8 rounded-lg" />
          <Bone className="h-8 w-16 rounded-lg" />
        </div>
      </div>
    </div>
  )
}

export function CatalogSkeleton() {
  return (
    <div className="space-y-6">
      <HeadingSkeleton />
      <div className="grid gap-6 md:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  )
}
