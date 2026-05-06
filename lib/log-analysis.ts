export type AnalyzeSummary = {
  total_lines: number
  total_threats: number
  threat_distribution: Record<string, number>
}

export type AlertGeo = {
  lat: number
  lng: number
  city: string
  country: string
}

export type SecurityAlert = {
  ip: string
  timestamp: string
  threat_type: string
  raw_log_line: string
  ufw_command: string
  geo?: AlertGeo
}

export type AnalyzeResponse = {
  summary: AnalyzeSummary
  alerts: SecurityAlert[]
}

const STORAGE_KEY = 'logguard:lastAnalysis'
const FILENAME_KEY = 'logguard:lastFilename'
const ANALYZED_AT_KEY = 'logguard:lastAnalyzedAt'

export function persistAnalysis(data: AnalyzeResponse, filename: string) {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    sessionStorage.setItem(FILENAME_KEY, filename)
    sessionStorage.setItem(ANALYZED_AT_KEY, String(Date.now()))
  } catch {
    // quota or private mode
  }
}

export function loadPersistedAnalysis():
  | { data: AnalyzeResponse; filename: string; analyzedAt: number | null }
  | null {
  if (typeof window === 'undefined') return null
  const raw = sessionStorage.getItem(STORAGE_KEY)
  const filename = sessionStorage.getItem(FILENAME_KEY) ?? 'upload'
  const atRaw = sessionStorage.getItem(ANALYZED_AT_KEY)
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as AnalyzeResponse
    if (!data?.summary || !Array.isArray(data.alerts)) return null
    return {
      data,
      filename,
      analyzedAt: atRaw ? Number(atRaw) : null,
    }
  } catch {
    return null
  }
}
