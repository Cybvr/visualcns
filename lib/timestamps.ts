import { Timestamp } from "firebase/firestore"

/**
 * Firestore normally hands back `createdAt` as a Timestamp instance, but data
 * written by other means (imports, the Console, an older schema) can come back
 * as a plain `{seconds, nanoseconds}` object, a Date, a number, or a string.
 * This coerces any of those to epoch millis so `.toMillis()` never throws.
 */
export function tsToMillis(value: unknown): number {
  if (!value) return 0
  if (value instanceof Timestamp) return value.toMillis()
  if (value instanceof Date) return value.getTime()
  if (typeof value === "number") return value
  if (typeof value === "string") {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? 0 : parsed
  }
  if (typeof value === "object") {
    const obj = value as { seconds?: number; _seconds?: number; nanoseconds?: number }
    const seconds = obj.seconds ?? obj._seconds
    if (typeof seconds === "number") return seconds * 1000 + Math.floor((obj.nanoseconds ?? 0) / 1e6)
  }
  return 0
}

/** Format a Firestore-ish timestamp value as a short date, or "—" if absent. */
export function formatTimestamp(value: unknown): string {
  const millis = tsToMillis(value)
  if (!millis) return "—"
  return new Date(millis).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}
