'use client'

import axios from 'axios'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'

import { DashboardNav } from '@/components/dashboard-nav'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getApiBaseUrl } from '@/lib/api-base'
import { setAuth, type AuthUser } from '@/lib/auth'

type AuthResponse = {
  access_token: string
  token_type: string
  user: AuthUser
}

function formatApiError(err: unknown, fallback: string): string {
  if (!axios.isAxiosError(err)) return fallback
  const d = err.response?.data?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d)) {
    const parts = d.map((x: { msg?: string }) => x?.msg).filter(Boolean) as string[]
    if (parts.length) return parts.join(' ')
  }
  return fallback
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = searchParams.get('next') || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submitSignIn(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { data } = await axios.post<AuthResponse>(`${getApiBaseUrl()}/auth/signin`, {
        email,
        password,
      })
      setAuth(data.access_token, data.user)
      router.replace(next.startsWith('/') ? next : '/')
    } catch (err: unknown) {
      setError(
        formatApiError(err, `Could not reach the API at ${getApiBaseUrl()}. Is the backend running?`)
      )
    } finally {
      setBusy(false)
    }
  }

  async function submitSignUp(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { data } = await axios.post<AuthResponse>(`${getApiBaseUrl()}/auth/signup`, {
        email,
        password,
      })
      setAuth(data.access_token, data.user)
      router.replace(next.startsWith('/') ? next : '/')
    } catch (err: unknown) {
      setError(
        formatApiError(err, `Could not reach the API at ${getApiBaseUrl()}. Is the backend running?`)
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <DashboardNav />

      <main className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex justify-center mb-4" aria-label="LogGuard home">
            <Image
              src="/logshield-logo.png"
              alt="LogGuard."
              width={400}
              height={224}
              className="h-12 w-auto object-contain"
            />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Sign in to your workspace</h1>
          <p className="text-sm text-muted-foreground mt-2">
            History and account are available after you sign in. Upload and threats stay available for everyone.
          </p>
        </div>

        <Card className="p-6 shadow-sm border-border">
          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Sign up</TabsTrigger>
            </TabsList>

            {error ? (
              <div
                className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            <TabsContent value="signin" className="mt-0">
              <form className="space-y-4" onSubmit={submitSignIn}>
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? 'Signing in…' : 'Sign in'}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup" className="mt-0">
              <form className="space-y-4" onSubmit={submitSignUp}>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? 'Creating account…' : 'Create account'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <p className="text-center text-xs text-muted-foreground mt-6">
            <Link href="/" className="text-primary hover:underline">
              Continue without signing in
            </Link>
          </p>
        </Card>
      </main>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-muted-foreground text-sm">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  )
}
