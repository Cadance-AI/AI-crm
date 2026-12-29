import { describe, it, expect, vi, beforeEach } from 'vitest'

// Fresh module per test: the loader caches its promise and instances at module level.
async function load() {
  vi.resetModules()
  return import('../stripeJs')
}

describe('loadStripeJs', () => {
  beforeEach(() => {
    delete window.Stripe
    document.head.querySelectorAll('script').forEach((s) => s.remove())
  })

  it('injects Stripe.js from js.stripe.com once, however many callers ask', async () => {
    const { loadStripeJs } = await load()
    const a = loadStripeJs()
    const b = loadStripeJs()
    const scripts = document.head.querySelectorAll('script[src="https://js.stripe.com/v3/"]')
    expect(scripts).toHaveLength(1)

    window.Stripe = vi.fn()
    scripts[0].dispatchEvent(new Event('load'))
    await expect(a).resolves.toBe(window.Stripe)
    await expect(b).resolves.toBe(window.Stripe)
  })

  it('fails clearly when the script cannot load, and lets a later attempt retry', async () => {
    const { loadStripeJs } = await load()
    const first = loadStripeJs()
    document.head.querySelector('script').dispatchEvent(new Event('error'))
    await expect(first).rejects.toThrow(/Couldn't load Stripe's card form/)

    document.head.querySelectorAll('script').forEach((s) => s.remove())
    const second = loadStripeJs()
    expect(second).not.toBe(first)
    window.Stripe = vi.fn()
    document.head.querySelector('script').dispatchEvent(new Event('load'))
    await expect(second).resolves.toBe(window.Stripe)
  })

  it('reuses one Stripe instance per key + connected account', async () => {
    window.Stripe = vi.fn((key, opts) => ({ key, opts }))
    const { getStripeInstance } = await load()

    const a = await getStripeInstance('pk_1', 'acct_1')
    const b = await getStripeInstance('pk_1', 'acct_1')
    const c = await getStripeInstance('pk_1', 'acct_2')

    expect(a).toBe(b)
    expect(c).not.toBe(a)
    expect(window.Stripe).toHaveBeenCalledTimes(2)
    expect(window.Stripe).toHaveBeenCalledWith('pk_1', { stripeAccount: 'acct_1' })
  })
})
