// No Firebase imports: the server and the chat both use this.

/** Messages Gaia sent by itself, at a time you agreed, have ids that start like this. */
export const LATER_ID = "later-"

type Line = { id: string | number }

/**
 * The chat as one side has it, plus any message Gaia sent by itself that only the other
 * side has. Each goes after the message it followed. One whose neighbour is gone
 * belongs to a part of the chat that is no longer kept.
 */
export function withLaterMessages<T extends Line>(messages: T[], other: T[]): T[] {
  const merged = [...messages]
  other.forEach((message, index) => {
    const id = String(message.id)
    if (!id.startsWith(LATER_ID) || merged.some((item) => String(item.id) === id)) return
    const before = other[index - 1]
    if (!before) {
      merged.unshift(message)
      return
    }
    const at = merged.findIndex((item) => String(item.id) === String(before.id))
    if (at !== -1) merged.splice(at + 1, 0, message)
  })
  return merged
}

export const REPEATS = ["daily", "weekdays", "weekly", "monthly"] as const
export type Repeat = (typeof REPEATS)[number]

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/

export function validTimeZone(value: unknown): string {
  if (typeof value !== "string" || !value) return "UTC"
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value })
    return value
  } catch {
    return "UTC"
  }
}

/** What a clock in this zone reads at a moment, as if it were UTC. */
function wallTime(at: number, timeZone: string) {
  const format = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" })
  const part = Object.fromEntries(format.formatToParts(at).map((item) => [item.type, Number(item.value)]))
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second)
}

/** The moment a clock in this zone reads "2026-12-28T09:00". Null when that isn't a date and time. */
export function momentOf(local: string, timeZone: string): number | null {
  const match = LOCAL.exec(local)
  if (!match) return null
  const [year, month, day, hour, minute] = match.slice(1).map(Number)
  const wall = Date.UTC(year, month - 1, day, hour, minute)
  const check = new Date(wall)
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59) return null
  // Twice, because the first guess can land on the other side of a clock change.
  let at = wall
  for (let pass = 0; pass < 2; pass++) at = wall - (wallTime(at, timeZone) - at)
  return at
}

/** "2026-12-28T09:00" on a clock in this zone. */
export const localTime = (at: number, timeZone: string) => new Date(wallTime(at, timeZone)).toISOString().slice(0, 16)

/** The next time after now, by the clock in its own zone, so 9:00 stays 9:00 when clocks change. */
export function nextTime(first: string, repeat: Repeat, timeZone: string, now: number): number {
  const [year, month, day, hour, minute] = LOCAL.exec(first)!.slice(1).map(Number)
  // Start near now rather than at the first time, which may be long ago.
  const daysPast = Math.max(0, Math.floor((now - Date.UTC(year, month - 1, day, hour, minute)) / 86_400_000) - 2)
  const step = repeat === "weekly" ? 7 : 1
  for (let count = repeat === "monthly" ? 1 : Math.max(1, Math.floor(daysPast / step)); ; count++) {
    // A monthly one on the 31st comes on the last day of shorter months.
    const wall = repeat === "monthly"
      ? new Date(Date.UTC(year, month - 1 + count, Math.min(day, new Date(Date.UTC(year, month + count, 0)).getUTCDate()), hour, minute))
      : new Date(Date.UTC(year, month - 1, day + count * step, hour, minute))
    if (repeat === "weekdays" && (wall.getUTCDay() === 0 || wall.getUTCDay() === 6)) continue
    const at = momentOf(wall.toISOString().slice(0, 16), timeZone)
    if (at !== null && at > now) return at
  }
}
