'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  History,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { platformLogin } from '@/lib/platformApi'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BrandLockup, BrandMark } from '@/components/shared/BrandLogo'

const DISPLAY = { fontFamily: 'var(--font-display), Georgia, serif' }

const PANEL_POINTS = [
  {
    icon: Building2,
    title: 'Studio plans',
    text: 'See each studio plan, trial, grace period, and usage in one place.',
  },
  {
    icon: ShieldCheck,
    title: 'Separate access',
    text: 'This sign-in is only for Cadance operators. Studio accounts stay on the CRM login.',
  },
  {
    icon: History,
    title: 'Plan changes',
    text: 'Assign a plan, extend a trial once, and keep an audit of who changed it.',
  },
]

export default function PlatformLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.getElementById('platform-email')?.focus()
  }, [])

  function trackCapsLock(event) {
    if (typeof event.getModifierState === 'function') {
      setCapsLock(event.getModifierState('CapsLock'))
    }
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')
    setRequestId('')
    const result = await platformLogin(email.trim(), password)
    setLoading(false)
    if (result.success) {
      router.replace('/platform')
      return
    }
    setError(result.error || 'Email or password is incorrect.')
    setRequestId(result.requestId || '')
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background lg:flex">
      <section className="relative hidden min-h-screen w-[46%] flex-col justify-between overflow-hidden bg-sidebar-gradient px-10 py-10 lg:flex xl:px-14 xl:py-12 [@media(max-height:820px)]:py-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-[28rem] w-[28rem] rounded-full bg-[var(--studio-primary)]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-16 h-[26rem] w-[26rem] rounded-full bg-[var(--studio-gradient)]/20 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse at 20% 10%, black 10%, transparent 68%)',
          }}
        />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-white/15 to-transparent" />

        <div className="relative z-10">
          <BrandLockup size={56} className="items-start text-left" />

          <div className="mt-12 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 [@media(max-height:820px)]:mt-7">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-gold-bright)]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
              Owner panel
            </span>
          </div>

          <h1 className="mt-5 max-w-lg text-[2.65rem] leading-[1.08] text-white xl:text-5xl [@media(max-height:820px)]:mt-3 [@media(max-height:820px)]:text-[2.15rem]" style={DISPLAY}>
            Cadance control
            <span className="mt-1 block text-white/70">for every studio</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-7 text-white/65 [@media(max-height:820px)]:mt-3 [@media(max-height:820px)]:leading-6">
            Sign in to review plans, trials, usage, and operator access. Family payments stay with each studio.
          </p>
        </div>

        <div className="relative z-10 max-w-md">
          <div className="space-y-3 [@media(max-height:820px)]:space-y-2">
            {PANEL_POINTS.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="flex gap-3.5 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md [@media(max-height:820px)]:p-3"
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[var(--brand-gold-bright)]">
                    <Icon className="h-4 w-4" aria-hidden />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{item.title}</p>
                    <p className="mt-1 text-sm leading-5 text-white/60">{item.text}</p>
                  </div>
                </div>
              )
            })}
          </div>
          <p className="mt-6 text-xs tracking-wide text-white/40 [@media(max-height:820px)]:mt-3">Cadance AI · Operator access</p>
        </div>
      </section>

      <section className="relative flex min-h-screen w-full flex-col lg:w-[54%]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(168,21,95,0.10),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(216,84,154,0.16),transparent_70%)]" />

        <div className="relative overflow-hidden bg-sidebar-gradient px-5 pb-20 pt-8 sm:px-8 lg:hidden">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[var(--studio-primary)]/30 blur-3xl" />
          <BrandLockup size={48} className="relative items-start text-left" />
          <p className="relative mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
            Owner panel
          </p>
          <h1 className="relative mt-2 text-3xl leading-tight text-white" style={DISPLAY}>
            Cadance control
            <span className="mt-1 block text-white/70">for every studio</span>
          </h1>
        </div>

          <div className="relative z-10 flex flex-1 items-start justify-center px-4 pb-10 sm:px-6 lg:items-center lg:py-10 [@media(max-height:820px)]:lg:py-4">
          <div className="w-full max-w-[440px] -mt-12 motion-safe:animate-fade-in lg:mt-0">
            <div className="overflow-hidden rounded-[28px] border border-border/80 bg-card shadow-[0_24px_60px_-28px_rgba(34,23,34,0.35)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)]">
              <div className="h-1" style={{ background: 'var(--studio-gradient-css)' }} />
              <div className="p-5 sm:p-8 [@media(max-height:760px)]:sm:p-6">
                <div className="mb-7 text-center [@media(max-height:760px)]:mb-5">
                  <BrandMark size={48} className="mx-auto mb-4" />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--studio-primary)]">
                    Owner panel
                  </p>
                  <h2 className="mt-2 text-[1.7rem] leading-tight text-foreground" style={DISPLAY}>
                    Sign in to continue
                  </h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                    Use your Cadance operator account. This login is separate from a studio account.
                  </p>
                </div>

                <form onSubmit={onSubmit} className="space-y-4" aria-busy={loading}>
                  <div>
                    <Label htmlFor="platform-email" className="mb-1.5 block text-sm font-medium text-foreground">
                      Email
                    </Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="platform-email"
                        type="email"
                        autoComplete="username"
                        inputMode="email"
                        spellCheck={false}
                        placeholder="operator@cadance.ai"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        aria-invalid={error ? 'true' : 'false'}
                        aria-describedby={error ? 'platform-login-error' : undefined}
                        className="h-12 rounded-xl border-border bg-background pl-10 text-[15px] shadow-none transition-colors focus-visible:border-[var(--studio-primary)] focus-visible:ring-[var(--studio-primary)]/30"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="platform-password" className="mb-1.5 block text-sm font-medium text-foreground">
                      Password
                    </Label>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="platform-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        onKeyDown={trackCapsLock}
                        onKeyUp={trackCapsLock}
                        required
                        aria-invalid={error ? 'true' : 'false'}
                        aria-describedby={error ? 'platform-login-error' : undefined}
                        className="h-12 rounded-xl border-border bg-background pl-10 pr-12 text-[15px] shadow-none transition-colors focus-visible:border-[var(--studio-primary)] focus-visible:ring-[var(--studio-primary)]/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((open) => !open)}
                        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-primary)]/40"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {capsLock ? (
                      <p className="mt-1.5 text-xs text-[var(--studio-primary)]">Caps Lock is on</p>
                    ) : null}
                  </div>

                  {error ? (
                    <div
                      id="platform-login-error"
                      role="alert"
                      className="rounded-xl border border-destructive/20 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                    >
                      <p>{error}</p>
                      {requestId ? (
                        <p className="mt-1 break-all text-xs text-muted-foreground">Request {requestId}</p>
                      ) : null}
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-12 w-full rounded-xl bg-[var(--studio-primary)] text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(168,21,95,0.8)] transition hover:brightness-95"
                  >
                    {loading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                        Signing in…
                      </>
                    ) : (
                      <>
                        Sign in
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="mt-6 flex items-start gap-2.5 rounded-xl bg-[var(--studio-primary-light)] px-3.5 py-3 [@media(max-height:760px)]:mt-4">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--studio-primary)]" />
                  <p className="text-xs leading-5 text-muted-foreground">
                    Operator sessions last 8 hours and stay separate from studio sign-in.
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-5 text-center text-sm text-muted-foreground [@media(max-height:760px)]:mt-3">
              Studio staff?{' '}
              <Link href="/auth/login" className="font-semibold text-[var(--studio-primary)] hover:underline">
                Sign in to the CRM
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
