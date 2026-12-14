'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { loadEntitlements, loadPlans } from '@/lib/billing'
import { isAuthenticated } from '@/lib/auth'

const BillingContext = createContext(null)

export function BillingProvider({ children }) {
  const [entitlements, setEntitlements] = useState(null)
  const [plans, setPlans] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!isAuthenticated()) {
      setLoading(false)
      return
    }
    const [entRes, planRes] = await Promise.all([loadEntitlements(), loadPlans()])
    if (entRes.success) {
      setEntitlements(entRes.data)
      setError(null)
    } else {
      setError({
        message: entRes.error || 'Plan details could not be loaded.',
        requestId: entRes.requestId || entRes.errorData?.requestId || null,
      })
    }
    if (planRes.success) setPlans(planRes.data?.plans || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refresh])

  const value = useMemo(
    () => ({ entitlements, plans, error, loading, refresh }),
    [entitlements, plans, error, loading, refresh],
  )

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>
}

export function useBilling() {
  return useContext(BillingContext) || { entitlements: null, plans: [], error: null, loading: false, refresh: async () => {} }
}
