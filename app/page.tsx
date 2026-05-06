'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import Link from 'next/link'

import { getApiBaseUrl } from '@/lib/api-base'
import { buildAuthHeaders } from '@/lib/auth'
import type { AlertGeo, AnalyzeResponse } from '@/lib/log-analysis'
import { loadPersistedAnalysis, persistAnalysis } from '@/lib/log-analysis'

const FILE_INPUT_ID = 'log-upload'

import { DashboardNav } from '@/components/dashboard-nav'
import { HeroDashboardPreview } from '@/components/hero-dashboard-preview'
import { StatCard } from '@/components/stat-card'
import { TrafficDonutChart } from '@/components/traffic-donut-chart'
import { RequestTrendsChart } from '@/components/request-trends-chart'
import { FilterPills } from '@/components/filter-pills'
import { FeatureCards } from '@/components/feature-cards'
import { DetailedBreakdown } from '@/components/detailed-breakdown'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ActiveThreatsChart } from '@/components/active-threats-chart'
import { ThreatCards } from '@/components/threat-cards'
import { UploadCTA } from '@/components/upload-cta'
import { BanIpButton } from '@/components/ban-ip-button'
import { ThreatMapBlock } from '@/components/threat-map-block'
import { cn } from '@/lib/utils'

const ALERT_PREFS_KEY = 'logguard:alertPrefs'

