'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { Check, Landmark, Loader2, Lock } from 'lucide-react'
import { getSquarePayments, tokenOrThrow } from '@/lib/squareJs'

/**
 * Where a customer pays from their bank account through Square, whose own checkout page
 * takes cards only. They sign in to their bank in Square's window; we only ever receive a
 * one-time token. Colours are fixed for the same reason as on /pay/[token].
 */
const BRAND = 'hsl(330 74% 45%)'
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

const UNFINISHED = 'Your bank sign-in did not finish, so nothing was charged. Please try again.'

const money = (amount) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount) || 0)

const DONE = {
  processing: { title: 'Your bank payment is on its way', body: 'Bank payments take a few business days to clear. There is nothing more to do, and you can close this page.' },
  paid: { title: 'This has been paid', body: 'Thank you. There is nothing left to pay, and you can close this page.' },
  closed: { title: 'This payment page has closed', body: 'It was not paid here. Ask the studio to send you a new one.' },
}

export default function BankPaymentPage() {
  const { token } = useParams()
  const url = `${API_BASE}/api/payments/square/bank/${encodeURIComponent(token)}`
  const [page, setPage] = useState(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const achRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    fetch(url)
      .then((res) => res.json())
      .then((body) => { if (!cancelled) setPage(body?.success ? body.data : { state: 'closed' }) })
      .catch(() => { if (!cancelled) setPage({ state: 'closed' }) })
    return () => { cancelled = true }
  }, [url])

  const charge = useCallback(async (sourceId) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceId }) })
    const body = await res.json().catch(() => null)
    if (!body?.success) throw new Error(body?.message || 'The bank payment could not be started. Please try again.')
    setPage((prev) => ({ ...prev, state: body.data.state }))
  }, [url])

  async function pay(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (!achRef.current) {
        const payments = await getSquarePayments(page)
        achRef.current = await payments.ach()
      }
      // Square hands the token over in an event once the customer finishes at their bank;
      // some versions also return it from tokenize(). Whichever comes first is used, once.
      const ach = achRef.current
      const sourceId = await new Promise((resolve, reject) => {
        const settle = (result) => { try { resolve(tokenOrThrow(result, UNFINISHED)) } catch (err) { reject(err) } }
        ach.addEventListener('ontokenization', (event) => {
          if (event.detail?.error) reject(new Error(UNFINISHED))
          else settle(event.detail?.tokenResult)
        }, { once: true })
        ach
          .tokenize({ accountHolderName: name.trim(), intent: 'CHARGE', amount: Number(page.amount).toFixed(2), currency: 'USD' })
          .then((result) => { if (result) settle(result) })
          .catch(reject)
      })
      await charge(sourceId)
    } catch (err) {
      // A token is single-use, so the next try starts from a fresh form.
      await achRef.current?.destroy?.()
      achRef.current = null
      setError(err.message)
    }
    setBusy(false)
  }

  const done = page && DONE[page.state]

  return (
    <div style={{ colorScheme: 'light' }} className="flex min-h-screen justify-center bg-muted/40 px-4 py-10 sm:py-16">
      <main className="w-full max-w-[26rem]">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          {!page && <Loader2 aria-label="Loading" className="mx-auto h-5 w-5 motion-safe:animate-spin" />}

          {done && (
            <div className="text-center" role="status">
              {page.state !== 'closed' && <Check aria-hidden="true" className="mx-auto h-6 w-6 text-emerald-600" />}
              <h1 className="mt-3 text-lg font-semibold text-foreground">{done.title}</h1>
              <p className="mx-auto mt-1.5 max-w-[34ch] text-[13px] leading-relaxed text-muted-foreground">{done.body}</p>
              {page.amount > 0 && <p className="mt-4 text-[13px] text-muted-foreground">{money(page.amount)} · {page.description}</p>}
            </div>
          )}

          {page?.state === 'open' && (
            <form onSubmit={pay}>
              <p className="text-[14px] font-semibold text-foreground">{page.studioName}</p>
              <p className="mt-6 text-[13px] font-medium text-muted-foreground">Amount due</p>
              <p className="mt-1 text-[2.75rem] font-semibold leading-none tracking-tight text-foreground tabular-nums">{money(page.amount)}</p>
              <p className="mt-3 text-[14px] text-muted-foreground">{page.description}</p>

              <label htmlFor="holder" className="mt-6 block text-[13px] font-medium text-foreground">Name on the bank account</label>
              <input
                id="holder"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-border bg-background px-3 text-[15px]"
              />

              {error && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 px-3 py-2.5 text-[13px] text-destructive">{error}</p>}

              <button
                type="submit"
                disabled={busy || !name.trim()}
                aria-busy={busy}
                style={{ backgroundColor: BRAND }}
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {busy ? <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" /> : <Landmark aria-hidden="true" className="h-4 w-4" />}
                {busy ? 'Connecting to your bank…' : `Pay ${money(page.amount)} from your bank`}
              </button>

              <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-muted-foreground">
                <Lock aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" />
                <span>
                  You sign in to your bank through Square. {page.studioName} never sees your bank details. By continuing you authorize a
                  one-time payment of {money(page.amount)} from your account, which takes a few business days to clear.
                </span>
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
