/**
 * Local ban list (browser). Matches threat types produced by backend/parser.py.
 */
const STORAGE_KEY = 'logguard:bannedIps'
export const IP_BAN_CHANGED_EVENT = 'logguard-ip-ban'

/** Path / injection style threats — highest severity for offering Ban. */
const HIGH_MALICIOUS_TYPES = new Set(['SQL Injection', 'XSS', 'Bot Recon'])

/** Brute force is also malicious; include for Ban eligibility. */
const BAN_ELIGIBLE_TYPES = new Set([...HIGH_MALICIOUS_TYPES, 'Brute Force'])

export function shouldOfferIpBan(threatType: string): boolean {
  return BAN_ELIGIBLE_TYPES.has(threatType.trim())
}

function loadSet(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw) as unknown
    if (!Array.isArray(arr)) return new Set()
    return new Set(arr.filter((x): x is string => typeof x === 'string' && x.length > 0))
  } catch {
    return new Set()
  }
}

function saveSet(ips: Set<string>) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ips]))
  } catch {
    // quota / private mode
  }
}

export function emitIpBanChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(IP_BAN_CHANGED_EVENT))
}

export function banIp(ip: string) {
  const trimmed = ip.trim()
  if (!trimmed || trimmed === 'Unknown') return
  const s = loadSet()
  s.add(trimmed)
  saveSet(s)
  emitIpBanChanged()
}

export function isIpBanned(ip: string): boolean {
  return loadSet().has(ip.trim())
}

export function unbanIp(ip: string) {
  const trimmed = ip.trim()
  const s = loadSet()
  s.delete(trimmed)
  saveSet(s)
  emitIpBanChanged()
}
