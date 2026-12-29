'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BrandLockup } from '@/components/shared/BrandLogo'
import { ownerApi } from '@/lib/ownerApi'
import { isOwnerSignedIn, setOwnerSession } from '@/lib/ownerAuth'

export default function OwnerLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    if (isOwnerSignedIn()) router.replace('/owner')
    setExpired(new URLSearchParams(window.location.search).get('expired') === '1')
  }, [router])

  const onSubmit = async (e) => {
    e.preventDefault()
    if (loading) return
    setError('')
    setExpired(false)
    setLoading(true)
    const res = await ownerApi.post('/api/owner/login', { email, password })
      .catch(() => ({ success: false, error: 'Could not reach Cadance. Check your connection and try again.' }))
    setLoading(false)
    if (!res.success) {
      setError(res.error || 'Sign-in failed')
      return
    }
    setOwnerSession(res.data)
    router.replace('/owner')
  }

  return (
    <div className="flex min-h-screen bg-background">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-sidebar-gradient p-10 lg:flex">
        <div className="pointer-events-none absolute -right-16 top-0 h-80 w-80 rounded-full bg-[var(--studio-primary)]/25 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-[var(--brand-gold)]/20 blur-3xl" />
        <div className="relative z-10">
          <BrandLockup size={64} tone="light" className="items-start text-left" />
          <div className="mt-16 max-w-md space-y-4">
            <h1 className="font-display text-4xl leading-tight text-white xl:text-5xl">
              The platform, in one view
            </h1>
            <p className="text-base leading-7 text-white/70">
              See every studio’s Core plan, Kira add-on, and estimated cycle — before live checkout is turned on.
            </p>
          </div>
        </div>
        <div className="relative z-10 grid max-w-md gap-3">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <p className="text-sm font-medium text-white">Core · $399 / location</p>
            <p className="mt-1 text-xs text-white/65">3,000 outbound SMS segments each cycle</p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <p className="text-sm font-medium text-[var(--brand-gold-bright)]">Kira · $299 / location</p>
            <p className="mt-1 text-xs text-white/65">Adds 1,000 SMS. Voice minutes stay free in V1</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <form onSubmit={onSubmit} className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandLockup size={48} tone="default" className="items-start text-left" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--studio-primary)]">
            Owner admin
          </p>
          <h2 className="mt-2 font-display text-3xl text-foreground">Sign in</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            This login is only for Cadance operators. Studio staff stay on the CRM sign-in.
          </p>

          {expired ? (
            <p className="mt-6 rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground" role="status">
              Your session has ended. Please sign in again.
            </p>
          ) : null}

          <label className="mt-8 block text-sm font-medium text-foreground">
            Email
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none ring-[var(--studio-primary)] focus:ring-2"
            />
          </label>
          <label className="mt-4 block text-sm font-medium text-foreground">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none ring-[var(--studio-primary)] focus:ring-2"
            />
          </label>

          {error ? (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 w-full rounded-xl px-3 py-3 text-sm font-semibold text-white shadow-[var(--bar-glow)] transition hover:opacity-95 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #c42a77 0%, #8a0f4d 100%)' }}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
            Too many wrong attempts pauses this sign-in for a few minutes.
          </p>
        </form>
      </div>
    </div>
  )
}
