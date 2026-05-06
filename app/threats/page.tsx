'use client'

import axios from 'axios'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { DashboardNav } from '@/components/dashboard-nav'
import { RequestTrendsChart } from '@/components/request-trends-chart'
import { StatCard } from '@/components/stat-card'
import { TrafficDonutChart } from '@/components/traffic-donut-chart'
import { BanIpButton } from '@/components/ban-ip-button'
import { FilePickerTrigger } from '@/components/file-picker-trigger'
import { UploadCTA } from '@/components/upload-cta'
import { Card } from '@/components/ui/card'
import { getApiBaseUrl } from '@/lib/api-base'
import { buildAuthHeaders } from '@/lib/auth'
import {
  type AlertGeo,
  type AnalyzeResponse,
  loadPersistedAnalysis,
  persistAnalysis,
} from '@/lib/log-analysis'

const FILE_INPUT_ID = 'log-upload'

export default function ThreatsAnalysisPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [payload, setPayload] = useState<{
    data: AnalyzeResponse
    filename: string
    analyzedAt: number | null
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<string>('all')

  useEffect(() => {
    setPayload(loadPersistedAnalysis())
  }, [])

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
      persistAnalysis(resp.data, file.name)
      setPayload({
        data: resp.data,
        filename: file.name,
        analyzedAt: Date.now(),
      })
      setTypeFilter('all')
    } catch {
      setUploadError(`Upload failed. Is the API running at ${getApiBaseUrl()} ?`)
    } finally {
      setLoading(false)
    }
  }

  const summary = payload?.data.summary
  const alerts = payload?.data.alerts ?? []

  const threatTypes = useMemo(() => {
    const d = summary?.threat_distribution
    return d ? Object.keys(d).sort((a, b) => d[b]! - d[a]!) : []
  }, [summary])

  const filteredAlerts = useMemo(() => {
    if (typeFilter === 'all') return alerts
    return alerts.filter((a) => a.threat_type === typeFilter)
  }, [alerts, typeFilter])

  const uniqueIps = useMemo(
    () => new Set(alerts.map((a) => a.ip)).size,
    [alerts]
  )

  const threatCounts = summary?.threat_distribution ?? {}
  const chartDonutData =
    Object.keys(threatCounts).length > 0 ? threatCounts : undefined

  const chartTrendsData = useMemo(() => {
    if (!alerts.length) return undefined
    const buckets: Record<string, number> = {}
    for (const a of alerts) {
      const k = a.timestamp?.split(':')[0] || 'Unknown'
      buckets[k] = (buckets[k] || 0) + 1
    }
    return buckets
  }, [alerts])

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

  const analyzedAtLabel = payload?.analyzedAt
    ? new Date(payload.analyzedAt).toLocaleString()
    : null

  return (
    <main className="min-h-screen bg-background">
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-medium text-primary mb-1">Detailed analysis</p>
            <h1 className="text-3xl font-bold text-foreground tracking-tight">Threat report</h1>
            <p className="text-foreground/60 mt-2 max-w-2xl">
              Full alert list, raw log lines, and UFW commands from your last upload (.log, .json, or
              .csv). Upload again from the nav or below to refresh this page.
            </p>
          </div>
          <Link
            href="/"
            className="text-sm font-medium text-primary hover:underline shrink-0 self-start sm:self-auto"
          >
            ← Back to overview
          </Link>
        </div>

        {!payload ? (
          <Card className="p-10 text-center max-w-xl mx-auto">
            <h2 className="text-lg font-semibold text-foreground mb-2">No analysis yet</h2>
            <p className="text-foreground/70 text-sm mb-6">
              Upload a log file from the dashboard (Overview) or use <strong>Upload Logs</strong> in the
              bar above, then return here to see the detailed report.
            </p>
            <FilePickerTrigger
              fileInputId={FILE_INPUT_ID}
              onBeforePick={clearFileInput}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 cursor-pointer select-none"
            >
              Choose file to analyze
            </FilePickerTrigger>
          </Card>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 mb-6 text-sm text-foreground/70">
              <span className="font-medium text-foreground">Source file</span>
              <span className="font-mono bg-muted px-2 py-0.5 rounded">{payload.filename}</span>
              {analyzedAtLabel ? (
                <span className="text-foreground/50">· Analyzed {analyzedAtLabel}</span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <StatCard
                label="TOTAL LINES"
                value={loading ? '...' : summary!.total_lines.toLocaleString()}
                description="Rows processed"
              />
              <StatCard
                label="TOTAL THREATS"
                value={loading ? '...' : summary!.total_threats.toLocaleString()}
                description="Alert entries"
              />
              <StatCard
                label="UNIQUE IPs"
                value={loading ? '...' : uniqueIps.toLocaleString()}
                description="Distinct source addresses"
              />
              <StatCard
                label="THREAT LEVEL"
                value={
                  loading
                    ? '...'
                    : summary!.total_threats > 100
                      ? 'High'
                      : summary!.total_threats > 10
                        ? 'Medium'
                        : 'Low'
                }
                description="Based on alert volume"
                variant="highlight"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <TrafficDonutChart data={chartDonutData} />
              <RequestTrendsChart data={chartTrendsData} />
            </div>

            <Card className="p-6 mb-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                <h2 className="text-lg font-semibold text-foreground">All alerts</h2>
                <div className="flex items-center gap-2">
                  <label htmlFor="threat-filter" className="text-sm text-foreground/60 shrink-0">
                    Filter by type
                  </label>
                  <select
                    id="threat-filter"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="border border-border rounded-md bg-background text-foreground text-sm px-3 py-2 min-w-[12rem]"
                  >
                    <option value="all">All types ({alerts.length})</option>
                    {threatTypes.map((t) => (
                      <option key={t} value={t}>
                        {t} ({threatCounts[t]})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="py-3 px-3 font-semibold text-foreground">IP</th>
                      <th className="py-3 px-3 font-semibold text-foreground">Location</th>
                      <th className="py-3 px-3 font-semibold text-foreground">Threat type</th>
                      <th className="py-3 px-3 font-semibold text-foreground">Timestamp</th>
                      <th className="py-3 px-3 font-semibold text-foreground min-w-[14rem]">
                        Raw log line
                      </th>
                      <th className="py-3 px-3 font-semibold text-foreground">UFW</th>
                      <th className="py-3 px-3 font-semibold text-foreground">Ban</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAlerts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 px-3 text-center text-foreground/60">
                          {alerts.length === 0
                            ? 'No threats detected in this file.'
                            : 'No alerts for the selected filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredAlerts.map((a, idx) => (
                        <tr key={`${a.ip}-${a.timestamp}-${idx}`} className="border-t border-border">
                          <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">{a.ip}</td>
                          <td className="py-3 px-3 text-xs max-w-[10rem]" title={a.geo ? `${a.geo.lat}, ${a.geo.lng}` : undefined}>
                            {formatLocation(a.geo)}
                          </td>
                          <td className="py-3 px-3">{a.threat_type}</td>
                          <td className="py-3 px-3 text-xs text-foreground/80 max-w-[12rem] break-all">
                            {a.timestamp}
                          </td>
                          <td className="py-3 px-3 align-top">
                            <pre className="text-xs font-mono whitespace-pre-wrap break-all text-foreground/90 max-h-36 overflow-y-auto bg-muted/30 p-2 rounded-md">
                              {a.raw_log_line}
                            </pre>
                          </td>
                          <td className="py-3 px-3 align-top">
                            <button
                              type="button"
                              className="rounded-md bg-primary text-primary-foreground text-xs font-medium px-2 py-1.5 hover:bg-primary/90 disabled:opacity-50"
                              disabled={!a.ip || a.ip === 'Unknown'}
                              onClick={() => copyUfw(a.ufw_command, a.ip)}
                              title={a.ufw_command || `sudo ufw deny from ${a.ip}`}
                            >
                              Copy rule
                            </button>
                            {a.ufw_command ? (
                              <p className="text-[10px] text-foreground/50 mt-1 max-w-[9rem] break-all font-mono">
                                {a.ufw_command}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-3 px-3 align-top">
                            <BanIpButton ip={a.ip} threatType={a.threat_type} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            <UploadCTA fileInputId={FILE_INPUT_ID} onBeforePick={clearFileInput} />
          </>
        )}
      </div>
    </main>
  )
}
