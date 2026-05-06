'use client'

import dynamic from 'next/dynamic'
import type { SecurityAlert } from '@/lib/log-analysis'
import { cn } from '@/lib/utils'

const ThreatActivityMap = dynamic(
  () =>
    import('@/components/threat-activity-map').then((m) => ({
      default: m.ThreatActivityMap,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-xl border border-white/10 bg-black/25 min-h-[220px] lg:min-h-[300px] flex items-center justify-center text-white/45 text-sm">
        Loading map…
      </div>
    ),
  }
)

export type ThreatMapBlockProps = {
  analyzed: boolean
  alerts: SecurityAlert[]
  className?: string
}

/**
 * Placeholder before upload; full map only when analysis exists and there is ≥1 alert.
 */
export function ThreatMapBlock({ analyzed, alerts, className }: ThreatMapBlockProps) {
  if (!analyzed) {
    return (
      <div
        className={cn(
          'rounded-xl border border-white/10 bg-black/20 min-h-[200px] lg:min-h-[240px] flex items-center justify-center text-white/45 text-sm px-4 text-center',
          className
        )}
      >
        Waiting for logs… Upload a .log, .json, or .csv file to plot threat origins.
      </div>
    )
  }

  if (alerts.length === 0) {
    return null
  }

  return <ThreatActivityMap alerts={alerts} className={className} />
}
