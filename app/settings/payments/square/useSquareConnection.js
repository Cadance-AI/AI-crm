'use client'

import { useCallback, useEffect, useState } from 'react'
import api from '@/lib/api'
import { resolveLocationID } from '@/app/settings/payments/clover/useCloverConnection'

const initialState = {
  // loading | connected | disconnected | error (error = Square revoked us; reconnect)
  status: 'loading',
  configured: true,
  environment: null,
  merchantId: null,
  merchantName: null,
  squareLocationId: null,
  squareLocationName: null,
  needsLocation: false,
  connectedAt: null,
  tokenRefreshedAt: null,
  lastError: null,
  // The location's chosen processor (shared by every processor's status endpoint).
  paymentProvider: null,
}

export function useSquareConnection(locationID) {
  const [state, setState] = useState(initialState)
  const resolvedLocationID = resolveLocationID(locationID)
  const q = resolvedLocationID ? `locationID=${encodeURIComponent(resolvedLocationID)}` : ''

  const refresh = useCallback(async () => {
    if (!resolvedLocationID) {
      setState({ ...initialState, status: 'disconnected' })
      return
    }
    setState((prev) => ({ ...prev, status: 'loading' }))
    const res = await api.get(`/api/payments/square/status?${q}`)
    if (res.success && res.data) {
      const d = res.data
      setState({
        status: d.connected ? 'connected' : d.status === 'error' ? 'error' : 'disconnected',
        configured: d.configured !== false,
        environment: d.environment ?? null,
        merchantId: d.merchantId ?? null,
        merchantName: d.merchantName ?? null,
        squareLocationId: d.squareLocationId ?? null,
        squareLocationName: d.squareLocationName ?? null,
        needsLocation: Boolean(d.needsLocation),
        connectedAt: d.connectedAt ?? null,
        tokenRefreshedAt: d.tokenRefreshedAt ?? null,
        lastError: d.lastError ?? null,
        paymentProvider: d.paymentProvider ?? null,
      })
    } else {
      setState({ ...initialState, status: 'disconnected', lastError: res.error || null })
    }
  }, [resolvedLocationID, q])

  useEffect(() => { refresh() }, [refresh])

  const connect = useCallback(async () => {
    if (!resolvedLocationID) return { success: false, error: 'Select a location first.' }
    const res = await api.get(`/api/payments/square/connect?${q}`)
    if (res.success && res.data?.authorizeUrl) {
      window.location.href = res.data.authorizeUrl
      return { success: true }
    }
    return { success: false, error: res.error || 'Unable to start the Square connection.' }
  }, [resolvedLocationID, q])

  const disconnect = useCallback(async () => {
    if (!resolvedLocationID) return { success: false, error: 'Select a location first.' }
    const res = await api.post('/api/payments/square/disconnect', { locationID: resolvedLocationID })
    if (res.success) await refresh()
    return { success: res.success, error: res.error }
  }, [resolvedLocationID, refresh])

  const listLocations = useCallback(async () => {
    if (!resolvedLocationID) return { success: false, error: 'Select a location first.' }
    const res = await api.get(`/api/payments/square/locations?${q}`)
    if (res.success) return { success: true, locations: res.data?.locations || [] }
    return { success: false, error: res.error || 'Unable to load Square locations.' }
  }, [resolvedLocationID, q])

  const chooseLocation = useCallback(async (squareLocationId) => {
    if (!resolvedLocationID) return { success: false, error: 'Select a location first.' }
    const res = await api.post('/api/payments/square/location', { locationID: resolvedLocationID, squareLocationId })
    if (res.success) await refresh()
    return { success: res.success, error: res.error }
  }, [resolvedLocationID, refresh])

  return { ...state, refresh, connect, disconnect, listLocations, chooseLocation }
}
