'use client'

import axios from 'axios'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'

import { DashboardNav } from '@/components/dashboard-nav'
import { RequireAuth } from '@/components/require-auth'
import { UploadCTA } from '@/components/upload-cta'
import { Card } from '@/components/ui/card'
import { getApiBaseUrl } from '@/lib/api-base'
import { buildAuthHeaders, clearAuth } from '@/lib/auth'

const FILE_INPUT_ID = 'log-upload'

export type HistoryRow = {
  report_id: string
  filename: string
  threat_count: number
  total_lines: number
  timestamp: number
}

type HistoryResponse = {
  dynamodb_enabled: boolean
  items: HistoryRow[]
  message?: string
}

export default function HistoryPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<HistoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [disabledMessage, setDisabledMessage] = useState<string | null>(null)

  const clearFileInput = useCallback(() => {
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setFetchError(null)
    setDisabledMessage(null)
    try {
      const { data } = await axios.get<HistoryResponse>(`${getApiBaseUrl()}/history`, {
        headers: buildAuthHeaders(),
      })
      if (!data.dynamodb_enabled) {
        setRows([])
        setDisabledMessage(data.message ?? 'DynamoDB history is not available.')
        return
      }
      setRows(data.items ?? [])
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 401) {
        clearAuth()
        if (typeof window !== 'undefined') {
          window.location.assign(`/login?next=${encodeURIComponent('/history')}`)
        }
        return
      }
      setRows([])
      if (axios.isAxiosError(e) && e.response?.data?.detail) {
        const d = e.response.data.detail
        setFetchError(typeof d === 'string' ? d : 'History request failed.')
        return
      }
      setFetchError(`Could not reach the API at ${getApiBaseUrl()}. Is the backend running?`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    try {
      await axios.post(`${getApiBaseUrl()}/analyze`, formData, {
        headers: buildAuthHeaders(),
      })
      void loadHistory()
    } catch {
      // ignore; user can retry from Overview
    } finally {
      clearFileInput()
    }
  }

  function formatTime(ts: number) {
    if (!ts) return '—'
    return new Date(ts * 1000).toLocaleString()
  }

  return (
    <div className="min-h-screen bg-background">
      <input
        ref={fileInputRef}
        id={FILE_INPUT_ID}
        type="file"
        className="hidden"
        accept=".log,.txt,text/plain"
        onChange={handleFileChange}
      />

      <DashboardNav fileInputId={FILE_INPUT_ID} onBeforePick={clearFileInput} />

      <RequireAuth>
        <>
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              Scan history
            </h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-xl">
              Signed-in scans are stored in DynamoDB under your account. Uploads without a session are not
              listed here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="text-sm font-medium text-[#7B61FF] hover:underline shrink-0 self-start sm:self-auto"
          >
            Refresh
          </button>
        </div>

        {fetchError ? (
          <Card className="p-6 border-destructive/30 bg-destructive/5 text-destructive text-sm">
            {fetchError}
          </Card>
        ) : null}

        {!fetchError && disabledMessage ? (
          <Card className="p-6 border-amber-500/25 bg-amber-500/5 text-sm text-foreground/90 space-y-2">
            <p className="font-medium text-amber-900 dark:text-amber-200">DynamoDB is not active</p>
            <p className="text-muted-foreground">{disabledMessage}</p>
            <ul className="list-disc pl-5 text-muted-foreground space-y-1 text-xs sm:text-sm">
              <li>
                Table name defaults to <code className="font-mono">LogShield_History</code> — override
                with <code className="font-mono">LOGSHIELD_HISTORY_TABLE</code> in{' '}
                <code className="font-mono">backend/.env</code>.
              </li>
              <li>
                Partition key <code className="font-mono">user_id</code> (String) and sort key{' '}
                <code className="font-mono">report_id</code> (String). Users table{' '}
                <code className="font-mono">LogShield_Users</code> (override with{' '}
                <code className="font-mono">LOGSHIELD_USERS_TABLE</code>); partition key must be the login
                email (default attribute <code className="font-mono">email</code>; set{' '}
                <code className="font-mono">LOGSHIELD_USERS_PK_ATTR</code> if yours differs).
              </li>
              <li>
                Match <code className="font-mono">AWS_REGION</code> to the table&apos;s region; ensure
                IAM allows <code className="font-mono">DescribeTable</code>,{' '}
                <code className="font-mono">PutItem</code>, and <code className="font-mono">Query</code> or{' '}
                <code className="font-mono">Scan</code> (legacy tables with partition key{' '}
                <code className="font-mono">report_id</code>).
              </li>
              <li>
                Remove <code className="font-mono">LOGSHIELD_DISABLE_DYNAMODB</code> if set.
              </li>
            </ul>
            <Link href="/" className="inline-block text-sm font-medium text-[#7B61FF] hover:underline pt-2">
              Back to overview
            </Link>
          </Card>
        ) : null}

        {!fetchError && !disabledMessage && loading ? (
          <Card className="p-10 text-center text-muted-foreground text-sm">Loading history…</Card>
        ) : null}

        {!fetchError && !disabledMessage && !loading && rows.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground text-sm">
            No scans recorded yet. Upload a log from the header or{' '}
            <Link href="/" className="text-[#7B61FF] hover:underline">
              Overview
            </Link>
            .
          </Card>
        ) : null}

        {!fetchError && !disabledMessage && !loading && rows.length > 0 ? (
          <Card className="overflow-hidden border-border">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left">
                    <th className="px-4 py-3 font-medium text-foreground/80">Time</th>
                    <th className="px-4 py-3 font-medium text-foreground/80">File</th>
                    <th className="px-4 py-3 font-medium text-foreground/80 text-right">Threats</th>
                    <th className="px-4 py-3 font-medium text-foreground/80 text-right">Lines</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.report_id || `${r.filename}-${r.timestamp}`}
                      className="border-b border-border/80 last:border-0 hover:bg-muted/20"
                    >
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatTime(r.timestamp)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs sm:text-sm max-w-[200px] sm:max-w-md truncate">
                        {r.filename || '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.threat_count}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.total_lines}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}
          </main>

          <div className="max-w-7xl mx-auto px-4 pb-12 mt-4">
            <UploadCTA fileInputId={FILE_INPUT_ID} onBeforePick={clearFileInput} />
          </div>
        </>
      </RequireAuth>
    </div>
  )
}
