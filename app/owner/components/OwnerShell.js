'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Building2, LayoutDashboard, ScrollText, Tags, UserPlus, UserRound } from 'lucide-react'
import { BrandLockup } from '@/components/shared/BrandLogo'
import OwnerHeader, { ProfileMenu } from './OwnerHeader'
import { clearOwnerSession, getOwnerUser } from '@/lib/ownerAuth'
import { cn } from '@/lib/utils'

const NAV = [
  {
    href: '/owner',
    label: 'Overview',
    icon: LayoutDashboard,
    exact: true,
    hint: 'How many studios are on trial, active, or using Kira',
  },
  {
    href: '/owner/studios',
    label: 'Organisations',
    icon: Building2,
    hint: 'Every organisation and its Core / Kira state',
  },
  {
    href: '/owner/signups',
    label: 'Signups',
    icon: UserPlus,
    hint: 'New trial signups and follow-ups',
  },
  {
    href: '/owner/catalog',
    label: 'Catalog',
    icon: Tags,
    hint: 'Edit Core, Kira, included usage, and credit prices',
  },
  {
    href: '/owner/audit',
    label: 'Audit',
    icon: ScrollText,
    hint: 'Catalog, plan, discount, credit, and invoice changes',
  },
  {
    href: '/owner/profile',
    label: 'Profile',
    icon: UserRound,
    hint: 'Your details, email, password and sessions',
  },
]

function isActive(pathname, item) {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href)
}

export default function OwnerShell({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const [owner, setOwner] = useState(null)

  useEffect(() => {
    const load = () => setOwner(getOwnerUser())
    load()
    window.addEventListener('cadance-owner-updated', load)
    return () => window.removeEventListener('cadance-owner-updated', load)
  }, [])

  const signOut = () => {
    clearOwnerSession()
    router.replace('/owner/login')
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col bg-sidebar-gradient md:flex">
        <div className="px-6 pb-5 pt-7">
          <BrandLockup size={48} tone="light" className="items-start text-left" />
        </div>

        <div className="px-4">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--brand-gold-bright)]">
            Owner admin
          </p>
          <nav className="flex flex-col gap-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.hint}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] transition-colors',
                    active
                      ? 'bg-[image:var(--sidebar-active-css)] font-semibold text-white shadow-[var(--sidebar-active-shadow)]'
                      : 'text-[color:var(--sidebar-ink)] hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <OwnerHeader owner={owner} onSignOut={signOut} />
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 md:hidden">
          <BrandLockup size={34} tone="default" className="flex-row items-center gap-2 text-left" />
          <ProfileMenu owner={owner} onSignOut={signOut} />
        </header>
        <nav className="flex gap-2 overflow-x-auto border-b border-border bg-card px-4 py-2 md:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'whitespace-nowrap rounded-full px-3 py-1.5 text-sm',
                isActive(pathname, item)
                  ? 'bg-[var(--studio-primary)] text-white'
                  : 'text-muted-foreground hover:bg-muted',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-6 sm:px-8 lg:px-10">{children}</main>
      </div>
    </div>
  )
}
