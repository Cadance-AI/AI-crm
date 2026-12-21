'use client'

import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/toast'
import { hasPermission } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'
import { useSquareConnection } from './useSquareConnection'

/**
 * Connect a studio location to its Square seller account and choose which Square
 * location it takes payments at. Square takes card payments by payment link; readers,
 * saved cards and ACH are not available on Square yet.
 */
export default function SquareConnectionCard({ locationID }) {
  const {
    status, configured, environment, merchantId, merchantName, squareLocationId, squareLocationName,
    needsLocation, connectedAt, lastError, connect, disconnect, listLocations, chooseLocation,
  } = useSquareConnection(locationID)
  const [busy, setBusy] = useState('')
  const [locations, setLocations] = useState(null)
  const [locationsError, setLocationsError] = useState(null)
  const [picked, setPicked] = useState('')
  const toast = useToast()

  const canWrite = hasPermission('settings', 'payments', 'write')
  const canDelete = hasPermission('settings', 'payments', 'delete')
  const connected = status === 'connected'

  // Load the seller's Square locations whenever a connected account has no location yet,
  // or when staff open the picker to change it.
  const [changing, setChanging] = useState(false)
  const showPicker = connected && (needsLocation || changing)

  useEffect(() => {
    if (!showPicker) return
    let cancelled = false
    setLocations(null)
    setLocationsError(null)
    listLocations().then((res) => {
      if (cancelled) return
      if (res.success) {
        setLocations(res.locations)
        setPicked(squareLocationId || res.locations.find((l) => l.status === 'ACTIVE')?.id || '')
      } else {
        setLocationsError(res.error)
      }
    })
    return () => { cancelled = true }
  }, [showPicker, listLocations, squareLocationId])

  async function handleConnect() {
    setBusy('connect')
    const res = await connect()
    if (!res.success) { setBusy(''); toast.error({ title: 'Connect failed', message: res.error }) }
  }

  async function handleDisconnect() {
    setBusy('disconnect')
    const res = await disconnect()
    setBusy('')
    if (res.success) toast.success({ title: 'Square disconnected', message: 'This location is no longer connected to Square.' })
    else toast.error({ title: 'Disconnect failed', message: res.error })
  }

  async function handleSaveLocation() {
    if (!picked) return
    setBusy('location')
    const res = await chooseLocation(picked)
    setBusy('')
    if (res.success) {
      setChanging(false)
      toast.success({ title: 'Square location saved', message: 'Payments for this studio location will go to that Square location.' })
    } else {
      toast.error({ title: 'Could not save location', message: res.error })
    }
  }

  const activeLocations = (locations || []).filter((l) => l.status === 'ACTIVE')

  return (
    <article className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-foreground">Square</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Accept card payments into this studio&apos;s own Square account by payment link. Card readers, saved cards and ACH aren&apos;t available on Square yet.
          </p>
        </div>
        {status === 'connected' && (
          <Badge className={needsLocation ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'}>
            {needsLocation ? 'Choose a location' : 'Connected'}
          </Badge>
        )}
        {status === 'error' && <Badge className="bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400">Reconnect needed</Badge>}
        {status === 'disconnected' && <Badge variant="secondary">Not Connected</Badge>}
      </div>

      {!configured && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
          Square is not configured on the server. Set SQUARE_APPLICATION_ID, SQUARE_APPLICATION_SECRET and SQUARE_OAUTH_CALLBACK_URL.
        </p>
      )}

      {(connected || status === 'error') && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-muted-foreground">Business</dt><dd className="font-medium text-foreground">{merchantName || '—'}</dd></div>
          <div><dt className="text-muted-foreground">Merchant ID</dt><dd className="font-mono text-xs text-foreground">{merchantId || '—'}</dd></div>
          <div><dt className="text-muted-foreground">Square location</dt><dd className="font-medium text-foreground">{squareLocationName || 'not chosen'}</dd></div>
          <div><dt className="text-muted-foreground">Connected</dt><dd className="font-medium text-foreground">{connectedAt ? formatDate(connectedAt) : '—'}</dd></div>
          {environment === 'sandbox' && (
            <div className="col-span-2"><dd className="text-xs text-amber-700 dark:text-amber-400">Sandbox mode — no real money moves.</dd></div>
          )}
        </dl>
      )}

      {lastError && status !== 'connected' && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">{lastError}</p>
      )}

      {showPicker && (
        <div className="mt-5 rounded-xl border border-border p-4">
          <p className="text-sm font-medium text-foreground">Which Square location should this studio location use?</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Payments and payouts are recorded against this Square location.</p>
          {locationsError && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{locationsError}</p>}
          {!locations && !locationsError && <p className="mt-3 text-sm text-muted-foreground">Loading Square locations…</p>}
          {locations && activeLocations.length === 0 && (
            <p className="mt-3 text-sm text-muted-foreground">This Square account has no active locations. Add one in the Square Dashboard, then come back.</p>
          )}
          {activeLocations.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="relative w-full max-w-xs">
                <select
                  value={picked}
                  onChange={(e) => setPicked(e.target.value)}
                  disabled={!canWrite}
                  className="h-9 w-full appearance-none rounded-lg border border-border bg-background px-3 pr-8 text-sm outline-none focus:border-primary"
                >
                  {activeLocations.map((l) => (
                    <option key={l.id} value={l.id}>{l.address ? `${l.name} — ${l.address}` : l.name}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
              <Button onClick={handleSaveLocation} disabled={!canWrite || !picked || busy === 'location'}>
                {busy === 'location' ? 'Saving…' : 'Save location'}
              </Button>
              {changing && !needsLocation && (
                <Button variant="outline" onClick={() => setChanging(false)}>Cancel</Button>
              )}
            </div>
          )}
        </div>
      )}

      {configured && (
        <div className="mt-5 flex flex-wrap gap-3">
          {status === 'disconnected' && (
            <Button onClick={handleConnect} disabled={!canWrite || busy === 'connect'}>
              {busy === 'connect' ? 'Connecting…' : 'Connect Square'}
            </Button>
          )}
          {(connected || status === 'error') && (
            <>
              <Button onClick={handleConnect} disabled={!canWrite || busy === 'connect'}>
                {busy === 'connect' ? 'Connecting…' : 'Reconnect'}
              </Button>
              {connected && !needsLocation && !changing && (
                <Button variant="outline" onClick={() => setChanging(true)} disabled={!canWrite}>Change location</Button>
              )}
              <Button variant="outline" onClick={handleDisconnect} disabled={!canDelete || busy === 'disconnect'}>
                {busy === 'disconnect' ? 'Disconnecting…' : 'Disconnect'}
              </Button>
            </>
          )}
        </div>
      )}
    </article>
  )
}
