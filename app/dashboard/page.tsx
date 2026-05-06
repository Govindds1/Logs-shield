'use client'

import { useEffect, useState } from 'react'
import { Copy } from 'lucide-react'

import { BanIpButton } from '@/components/ban-ip-button'
import { ThreatMapBlock } from '@/components/threat-map-block'
import { loadPersistedAnalysis } from '@/lib/log-analysis'
import type { SecurityAlert } from '@/lib/log-analysis'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const [alerts, setAlerts] = useState<SecurityAlert[]>([])
  const [summary, setSummary] = useState<{
    total_lines: number
    total_threats: number
  } | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const persisted = loadPersistedAnalysis()
    if (persisted?.data) {
      setAlerts(persisted.data.alerts)
      setSummary({
        total_lines: persisted.data.summary.total_lines,
        total_threats: persisted.data.summary.total_threats,
      })
    }
    setReady(true)
  }, [])

  const analyzed = summary !== null

  if (!ready) {
    return (
      <div className="flex items-center justify-center min-h-screen text-muted-foreground text-sm">
        Loading…
      </div>
    )
  }

  if (!analyzed) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-muted-foreground gap-2 px-6 text-center">
        <p>No analysis data found.</p>
        <p className="text-sm">Upload a log from the home page, then open this dashboard again.</p>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-10 space-y-10 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        <div className="bg-card p-8 border border-border rounded-xl shadow-sm">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Total Lines</p>
          <h3 className="text-4xl font-bold text-foreground mt-2">{summary.total_lines}</h3>
        </div>
        <div className="bg-card p-8 border border-border rounded-xl shadow-sm">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Threats Found</p>
          <h3 className="text-4xl font-bold text-foreground mt-2">{summary.total_threats}</h3>
        </div>
        <div className="bg-primary p-8 text-primary-foreground rounded-xl border border-primary shadow-sm">
          <p className="text-xs font-bold opacity-90 uppercase tracking-widest">System Status</p>
          <h3 className="text-4xl font-bold mt-2">SECURED</h3>
        </div>
      </div>

      <div className="bg-[#1A1A3A] text-white p-6 md:p-10 rounded-xl border border-white/10 shadow-sm">
        <h2 className="text-2xl font-bold mb-6">Active Attack Activity</h2>

        <div
          className={cn(
            'flex flex-col gap-6 min-w-0 mb-8',
            alerts.length > 0 && 'xl:grid xl:grid-cols-2 xl:items-start xl:gap-6'
          )}
        >
          {alerts.length > 0 ? <ThreatMapBlock analyzed alerts={alerts} /> : null}
          <div className="overflow-x-auto rounded-xl border border-white/10 min-w-0 bg-black/10">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-white/50 uppercase text-xs tracking-widest">
                  <th className="pb-3 px-3 pt-1">IP Address</th>
                  <th className="pb-3 px-3 pt-1">Location</th>
                  <th className="pb-3 px-3 pt-1">Threat Type</th>
                  <th className="pb-3 px-3 pt-1">Timestamp</th>
                  <th className="pb-3 px-3 pt-1">Command</th>
                  <th className="pb-3 px-3 pt-1">Ban</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {alerts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-3 text-center text-white/50">
                      No threats in the last analysis.
                    </td>
                  </tr>
                ) : (
                  alerts.map((threat, i) => (
                    <tr key={`${threat.ip}-${i}`} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 px-3 font-mono text-xs">{threat.ip}</td>
                      <td className="py-3 px-3 text-xs text-white/70">
                        {threat.geo && (threat.geo.city !== 'Unknown' || threat.geo.country !== 'Unknown')
                          ? [threat.geo.city, threat.geo.country].filter((x) => x !== 'Unknown').join(', ')
                          : '—'}
                      </td>
                      <td className="py-3 px-3 font-semibold text-red-300">{threat.threat_type}</td>
                      <td className="py-3 px-3 text-white/50 text-xs">{threat.timestamp}</td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() =>
                            navigator.clipboard.writeText(
                              threat.ufw_command?.trim() || `sudo ufw deny from ${threat.ip}`
                            )
                          }
                          className="flex items-center gap-2 text-xs bg-white/10 px-3 py-1.5 rounded-md hover:bg-[#7B61FF] transition-colors border border-white/10"
                        >
                          <Copy size={12} /> UFW BAN
                        </button>
                      </td>
                      <td className="py-3 px-3 align-middle">
                        <BanIpButton ip={threat.ip} threatType={threat.threat_type} variant="dark" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
