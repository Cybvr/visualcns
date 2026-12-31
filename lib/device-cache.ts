import { Timestamp } from "firebase/firestore"

/*
 * What the app last showed, kept on this device so it opens at once next time and
 * refreshes underneath. It only holds what the signed-in person could already see,
 * and is wiped when they sign out. Someone who chose not to stay signed in gets
 * nothing saved.
 */
const PREFIX = "gaia-cache:v1:"
const SESSION_ONLY = "gaia-session-only"
const MAX_LENGTH = 1_500_000

type Encoded = string | number | boolean | null | Encoded[] | { [key: string]: Encoded }

function encode(value: unknown): Encoded | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (value instanceof Timestamp) return { $time: [value.seconds, value.nanoseconds] }
  if (Array.isArray(value)) return value.map((item) => encode(item) ?? null)
  if (typeof value !== "object") return undefined
  const result: { [key: string]: Encoded } = {}
  for (const [key, item] of Object.entries(value)) {
    const encoded = encode(item)
    if (encoded !== undefined) result[key] = encoded
  }
  return result
}

function decode(value: Encoded): unknown {
  if (Array.isArray(value)) return value.map(decode)
  if (!value || typeof value !== "object") return value
  if (Array.isArray(value.$time)) return new Timestamp(Number(value.$time[0]), Number(value.$time[1]))
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decode(item)]))
}

/** The value as saved text, which also serves to compare two values. */
export const serialize = (value: unknown) => JSON.stringify(encode(value) ?? null)

export function readDevice<T>(key: string): T | null {
  try {
    const saved = window.localStorage.getItem(PREFIX + key)
    return saved ? decode(JSON.parse(saved) as Encoded) as T : null
  } catch {
    return null
  }
}

export function saveDevice(key: string, value: unknown) {
  try {
    if (window.sessionStorage.getItem(SESSION_ONLY)) return
    const text = serialize(value)
    // Too big to keep: better nothing than an old copy that never updates.
    if (text.length > MAX_LENGTH) window.localStorage.removeItem(PREFIX + key)
    else window.localStorage.setItem(PREFIX + key, text)
  } catch {
    forgetDevice(key)
  }
}

export function forgetDevice(key: string) {
  try { window.localStorage.removeItem(PREFIX + key) } catch { /* Storage is blocked, so nothing was saved. */ }
}

/** Wipes everything saved, on signing out. */
export function clearDevice() {
  try {
    for (const key of Object.keys(window.localStorage)) if (key.startsWith("gaia-cache:")) window.localStorage.removeItem(key)
  } catch { /* Storage is blocked, so nothing was saved. */ }
}

/** Whether the open sign-in ends with this tab. */
export function isSessionOnly() {
  try { return Boolean(window.sessionStorage.getItem(SESSION_ONLY)) } catch { return false }
}

/** Whether this sign-in should leave anything on the device. */
export function setKeepOnDevice(keep: boolean) {
  try {
    if (keep) window.sessionStorage.removeItem(SESSION_ONLY)
    else {
      window.sessionStorage.setItem(SESSION_ONLY, "1")
      clearDevice()
    }
  } catch { /* Storage is blocked, so nothing is saved either way. */ }
}

/** Where the app opens for this person, so the next launch goes straight there. */
export const START_PAGE = "start-page"
