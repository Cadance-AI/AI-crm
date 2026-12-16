'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import OwnerShell from './components/OwnerShell'
import { isOwnerSignedIn } from '@/lib/ownerAuth'

export default function OwnerLayout({ children }) {
  const pathname = usePathname()
  const router = useRouter()
  const isLogin = pathname === '/owner/login'
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (isLogin) {
      setReady(true)
      return
    }
    if (!isOwnerSignedIn()) {
      router.replace('/owner/login')
      return
    }
    setReady(true)
  }, [isLogin, pathname, router])

  if (isLogin) return children
  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f8fa] text-sm text-[#516f90]">
        Loading owner admin…
      </div>
    )
  }

  return <OwnerShell>{children}</OwnerShell>
}
