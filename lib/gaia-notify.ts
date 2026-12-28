// No Firebase imports: the server and the dashboard both use this.

export type QuietHours = { on?: boolean; from?: string; to?: string }

export const QUIET_FROM = "23:00"
export const QUIET_TO = "08:00"
const isTime = (value: unknown): value is string => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

/** Someone's quiet hours, 23:00 to 08:00 until they choose. */
export const quietHours = (saved: QuietHours | undefined) => ({
  on: saved?.on !== false,
  from: isTime(saved?.from) ? saved.from : QUIET_FROM,
  to: isTime(saved?.to) ? saved.to : QUIET_TO,
})

/** Whether a time on their own clock, "23:30", is in their quiet hours. They can run past midnight. */
export function isQuiet(saved: QuietHours | undefined, time: string) {
  const { on, from, to } = quietHours(saved)
  if (!on || from === to) return false
  return from < to ? time >= from && time < to : time >= from || time < to
}
