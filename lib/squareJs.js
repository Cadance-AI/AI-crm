'use client'

// Square's Web Payments SDK must be loaded from Square's own domain (as with Stripe.js),
// so it is injected once, when a card or bank form is first needed. Sandbox and production
// are separate scripts.
const SCRIPTS = {
  production: 'https://web.squarecdn.com/v1/square.js',
  sandbox: 'https://sandbox.web.squarecdn.com/v1/square.js',
}

let loading = null

function loadSquareJs(environment) {
  if (typeof window === 'undefined') return Promise.reject(new Error("Square's form needs a browser"))
  if (window.Square) return Promise.resolve(window.Square)
  if (loading) return loading

  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      loading = null // let a later attempt try again (e.g. after a network blip)
      script.remove()
      reject(new Error("Couldn't load Square's secure form. Check your connection and try again."))
    }
    script.src = SCRIPTS[environment] || SCRIPTS.sandbox
    script.async = true
    script.addEventListener('load', () => (window.Square ? resolve(window.Square) : fail()))
    script.addEventListener('error', fail)
    document.head.appendChild(script)
  })
  return loading
}

/** Square's forms for one studio: `.card()` and `.ach()`. */
export async function getSquarePayments({ applicationId, squareLocationId, environment }) {
  const Square = await loadSquareJs(environment)
  return Square.payments(applicationId, squareLocationId)
}

/** The one-time token from a tokenize() result, or an error staff or a customer can read. */
export function tokenOrThrow(result, fallback = 'Check the details and try again.') {
  if (result?.status === 'OK' && result.token) return result.token
  throw new Error(result?.errors?.[0]?.message || fallback)
}
