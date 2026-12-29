'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import { getInitials } from '@/lib/utils'

const TITLES = [
  { match: (p) => p === '/owner', title: 'Overview', subtitle: 'Every studio at a glance' },
  { match: (p) => p.startsWith('/owner/studios'), title: 'Organisations', subtitle: 'Plans, Kira and usage per organisation' },
  { match: (p) => p.startsWith('/owner/signups'), title: 'Signups', subtitle: 'New trial signups and follow-ups' },
  { match: (p) => p.startsWith('/owner/catalog'), title: 'Catalog', subtitle: 'Edit Core, Kira, included usage, and credit prices' },
  { match: (p) => p.startsWith('/owner/audit'), title: 'Audit', subtitle: 'Who changed catalog prices, plans, discounts, credits, and invoices' },
  { match: (p) => p.startsWith('/owner/profile'), title: 'Profile', subtitle: 'Your owner account and security' },
]

function ProfileMenu({ owner, onSignOut }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const name = owner?.name || 'Owner'
  const firstName = name.trim().split(/\s+/)[0]

  useEffect(() => {
    if (!open) return undefined
    const onClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const avatar = (size) => (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-brand-foreground ${size}`}
      aria-hidden
    >
      {getInitials(name)}
    </span>
  )

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1.5 text-left transition-colors hover:bg-muted"
      >
        {avatar('h-[38px] w-[38px] text-sm')}
        <span className="hidden min-w-0 max-w-[170px] flex-col items-start sm:flex">
          <span className="block w-full truncate text-sm leading-tight text-foreground">Hi, {firstName}</span>
          <span className="mt-1 block w-full truncate text-xs leading-tight text-muted-foreground">
            {owner?.email || '—'}
          </span>
        </span>
        <ChevronDown
          className={`hidden h-4 w-4 text-muted-foreground transition-transform sm:block ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-[300px] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="flex items-center gap-3 px-4 py-4">
            {avatar('h-10 w-10 text-sm')}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{owner?.email || '—'}</p>
            </div>
          </div>
          <div className="border-t border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Role</p>
            <p className="text-sm font-medium capitalize text-foreground">Cadance {owner?.role || 'owner'}</p>
          </div>
          <Link
            href="/owner/profile"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 border-t border-border px-4 py-3 text-sm text-foreground transition-colors hover:bg-muted"
          >
            <UserRound className="h-4 w-4 text-muted-foreground" />
            Profile &amp; security
          </Link>
          <div className="flex justify-end border-t border-border px-4 py-2">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onSignOut()
              }}
              className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
            >
              <LogOut className="h-4 w-4 text-muted-foreground" />
              Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default function OwnerHeader({ owner, onSignOut }) {
  const pathname = usePathname() || ''
  const current = TITLES.find((t) => t.match(pathname))

  return (
    <header className="sticky top-0 z-[60] hidden border-b border-border bg-background py-3 md:block">
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
        <div className="min-w-0">
          {current ? (
            <>
              <h1 className="truncate text-[19px] font-bold leading-tight text-foreground">{current.title}</h1>
              <p className="mt-0.5 truncate text-[13px] leading-tight text-muted-foreground">{current.subtitle}</p>
            </>
          ) : null}
        </div>
        <ProfileMenu owner={owner} onSignOut={onSignOut} />
      </div>
    </header>
  )
}

export { ProfileMenu }
