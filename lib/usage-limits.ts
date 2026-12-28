/*
 * Gaia's usage limits. Each one starts when the company next uses AI and is full again
 * once its time is up: a 5-hour limit, and a bigger weekly limit on top.
 */

const HOUR = 60 * 60 * 1000
export const SESSION_MS = 5 * HOUR
export const WEEK_MS = 7 * 24 * HOUR

/** How long until a limit resets, e.g. "in 3 hours". */
export function resetsIn(at: number, now = Date.now()) {
  const minutes = Math.max(1, Math.ceil((at - now) / 60_000))
  const say = (count: number, unit: string) => `in ${count} ${unit}${count === 1 ? "" : "s"}`
  if (minutes < 60) return say(minutes, "minute")
  const hours = Math.round(minutes / 60)
  return hours < 24 ? say(hours, "hour") : say(Math.round(hours / 24), "day")
}
