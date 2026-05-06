'use client'

import axios from 'axios'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { DashboardNav } from '@/components/dashboard-nav'
import { RequireAuth } from '@/components/require-auth'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { getApiBaseUrl } from '@/lib/api-base'
import { buildAuthHeaders, clearAuth, getStoredUser, type AuthUser } from '@/lib/auth'
import type { AnalyzeResponse } from '@/lib/log-analysis'
import { persistAnalysis } from '@/lib/log-analysis'

const FILE_INPUT_ID = 'log-upload'

export default function AccountPage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)

  useEffect(() => {
    setUser(getStoredUser())
    function onAuth() {
      setUser(getStoredUser())
    }
    window.addEventListener('logguard-auth', onAuth)
    return () => window.removeEventListener('logguard-auth', onAuth)
  }, [])

  const clearFileInput = useCallback(() => {
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const resp = await axios.post<AnalyzeResponse>(`${getApiBaseUrl()}/analyze`, formData, {
        headers: buildAuthHeaders(),
      })
      persistAnalysis(resp.data, file.name)
    } catch {
      setUploadError(`Upload failed. Is the API running at ${getApiBaseUrl()} ?`)
    } finally {
      setUploading(false)
      clearFileInput()
    }
  }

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

      <RequireAuth>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <div>
              <p className="text-sm font-medium text-primary mb-1">Account</p>
              <h1 className="text-3xl font-bold text-foreground tracking-tight">Your workspace</h1>
              <p className="text-foreground/60 mt-2 max-w-2xl">
                Signed in as <span className="font-medium text-foreground">{user?.email ?? '…'}</span>. Uploads
                from this browser count toward your DynamoDB scan history when the API is configured.
              </p>
            </div>
            <div className="flex flex-col sm:items-end gap-2 shrink-0 self-start sm:self-auto">
              <Link href="/history" className="text-sm font-medium text-primary hover:underline">
                Your scan history
              </Link>
              <Link href="/" className="text-sm font-medium text-primary hover:underline">
                ← Back to overview
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  clearAuth()
                  router.push('/login')
                  router.refresh()
                }}
              >
                Sign out
              </Button>
            </div>
          </div>

          {uploadError ? (
            <Card className="p-4 border-destructive/30 bg-destructive/5 text-destructive text-sm mb-6" role="alert">
              {uploadError}
            </Card>
          ) : null}

          <Card className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="font-medium text-foreground">Upload a new log</p>
              <p className="text-sm text-foreground/60">
                Use <strong>Upload Logs</strong> in the header, then open your results in the Threats page.
              </p>
            </div>
            <Button asChild disabled={uploading} className="shrink-0">
              <Link href="/threats">{uploading ? 'Analyzing…' : 'Open threat report'}</Link>
            </Button>
          </Card>
        </div>
      </RequireAuth>
    </main>
  )
}