export default function Home() {
  const [data, setData] = useState<AnalyzeResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [alertEmail, setAlertEmail] = useState('')
  const [alertsSaved, setAlertsSaved] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const persisted = loadPersistedAnalysis()
    if (persisted?.data) {
      setData(persisted.data)
    }
  }, [])

  useEffect(() => {
    if (!alertsOpen) return
    try {
      const raw = localStorage.getItem(ALERT_PREFS_KEY)
      if (raw) {
        const p = JSON.parse(raw) as { email?: string }
        setAlertEmail(typeof p.email === 'string' ? p.email : '')
      }
    } catch {
      setAlertEmail('')
    }
  }, [alertsOpen])

  const saveAlertPrefs = useCallback(() => {
    try {
      localStorage.setItem(
        ALERT_PREFS_KEY,
        JSON.stringify({ email: alertEmail.trim(), updatedAt: Date.now() })
      )
      setAlertsSaved(true)
      window.setTimeout(() => setAlertsSaved(false), 2800)
    } catch {
      // private mode / quota
    }
  }, [alertEmail])

  const clearFileInput = useCallback(() => {
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true)
    setUploadError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const resp = await axios.post<AnalyzeResponse>(`${getApiBaseUrl()}/analyze`, formData, {
        headers: buildAuthHeaders(),
      })
      setData(resp.data)
      persistAnalysis(resp.data, file.name)
    } catch {
      setData(null)
      setUploadError(`Upload failed. Is the API running at ${getApiBaseUrl()} ?`)
    } finally {
      setLoading(false)
    }
  }

  const analyzed = data !== null
  const summary = data?.summary
  const alerts = data?.alerts ?? []

  const threatCounts = useMemo(() => {
    if (summary?.threat_distribution && Object.keys(summary.threat_distribution).length > 0) {
      return summary.threat_distribution
    }
    return {} as Record<string, number>
  }, [summary])

  function copyUfw(cmd: string, ip: string) {
    const text = cmd?.trim() || `sudo ufw deny from ${ip}`
    void navigator.clipboard.writeText(text)
  }

  function formatLocation(geo: AlertGeo | undefined) {
    if (!geo) return '—'
    if (geo.city === 'Unknown' && geo.country === 'Unknown') return '—'
    if (geo.city !== 'Unknown' && geo.country !== 'Unknown') return `${geo.city}, ${geo.country}`
    return geo.country !== 'Unknown' ? geo.country : geo.city
  }

  const chartDonutData = useMemo(() => {
    return Object.keys(threatCounts).length > 0 ? threatCounts : undefined
  }, [threatCounts])

  const chartRequestTrendsData = useMemo(() => {
    if (!alerts.length) return undefined
    const dateCounts: Record<string, number> = {}
    for (const a of alerts) {
      const bucket = a.timestamp?.split(':')[0] || 'Unknown'
      dateCounts[bucket] = (dateCounts[bucket] || 0) + 1
    }
    return dateCounts
  }, [alerts])

  return (
    <main className="min-h-screen bg-background">
      {/* Hidden file input */}
      <input
        type="file"
        id={FILE_INPUT_ID}
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".log,.txt,.json,.csv"
        className="sr-only"
        aria-label="Upload log file"
      />

      <DashboardNav fileInputId={FILE_INPUT_ID} onBeforePick={clearFileInput} />

      {uploadError ? (
        <div className="bg-destructive/10 text-destructive text-sm text-center py-2 px-4" role="alert">
          {uploadError}
        </div>
      ) : null}

      {analyzed ? (
        <div className="bg-primary/10 border-b border-primary/20 text-center py-2.5 px-4 text-sm">
          <span className="text-foreground/80">Analysis ready — </span>
          <Link href="/threats" className="font-semibold text-primary hover:underline">
            open detailed threat report
          </Link>
        </div>
      ) : null}

      {/* Hero Section */}
      <section className="bg-white border-b border-[#ececf2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 md:pt-16 md:pb-20">
          <div className="text-center max-w-3xl mx-auto mb-11 md:mb-14">
            <h1 className="text-4xl sm:text-5xl md:text-[3.15rem] lg:text-[3.5rem] font-extrabold text-[#0c1027] tracking-tight leading-[1.08] mb-5">
              Take Control on Your Statistic Page
            </h1>
            <p className="text-base md:text-lg text-[#6b7280] leading-relaxed max-w-2xl mx-auto">
              Monitor your web server logs with real-time insights and threat detection. Make data-driven decisions to secure and optimize your infrastructure.
            </p>
          </div>
          <HeroDashboardPreview />
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters Section */}
        <div className="mb-8">
          <div className="text-sm font-semibold text-foreground/50 uppercase tracking-wide mb-4">
            Quick Filters
          </div>
          <FilterPills />
        </div>

        {/* Key Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <StatCard
            label="TOTAL REQUESTS"
            value={
              loading
                ? '...'
                : typeof summary?.total_lines === 'number'
                  ? summary.total_lines.toLocaleString()
                  : '124,978'
            }
            description="Requests processed this week"
          />
          <StatCard
            label="Active Threats"
            value={
              loading
                ? '...'
                : typeof summary?.total_threats === 'number'
                  ? summary.total_threats.toLocaleString()
                  : '2,897'
            }
            description="Potential security issues detected"
          />
          <StatCard
            label="THREAT LEVEL"
            value={
              loading
                ? '...'
                : typeof summary?.total_threats === 'number'
                  ? (summary.total_threats > 100
                      ? 'High'
                      : summary.total_threats > 10
                        ? 'Medium'
                        : 'Low')
                  : 'Low'
            }
            description="System status: All clear"
            variant="highlight"
          />
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <TrafficDonutChart data={chartDonutData} />
          <RequestTrendsChart data={chartRequestTrendsData} />
        </div>

        {/* Features Section */}
        <FeatureCards />

        {/* Detailed Breakdown Section */}
        <DetailedBreakdown analysis={data} />

        {/* Featured Content Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          <Card className="p-8">
            <h3 className="text-2xl font-bold text-foreground mb-4">Automatic Alerts Adjust with Brand Guide Region</h3>
            <p className="text-foreground/70 mb-6">
              Get instant notifications when suspicious activity is detected. Smart alerts adapt to your brand region and compliance requirements for better relevance.
            </p>
            <Dialog open={alertsOpen} onOpenChange={setAlertsOpen}>
              <DialogTrigger asChild>
                <Button type="button">Set Alerts</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Alert preferences</DialogTitle>
                  <DialogDescription>
                    Store an email on this device for future in-app or email notifications when high-risk
                    patterns appear in your scans.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-2">
                  <div className="grid gap-2">
                    <Label htmlFor="alert-email">Email</Label>
                    <Input
                      id="alert-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                    />
                  </div>
                  {alertsSaved ? (
                    <p className="text-sm text-emerald-600 dark:text-emerald-400" role="status">
                      Preferences saved on this browser.
                    </p>
                  ) : null}
                </div>
                <DialogFooter className="gap-2 sm:gap-0">
                  <Button type="button" variant="outline" onClick={() => setAlertsOpen(false)}>
                    Close
                  </Button>
                  <Button type="button" onClick={saveAlertPrefs}>
                    Save preferences
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </Card>

          <div className="relative">
            <Card className="p-8 bg-gradient-to-br from-primary/5 to-primary/10">
              <div className="w-32 h-32 bg-gradient-to-br from-primary to-primary/60 rounded-full flex items-center justify-center text-white font-bold text-3xl mx-auto">
                48%
              </div>
            </Card>
          </div>
        </div>

        {/* Active Threats Section */}
        <div className="bg-foreground/95 rounded-xl p-8 mb-12 border border-white/10 shadow-sm">
          <h2 className="text-2xl font-bold text-white mb-6">Active Attack Activity</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6 min-w-0">
              {!analyzed ? (
                <>
                  <ThreatMapBlock analyzed={false} alerts={[]} />
                  <ActiveThreatsChart />
                </>
              ) : (
                <div
                  className={cn(
                    'flex flex-col gap-6 min-w-0',
                    alerts.length > 0 && 'xl:grid xl:grid-cols-2 xl:items-start xl:gap-6'
                  )}
                >
                  {alerts.length > 0 ? <ThreatMapBlock analyzed={analyzed} alerts={alerts} /> : null}
                  <div className="overflow-x-auto rounded-xl border border-white/10 min-w-0 bg-black/10">
                  <table className="min-w-full bg-transparent text-left">
                    <thead>
                      <tr>
                        <th className="py-2 px-3 text-white font-semibold">IP Address</th>
                        <th className="py-2 px-3 text-white font-semibold">Location</th>
                        <th className="py-2 px-3 text-white font-semibold">Threat type</th>
                        <th className="py-2 px-3 text-white font-semibold">Time</th>
                        <th className="py-2 px-3 text-white font-semibold">Raw log (truncated)</th>
                        <th className="py-2 px-3 text-white font-semibold">Action</th>
                        <th className="py-2 px-3 text-white font-semibold">Ban</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alerts.map((a, idx) => (
                        <tr key={`${a.ip}-${a.timestamp}-${idx}`} className="border-b border-white/10">
                          <td className="py-1.5 px-3 text-white/90 whitespace-nowrap">{a.ip}</td>
                          <td className="py-1.5 px-3 text-white/80 text-xs max-w-[9rem]" title={a.geo ? `${a.geo.lat}, ${a.geo.lng}` : undefined}>
                            {formatLocation(a.geo)}
                          </td>
                          <td className="py-1.5 px-3 text-white/90">{a.threat_type}</td>
                          <td className="py-1.5 px-3 text-white/90 whitespace-nowrap max-w-[10rem] truncate" title={a.timestamp}>
                            {a.timestamp}
                          </td>
                          <td className="py-1.5 px-3 text-white/80 text-xs max-w-md truncate font-mono" title={a.raw_log_line}>
                            {a.raw_log_line}
                          </td>
                          <td className="py-1.5 px-3">
                            <button
                              className="bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1 rounded-lg font-medium transition-colors disabled:opacity-50"
                              type="button"
                              disabled={!a.ip || a.ip === 'Unknown'}
                              onClick={() => copyUfw(a.ufw_command, a.ip)}
                              title={a.ufw_command || `sudo ufw deny from ${a.ip}`}
                            >
                              UFW
                            </button>
                          </td>
                          <td className="py-1.5 px-3 align-middle">
                            <BanIpButton ip={a.ip} threatType={a.threat_type} variant="dark" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {loading && (
                    <div className="py-4 text-white/70 text-center">Loading...</div>
                  )}
                  {!loading && alerts.length === 0 && (
                    <div className="py-4 text-white/70 text-center">No threats detected in uploaded log.</div>
                  )}
                  </div>
                </div>
              )}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white mb-4">Active Threats</h3>
              {/* If data exists, show summarized list by top threat types */}
              {!analyzed ? (
                <ThreatCards />
              ) : (
                <ul className="space-y-3">
                  {Object.keys(threatCounts).length > 0 ? (
                    Object.entries(threatCounts)
                      .sort(([, a], [, b]) => b - a)
                      .map(([type, count]) => (
                        <li key={type} className="flex justify-between items-center">
                          <span className="text-white">{type}</span>
                          <span className="font-mono text-white/80">{count}</span>
                        </li>
                      ))
                  ) : (
                    <li className="text-white/80">No threats detected.</li>
                  )}
                </ul>
              )}
            </div>
          </div>
        </div>

        <UploadCTA fileInputId={FILE_INPUT_ID} onBeforePick={clearFileInput} />

        {/* Updates & Blog Section */}
        <div className="mb-12">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-foreground mb-3">
              Updates Blogs News to Keep You Updated
            </h2>
            <p className="text-foreground/70 max-w-2xl mx-auto">
              Stay informed with the latest security threats, best practices, and industry insights for log analysis.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="p-6 overflow-hidden hover:shadow-lg transition-shadow">
              <div className="bg-gradient-to-br from-primary/20 to-primary/10 h-40 rounded-lg mb-4 flex items-center justify-center">
                <span className="text-6xl">📊</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Payment through online platform for sales categorize</h3>
              <p className="text-sm text-foreground/70">
                Secure payment processing with detailed analytics for better sales insights and reporting.
              </p>
            </Card>

            <Card className="p-6 overflow-hidden hover:shadow-lg transition-shadow">
              <div className="bg-gradient-to-br from-primary/20 to-primary/10 h-40 rounded-lg mb-4 flex items-center justify-center">
                <span className="text-6xl">🛡️</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Head out of safeguarded sales tool</h3>
              <p className="text-sm text-foreground/70">
                Your data is protected with enterprise-grade security and automated compliance checks.
              </p>
            </Card>

            <Card className="p-6 overflow-hidden hover:shadow-lg transition-shadow">
              <div className="bg-gradient-to-br from-primary/20 to-primary/10 h-40 rounded-lg mb-4 flex items-center justify-center">
                <span className="text-6xl">🔗</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Integration enabled services until online business</h3>
              <p className="text-sm text-foreground/70">
                Seamless integration with all major platforms for a unified business management experience.
              </p>
            </Card>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-foreground text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 mb-8">
            <div>
              <div className="text-2xl font-bold mb-4">LogGuard</div>
              <p className="text-white/70 text-sm">Enterprise-grade log analysis and threat detection for modern web servers.</p>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-sm uppercase tracking-wide">Product</h4>
              <ul className="space-y-2 text-white/70 text-sm">
                <li>
                  <a href="#" className="hover:text-white transition">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Pricing
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Documentation
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-sm uppercase tracking-wide">Resources</h4>
              <ul className="space-y-2 text-white/70 text-sm">
                <li>
                  <a href="#" className="hover:text-white transition">
                    Rules Library
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Support Forum
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Blog
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-sm uppercase tracking-wide">Security</h4>
              <ul className="space-y-2 text-white/70 text-sm">
                <li>
                  <a href="#" className="hover:text-white transition">
                    Security Advisories
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Compliance
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-sm uppercase tracking-wide">Company</h4>
              <ul className="space-y-2 text-white/70 text-sm">
                <li>
                  <a href="#" className="hover:text-white transition">
                    About Us
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Careers
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white transition">
                    Contact
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/20 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-white/70 text-sm">&copy; 2024 LogGuard. All rights reserved. | Enterprise Security Solution</p>
            <div className="flex gap-6">
              <a href="#" className="text-white/70 hover:text-white transition text-sm">
                Twitter
              </a>
              <a href="#" className="text-white/70 hover:text-white transition text-sm">
                GitHub
              </a>
              <a href="#" className="text-white/70 hover:text-white transition text-sm">
                LinkedIn
              </a>
              <a href="#" className="text-white/70 hover:text-white transition text-sm">
                Discord
              </a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  )
}
