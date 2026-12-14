'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { clearPlatformSession, getPlatformUser } from '@/lib/platformApi'

const LINKS = [
  { href: '/platform', label: 'Overview' },
  { href: '/platform/studios', label: 'Studios' },
  { href: '/platform/plans', label: 'Plans' },
  { href: '/platform/usage', label: 'Usage' },
  { href: '/platform/audit', label: 'Audit' },
  { href: '/platform/operators', label: 'Operators' },
]

export default function PlatformLayout({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const isLogin = pathname === '/platform/login'

  useEffect(() => {
    const current = getPlatformUser()
    setUser(current)
    setReady(true)
    if (!current && !isLogin) router.replace('/platform/login')
    if (current && isLogin) router.replace('/platform')
  }, [isLogin, pathname, router])

  if (!ready) return null
  if (isLogin) return children
  if (!user) return null

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="w-56 shrink-0 border-r border-border bg-card p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Owner panel</p>
        <p className="mt-1 text-sm font-semibold text-foreground">{user.name}</p>
        <p className="text-xs text-muted-foreground">{user.role}</p>
        <nav className="mt-4 space-y-1">
          {LINKS.filter((link) => link.href !== '/platform/operators' || user.role === 'owner').map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`block rounded-lg px-3 py-2 text-sm ${
                pathname === link.href ? 'bg-muted font-semibold text-[var(--studio-primary)]' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className="mt-6 text-sm text-muted-foreground underline"
          onClick={() => {
            clearPlatformSession()
            router.replace('/platform/login')
          }}
        >
          Sign out
        </button>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  )
}
