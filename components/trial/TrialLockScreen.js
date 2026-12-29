'use client'

import { LogOut } from 'lucide-react'
import { getCurrentUser, logout } from '@/lib/auth'
import { BrandMark } from '@/components/shared/BrandLogo'
import { Button } from '@/components/ui/button'
import UpgradeFlow from './UpgradeFlow'

export default function TrialLockScreen() {
  const user = getCurrentUser()
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
        <BrandMark size={36} />
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden truncate text-sm text-muted-foreground sm:block">{user?.email}</span>
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </Button>
        </div>
      </header>
      <main className="flex-1 px-4 py-6">
        <UpgradeFlow />
      </main>
    </div>
  )
}
