const TOKEN_KEY = 'logguard:accessToken'
const USER_KEY = 'logguard:user'

export type AuthUser = { user_id: string; email: string }

export function emitAuthChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event('logguard-auth'))
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    const u = JSON.parse(raw) as AuthUser
    if (u && typeof u.user_id === 'string' && typeof u.email === 'string') return u
  } catch {
    // ignore
  }
  return null
}

export function setAuth(token: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
  emitAuthChanged()
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
  emitAuthChanged()
}

/** Merge into axios request headers; safe with FormData (do not set Content-Type). */
export function buildAuthHeaders(): Record<string, string> {
  const t = getStoredToken()
  if (!t) return {}
  return { Authorization: `Bearer ${t}` }
}
