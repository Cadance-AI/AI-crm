'use client'

// Stripe.js must be loaded from js.stripe.com (PCI rules forbid bundling or self-hosting
// it), so it is injected once on demand rather than installed as a package. Only the
// manual card entry form needs it.
const STRIPE_JS_URL = 'https://js.stripe.com/v3/'

let loading = null

export function loadStripeJs() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Stripe.js needs a browser'))
  if (window.Stripe) return Promise.resolve(window.Stripe)
  if (loading) return loading

  loading = new Promise((resolve, reject) => {
    const fail = () => {
      loading = null // let a later attempt try again (e.g. after a network blip)
      reject(new Error("Couldn't load Stripe's card form — check your connection and try again."))
    }
    let script = document.querySelector(`script[src="${STRIPE_JS_URL}"]`)
    if (!script) {
      script = document.createElement('script')
      script.src = STRIPE_JS_URL
      script.async = true
      document.head.appendChild(script)
    }
    script.addEventListener('load', () => (window.Stripe ? resolve(window.Stripe) : fail()))
    script.addEventListener('error', fail)
  })
  return loading
}

// One Stripe instance per publishable key + connected account. Stripe warns against
// creating a new instance on every render.
const instances = new Map()

export async function getStripeInstance(publishableKey, stripeAccountId) {
  const key = `${publishableKey}|${stripeAccountId || ''}`
  if (!instances.has(key)) {
    const Stripe = await loadStripeJs()
    instances.set(key, Stripe(publishableKey, stripeAccountId ? { stripeAccount: stripeAccountId } : undefined))
  }
  return instances.get(key)
}
