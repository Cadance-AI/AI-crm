'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import SearchableSelect from '@/components/ui/searchable-select'
import api from '@/lib/api'
import { toast } from '@/components/ui/toast'

/**
 * Add the selected Setup records (packages, services, memberships, to-dos,
 * products, event types, templates) to one studio, e.g. when opening a new studio.
 * They stay at their current studios too. Each list's endpoint brings along what
 * its records need (a package's or membership's services, a template's products).
 *
 * `noun` = [singular, plural]. `idsKey` is the body field the endpoint reads
 * (packages use `packageIDs`, the rest `ids`). `alsoAddedLabel` heads the list of
 * records brought along; omit it for lists that bring nothing.
 */
export default function AddToStudioDialog({
  open, ids, endpoint, idsKey = 'ids', noun, description, alsoAddedLabel, onClose, onDone,
}) {
  const [studios, setStudios] = useState([])
  const [studioID, setStudioID] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!open) return
    setStudioID('')
    setResult(null)
    api.get('/api/location?limit=100').then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setStudios(res.data.map((l) => ({ value: String(l._id), label: l.name })))
      }
    })
  }, [open])

  const [singular, plural] = noun
  const count = ids.length
  const Plural = plural.charAt(0).toUpperCase() + plural.slice(1)

  async function handleAdd() {
    setSaving(true)
    try {
      const res = await api.post(endpoint, { [idsKey]: ids, locationID: studioID })
      if (!res.success) {
        toast.error(`${Plural} not added`, { description: res.error })
        return
      }
      // The packages endpoint predates the shared one and names two fields differently.
      const d = res.data
      setResult({
        studio: d.studio,
        added: d.added || [],
        alreadyThere: d.alreadyThere || [],
        skipped: (d.skipped || []).map((s) => `${s.name ?? s.packageName}: ${s.reason}`),
        alsoAdded: d.alsoAdded || d.servicesAdded || [],
      })
      onDone?.()
    } catch {
      toast.error(`${Plural} not added`, { description: 'Check your connection and try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md">
      <DialogContent onClose={onClose}>
        <DialogHeader>
          <DialogTitle>{result ? `Added to ${result.studio}` : `Add ${count} ${count === 1 ? singular : plural} to a studio`}</DialogTitle>
          {!result && (
            <DialogDescription>
              {description || `The ${plural} stay at their current studios too.`}
            </DialogDescription>
          )}
        </DialogHeader>

        {!result ? (
          <div className="flex flex-col gap-2 py-4">
            <label className="text-[12px] font-semibold text-foreground">Studio</label>
            <SearchableSelect value={studioID} onChange={setStudioID} options={studios} placeholder="Select studio…" />
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-4 text-sm">
            <ResultGroup title={`Added (${result.added.length})`} items={result.added} />
            <ResultGroup title={`Already at ${result.studio} (${result.alreadyThere.length})`} items={result.alreadyThere} muted />
            <ResultGroup title={`Not added (${result.skipped.length})`} items={result.skipped} tone="text-destructive" />
            {alsoAddedLabel && (
              <ResultGroup
                title={`${alsoAddedLabel} now offered at ${result.studio} (${result.alsoAdded.length})`}
                items={result.alsoAdded}
                muted
              />
            )}
          </div>
        )}

        <DialogFooter>
          {result ? (
            <Button className="bg-brand hover:bg-brand-dark text-brand-foreground" onClick={onClose}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button
                className="bg-brand hover:bg-brand-dark text-brand-foreground"
                onClick={handleAdd}
                disabled={!studioID || saving}
              >
                {saving ? 'Adding…' : 'Add to studio'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ResultGroup({ title, items, muted, tone }) {
  if (!items.length) return null
  return (
    <div>
      <p className={['font-semibold', tone || 'text-foreground'].join(' ')}>{title}</p>
      <ul className={['mt-1 list-disc pl-5', muted ? 'text-muted-foreground' : 'text-foreground'].join(' ')}>
        {items.map((t, i) => <li key={`${t}-${i}`}>{t}</li>)}
      </ul>
    </div>
  )
}

/**
 * The "Add N to studio" button for a Setup list: shows while rows are selected and
 * opens AddToStudioDialog. Keeps its own copy of the ids, since the list reload
 * after adding clears the selection. Takes the dialog's props (minus open/ids).
 */
export function AddToStudioButton({ selectedIds, ...dialogProps }) {
  const [open, setOpen] = useState(false)
  const [ids, setIds] = useState([])
  return (
    <>
      {selectedIds.length > 0 && (
        <Button
          variant="outline"
          className="h-9 px-4 rounded-lg text-sm font-medium shrink-0"
          onClick={() => { setIds(selectedIds); setOpen(true) }}
        >
          Add {selectedIds.length} to studio
        </Button>
      )}
      <AddToStudioDialog {...dialogProps} open={open} ids={ids} onClose={() => setOpen(false)} />
    </>
  )
}
