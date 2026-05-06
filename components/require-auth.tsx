'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { getStoredToken } from '@/lib/auth'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [ok, setOk] = useState(false)

  useEffect(() => {
    const path = pathname || '/'
    if (!getStoredToken()) {
      router.replace(`/login?next=${encodeURIComponent(path)}`)
      return
    }
    setOk(true)
  }, [router, pathname])

  if (!ok) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-muted-foreground text-sm px-4">
        Checking session…
      </div>
    )
  }

  return <>{children}</>
}
