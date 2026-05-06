'use client'

import { FilePickerTrigger } from '@/components/file-picker-trigger'
import { buttonVariants } from '@/components/ui/button'
import { clearAuth, getStoredUser, type AuthUser } from '@/lib/auth'
import { cn } from '@/lib/utils'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

const DEFAULT_FILE_INPUT_ID = 'log-upload'

type DashboardNavProps = {
  /** Must match the hidden `<input type="file" id=…>` on the page (label association). */
  fileInputId?: string
  /** Clear the file input so the same file can be chosen again (run before picker opens). */
  onBeforePick?: () => void
}

export function DashboardNav({
  fileInputId = DEFAULT_FILE_INPUT_ID,
  onBeforePick,
}: DashboardNavProps) {
  const router = useRouter()
  const [user, setUser] = useState<AuthUser | null>(null)

  const syncUser = useCallback(() => {
    setUser(getStoredUser())
  }, [])

  useEffect(() => {
    syncUser()
    if (typeof window === 'undefined') return
    window.addEventListener('logguard-auth', syncUser)
    return () => window.removeEventListener('logguard-auth', syncUser)
  }, [syncUser])

  function signOut() {
    clearAuth()
    router.push('/')
    router.refresh()
  }

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center gap-4 py-3 sm:py-3.5 min-h-[4.25rem] sm:min-h-[4.75rem]">
          <Link
            href="/"
            className="flex items-center shrink-0 min-w-0 -my-0.5"
            aria-label="LogGuard home"
          >
            <Image
              src="/logshield-logo.png"
              alt="LogGuard."
              width={1024}
              height={574}
              className="h-11 w-auto max-h-[2.75rem] sm:h-[3.25rem] sm:max-h-[3.25rem] md:h-14 md:max-h-14 object-contain object-left"
              sizes="(max-width: 640px) 200px, (max-width: 1024px) 240px, 280px"
              priority
            />
          </Link>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:gap-x-8 md:flex-1 md:justify-center">
            <Link href="/" className="text-sm text-foreground/70 hover:text-foreground transition">
              Overview
            </Link>
            <Link href="/threats" className="text-sm text-foreground/70 hover:text-foreground transition">
              Threats
            </Link>
            {user ? (
              <>
                <Link href="/history" className="text-sm text-foreground/70 hover:text-foreground transition">
                  History
                </Link>
                <Link
                  href="/account"
                  className="text-sm text-foreground/70 hover:text-foreground transition hidden sm:inline"
                >
                  Account
                </Link>
              </>
            ) : (
              <Link href="/login" className="text-sm text-foreground/70 hover:text-foreground transition">
                Sign in
              </Link>
            )}
            {user ? (
              <button
                type="button"
                onClick={signOut}
                className="text-sm text-foreground/70 hover:text-foreground transition hidden sm:inline"
              >
                Sign out
              </button>
            ) : null}
          </div>

          <FilePickerTrigger
            fileInputId={fileInputId}
            onBeforePick={onBeforePick}
            className={cn(
              buttonVariants({ variant: 'default', size: 'default' }),
              'cursor-pointer select-none shrink-0'
            )}
          >
            Upload Logs
          </FilePickerTrigger>
        </div>
      </div>
    </nav>
  )
}
