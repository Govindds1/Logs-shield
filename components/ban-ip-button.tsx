'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { banIp, IP_BAN_CHANGED_EVENT, isIpBanned, shouldOfferIpBan } from '@/lib/ip-ban'
import { cn } from '@/lib/utils'

type BanIpButtonProps = {
  ip: string
  threatType: string
  /** Table on dark hero section vs light card */
  variant?: 'default' | 'dark'
  className?: string
}

export function BanIpButton({ ip, threatType, variant = 'default', className }: BanIpButtonProps) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle')
  const [banned, setBanned] = useState(false)

  const syncBanned = useCallback(() => {
    if (!ip || ip === 'Unknown') {
      setBanned(false)
      return
    }
    setBanned(isIpBanned(ip))
  }, [ip])

  useEffect(() => {
    syncBanned()
  }, [syncBanned])

  useEffect(() => {
    function onChange() {
      syncBanned()
    }
    window.addEventListener(IP_BAN_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(IP_BAN_CHANGED_EVENT, onChange)
  }, [syncBanned])

  if (!shouldOfferIpBan(threatType)) return null
  if (!ip || ip === 'Unknown') return null

  if (banned) {
    return (
      <span
        className={cn(
          'text-xs font-medium tabular-nums',
          variant === 'dark' ? 'text-red-300/90' : 'text-destructive/80',
          className,
        )}
      >
        Banned
      </span>
    )
  }

  return (
    <>
      <Button
        type="button"
        variant={variant === 'dark' ? 'outline' : 'destructive'}
        size="sm"
        className={cn(
          variant === 'dark' &&
            'border-red-400/70 text-red-100 bg-red-950/35 hover:bg-red-900/45 hover:text-white',
          'text-xs h-8 px-2',
          className,
        )}
        onClick={() => setStep('confirm')}
      >
        Ban
      </Button>

      <AlertDialog open={step === 'confirm'} onOpenChange={(open) => !open && setStep('idle')}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ban this IP address?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  You are about to ban <span className="font-mono text-foreground">{ip}</span> for threat type{' '}
                  <span className="font-medium text-foreground">{threatType}</span>.
                </p>
                <p>
                  The address is stored in this browser only (local list). It does not change your server or
                  firewall by itself.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                banIp(ip)
                setBanned(true)
                setStep('done')
              }}
            >
              Ban IP
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={step === 'done'} onOpenChange={(open) => !open && setStep('idle')}>
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>IP banned</DialogTitle>
            <DialogDescription asChild>
              <p className="text-base text-foreground pt-1">
                <span className="font-mono font-semibold">{ip}</span> is now on your local ban list for this
                browser.
              </p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setStep('idle')}>
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
