'use client'

import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const TONES = {
  error: { icon: AlertCircle, box: 'border-destructive/30 bg-destructive/10', ink: 'text-destructive', role: 'alert' },
  success: { icon: CheckCircle2, box: 'border-emerald-600/30 bg-emerald-500/10', ink: 'text-emerald-700 dark:text-emerald-400', role: 'status' },
  info: { icon: Info, box: 'border-border bg-muted', ink: 'text-muted-foreground', role: 'status' },
}

export function TrialNotice({ tone = 'info', title, children, action, onDismiss, className }) {
  const style = TONES[tone] || TONES.info
  const Icon = style.icon
  return (
    <div role={style.role} className={cn('flex items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm', style.box, className)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.ink)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold text-foreground">{title}</p> : null}
        {children ? <p className={cn(title ? 'mt-0.5 text-muted-foreground' : 'text-foreground')}>{children}</p> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
      {onDismiss ? (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded p-0.5 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}

export function TrialErrorState({ title, message, onRetry, retrying = false, children }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-12 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-destructive/10">
        <AlertCircle className="h-5 w-5 text-destructive" aria-hidden />
      </span>
      <p className="text-base font-semibold text-foreground">{title}</p>
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
      {onRetry ? <Button variant="outline" onClick={onRetry} disabled={retrying}>{retrying ? 'Trying again…' : 'Try again'}</Button> : null}
      {children}
    </div>
  )
}

export function Bone({ className }) {
  return <div className={cn('animate-pulse rounded-md bg-muted-foreground/10 motion-reduce:animate-none', className)} />
}

export function PlanSkeleton() {
  return (
    <div role="status" aria-label="Loading plans" className="mx-auto w-full max-w-4xl py-6">
      <div className="mb-8 flex flex-col items-center gap-3">
        <Bone className="h-7 w-56" />
        <Bone className="h-4 w-80 max-w-full" />
      </div>
      <Bone className="mx-auto mb-4 h-4 w-48" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((key) => (
          <div key={key} className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <Bone className="h-5 w-32" />
            <Bone className="h-9 w-44" />
            <Bone className="h-4 w-28" />
            <div className="space-y-2.5 pt-2">
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-5/6" />
              <Bone className="h-4 w-4/6" />
            </div>
            <Bone className="h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function MeterSkeleton() {
  return (
    <div role="status" aria-label="Loading demo usage" className="grid gap-3 sm:grid-cols-2">
      {[0, 1].map((key) => (
        <div key={key} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex justify-between"><Bone className="h-4 w-24" /><Bone className="h-4 w-20" /></div>
          <Bone className="h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function DemoSkeleton() {
  return (
    <div role="status" aria-label="Loading Try Kira" className="space-y-4">
      <MeterSkeleton />
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((key) => (
          <div key={key} className="flex h-[560px] max-h-[75vh] min-h-[420px] flex-col rounded-2xl border border-border bg-card">
            <div className="space-y-2 border-b border-border p-4"><Bone className="h-4 w-24" /><Bone className="h-3 w-48" /></div>
            <div className="flex-1 space-y-4 p-4">
              <Bone className="ml-auto h-10 w-2/3 rounded-2xl" />
              <Bone className="h-16 w-3/4 rounded-2xl" />
              <Bone className="ml-auto h-10 w-1/2 rounded-2xl" />
            </div>
            <div className="border-t border-border p-3"><Bone className="h-10 w-full" /></div>
          </div>
        ))}
      </div>
    </div>
  )
}
