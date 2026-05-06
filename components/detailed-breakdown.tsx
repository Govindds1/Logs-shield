'use client'

import Link from 'next/link'
import { useCallback } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { AnalyzeResponse } from '@/lib/log-analysis'
import { loadPersistedAnalysis } from '@/lib/log-analysis'

import { ThreatTypesChart } from './threat-types-chart'

const historicalData = [
  { day: 'Mon', requests: 4200, threats: 240 },
  { day: 'Tue', requests: 3800, threats: 221 },
  { day: 'Wed', requests: 5100, threats: 229 },
  { day: 'Thu', requests: 4800, threats: 200 },
  { day: 'Fri', requests: 6200, threats: 289 },
  { day: 'Sat', requests: 4500, threats: 150 },
  { day: 'Sun', requests: 5800, threats: 320 },
]

const observations = [
  'High traffic spike from [US, EU] regions',
  'Increased 404 errors on /api/v1/users',
  'Bot activity detected from 3 IP ranges',
  'Successful rate limiting on 12 endpoints',
]

export type DetailedBreakdownProps = {
  /** Current analysis on Overview; export falls back to session-stored analysis after refresh. */
  analysis?: AnalyzeResponse | null
}

function slugFromFilename(name: string | undefined | null) {
  const base = (name || 'logguard').replace(/\.[^.]+$/, '')
  return base.replace(/[^a-z0-9-_]+/gi, '-').slice(0, 48) || 'logguard'
}

export function DetailedBreakdown({ analysis = null }: DetailedBreakdownProps) {
  const exportReport = useCallback(() => {
    const persisted = loadPersistedAnalysis()
    const data = analysis ?? persisted?.data ?? null
    const sourceFile = persisted?.filename ?? null
    const body = data
      ? {
          exportedAt: new Date().toISOString(),
          sourceFile,
          summary: data.summary,
          alerts: data.alerts,
        }
      : {
          exportedAt: new Date().toISOString(),
          note: 'No analysis loaded. Upload a log file on Overview, then export again.',
        }
    const json = JSON.stringify(body, null, 2)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${slugFromFilename(sourceFile)}-report-${Date.now()}.json`
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }, [analysis])

  return (
    <div className="mb-12">
      <h2 className="text-2xl font-bold text-foreground mb-6">Detailed Analysis</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Component - Threat Types */}
        <div className="space-y-4">
          <Card className="p-8 bg-gradient-to-br from-primary/5 to-primary/10">
            <div className="w-40 h-40 bg-gradient-to-br from-primary/30 to-primary/10 rounded-2xl mx-auto mb-6 flex items-center justify-center overflow-hidden">
              <svg className="w-32 h-32 text-primary/40" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z" />
              </svg>
            </div>
            <ThreatTypesChart />
          </Card>
          <Button asChild className="w-full" size="lg">
            <Link href="/threats">View All Threats</Link>
          </Button>
        </div>

        {/* Right Component - Historical Patterns */}
        <div className="space-y-4">
          <Card className="p-8">
            <h3 className="font-semibold text-foreground mb-4">Historical Request Patterns (Past 30 Days)</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={historicalData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="day" stroke="var(--foreground)" />
                <YAxis stroke="var(--foreground)" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--background)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    color: 'var(--foreground)',
                  }}
                />
                <Legend />
                <Bar dataKey="requests" fill="var(--chart-1)" radius={[8, 8, 0, 0]} />
                <Bar dataKey="threats" fill="var(--chart-2)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-primary/5 to-primary/10">
            <h4 className="font-semibold text-foreground mb-4">Key Observations</h4>
            <ul className="space-y-3">
              {observations.map((obs, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />
                  <span className="text-sm text-foreground/70">{obs}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Button type="button" className="w-full" size="lg" onClick={exportReport}>
            Export Report
          </Button>
        </div>
      </div>
    </div>
  )
}
