/**
 * Base URL for the LogGuard FastAPI backend (POST /analyze, GET /history, etc.).
 * In production set NEXT_PUBLIC_API_URL (no trailing slash), e.g. https://api.example.com
 */
export function getApiBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL?.trim()
  if (url) return url.replace(/\/$/, '')
  return 'http://localhost:8000'
}
