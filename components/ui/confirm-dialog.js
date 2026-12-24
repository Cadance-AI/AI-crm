'use client'

import { AlertTriangle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/**
 * In-app replacement for window.confirm().
 *
 *   <ConfirmDialog
 *     open={!!pending}
 *     title="Move this class?"
 *     description="Only this session changes teacher."
 *     warnings={["Yolanda already has an appointment at that time."]}
 *     confirmLabel="Move"
 *     onConfirm={...}
 *     onCancel={...}
 *   />
 *
 * `warnings` render as a highlighted list under the description; `tone="destructive"`
 * makes the confirm button red for deletions.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  warnings = [],
  confirmLabel = 'Confirm',
  busyLabel = 'Working…',
  cancelLabel = 'Cancel',
  tone = 'default',
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Dialog open={open} onClose={busy ? undefined : onCancel} maxWidth="sm">
      <DialogContent className="space-y-4" aria-busy={busy || undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        {warnings.length > 0 && (
          <ul className="space-y-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2.5">
            {warnings.map((w) => (
              <li key={w} className="flex items-start gap-2 text-[13px] leading-relaxed text-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        )}

        {busy ? (
          <p className="flex items-center gap-2 rounded-md bg-[#f5f8fa] px-3 py-2 text-sm text-[#33475b]" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-[#0091ae]" aria-hidden />
            {busyLabel}
          </p>
        ) : null}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === 'destructive' ? 'destructive' : 'default'}
            onClick={busy ? undefined : onConfirm}
            disabled={busy}
            autoFocus
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                {busyLabel}
              </>
            ) : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
