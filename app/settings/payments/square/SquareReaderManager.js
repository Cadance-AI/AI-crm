'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/toast'
import { hasPermission } from '@/lib/permissions'
import api from '@/lib/api'
import { useSquareConnection } from './useSquareConnection'
import { resolveLocationID } from '@/app/settings/payments/clover/useCloverConnection'

const POLL_MS = 4000

/**
 * Square Terminals for one studio. Pairing runs the other way round from Stripe: Square
 * gives us a code, staff type it on the Terminal, and the row turns "Ready" by itself.
 */
export default function SquareReaderManager({ locationID }) {
  const resolved = resolveLocationID(locationID)
  const { status, squareLocationId, environment } = useSquareConnection(locationID)
  const [devices, setDevices] = useState(null)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState('')
  const toast = useToast()

  const canWrite = hasPermission('settings', 'payments', 'write')
  const canDelete = hasPermission('settings', 'payments', 'delete')
  const connected = status === 'connected' && Boolean(squareLocationId)
  const query = `locationID=${encodeURIComponent(resolved || '')}`

  const load = useCallback(async () => {
    if (!resolved || !connected) return
    const res = await api.get(`/api/payments/square/readers?all=true&${query}`)
    setDevices(res.success && Array.isArray(res.data) ? res.data : [])
  }, [resolved, connected, query])

  useEffect(() => { load() }, [load])

  // Only while a code is waiting to be typed in.
  const pairing = (devices || []).some((d) => d.status === 'pairing')
  useEffect(() => {
    if (!pairing) return
    const timer = setInterval(load, POLL_MS)
    return () => clearInterval(timer)
  }, [pairing, load])

  async function run(key, call, done, failed) {
    setBusy(key)
    const res = await call()
    setBusy('')
    if (!res.success) { toast.error({ title: failed, message: res.error }); return }
    if (done) toast.success({ title: done })
    load()
  }

  const pair = () =>
    run('pair', async () => {
      const res = await api.post('/api/payments/square/readers', { locationID: resolved, label: label.trim() || undefined })
      if (res.success) setLabel('')
      return res
    }, null, "Couldn't get a pairing code")

  const addTest = () =>
    run('test', () => api.post('/api/payments/square/readers/test', { locationID: resolved }), 'Test Terminals added', "Couldn't add test Terminals")

  const setTipping = (device) =>
    run(device._id, () => api.patch(`/api/payments/square/readers/${device._id}?${query}`, { allowTipping: device.allowTipping === false }), null, "Couldn't change tipping")

  const remove = (device) =>
    run(device._id, () => api.delete(`/api/payments/square/readers/${device._id}?${query}`), 'Terminal removed', 'Remove failed')

  const describe = (d) => {
    if (d.status === 'pairing') return 'Waiting for the code to be entered on the Terminal'
    if (d.status === 'expired') return 'The code expired before it was used. Remove this and get a new one.'
    if (d.online === undefined) return 'Paired'
    return d.online ? 'Paired · online' : 'Paired · offline'
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h3 className="text-base font-semibold text-foreground">Square Terminal</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Pair a Square Terminal so staff can take card-present payments. Get a code here, then on the Terminal choose Sign in → Use a device code.
      </p>

      {!connected && <p className="mt-4 text-sm text-muted-foreground">Connect Square and choose a Square location for this studio first.</p>}

      {connected && (
        <div className="mt-4 space-y-4">
          <div>
            <h4 className="text-sm font-medium text-foreground">Terminals</h4>
            {devices === null ? (
              <p className="mt-2 text-sm text-muted-foreground">Loading…</p>
            ) : devices.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No Terminals paired yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {devices.map((d) => (
                  <li key={d._id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{d.label}</p>
                      <p className="text-xs text-muted-foreground">{describe(d)}</p>
                    </div>
                    {d.status === 'pairing' && <span className="font-mono text-lg font-semibold tracking-widest text-foreground">{d.code}</span>}
                    {d.status === 'paired' && (
                      <>
                        <Badge variant="secondary">Ready</Badge>
                        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <input type="checkbox" checked={d.allowTipping !== false} disabled={!canWrite || busy === d._id} onChange={() => setTipping(d)} />
                          Ask for a tip
                        </label>
                      </>
                    )}
                    <Button variant="outline" size="sm" className="h-7 px-2.5 text-[11px]" disabled={!canDelete || busy === d._id} onClick={() => remove(d)}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-border p-3">
            <h4 className="text-sm font-medium text-foreground">Pair a Terminal</h4>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="square-terminal-name" className="mb-1 block text-xs text-muted-foreground">Name (optional)</label>
                <Input id="square-terminal-name" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Front desk" className="w-[200px]" />
              </div>
              <Button size="sm" disabled={!canWrite || busy === 'pair'} onClick={pair}>
                {busy === 'pair' ? 'Getting a code…' : 'Get pairing code'}
              </Button>
              {environment === 'sandbox' && (
                <Button size="sm" variant="outline" disabled={!canWrite || busy === 'test'} onClick={addTest}>
                  Add test Terminals
                </Button>
              )}
            </div>
            {environment === 'sandbox' && (
              <p className="mt-2 text-xs text-muted-foreground">Sandbox: test Terminals answer by themselves and take up to $25.</p>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
