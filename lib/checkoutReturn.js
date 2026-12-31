const KEY = 'cadance_checkout_return'
const BILLING_PATH = '/settings/billing'
const UPGRADE_PATH = '/upgrade'
const MAX_AGE_MS = 30 * 60 * 1000

/** Rebuilds a Stripe return link from known fields only, so it can never point elsewhere. */
export function checkoutReturnPath(pathname, search) {
  const params = new URLSearchParams(search || '')
  const checkout = params.get('checkout')
  const next = new URLSearchParams()
  if (pathname === UPGRADE_PATH) {
    if (checkout === 'upgrade') {
      const sessionId = params.get('session_id') || ''
      if (!/^[A-Za-z0-9_]{1,255}$/.test(sessionId)) return null
      next.set('checkout', checkout)
      next.set('session_id', sessionId)
    } else if (checkout === 'upgrade_cancel') {
      next.set('checkout', checkout)
    } else {
      return null
    }
    return `${UPGRADE_PATH}?${next.toString()}`
  }
  if (pathname !== BILLING_PATH) return null
  if (checkout === 'success' || checkout === 'card') {
    const sessionId = params.get('session_id') || ''
    if (!/^[A-Za-z0-9_]{1,255}$/.test(sessionId)) return null
    next.set('checkout', checkout)
    next.set('session_id', sessionId)
  } else if (checkout === 'cancel' || checkout === 'card_cancel') {
    next.set('checkout', checkout)
  } else {
    return null
  }
  return `${BILLING_PATH}?${next.toString()}`
}

export function rememberCheckoutReturn() {
  if (typeof window === 'undefined') return
  const path = checkoutReturnPath(window.location.pathname, window.location.search)
  if (!path) return
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }))
  } catch {
    // Storage can be unavailable. The webhook still records the payment.
  }
}

export function takeCheckoutReturn() {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw)
    if (!saved?.path || Date.now() - Number(saved.at || 0) > MAX_AGE_MS) return null
    const [pathname, search] = String(saved.path).split('?')
    return checkoutReturnPath(pathname, search)
  } catch {
    return null
  }
}
