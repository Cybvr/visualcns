// When automations run. No Firebase imports: the daily job and the page both use this.

/** The hour the daily job runs, UTC. Matches invoice-reminders in vercel.json. */
export const RUN_HOUR_UTC = 8

export const WEEKDAYS = [
  { day: 1, label: "Monday" },
  { day: 2, label: "Tuesday" },
  { day: 3, label: "Wednesday" },
  { day: 4, label: "Thursday" },
  { day: 5, label: "Friday" },
  { day: 6, label: "Saturday" },
  { day: 0, label: "Sunday" },
]

/** No saved days means every day. */
export function runsOnDay(days: unknown, date: Date) {
  return !Array.isArray(days) || days.length === 0 || days.includes(date.getUTCDay())
}

/** "Every day" or "Monday, Friday", with the time in the viewer's own timezone. */
export function scheduleLabel(days?: number[]) {
  const time = new Date(Date.UTC(2026, 0, 1, RUN_HOUR_UTC)).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
  const chosen = WEEKDAYS.filter((item) => days?.includes(item.day)).map((item) => item.label)
  return `${chosen.length && chosen.length < 7 ? chosen.join(", ") : "Every day"}, around ${time}`
}

export function nextRun(days?: number[], now = new Date()) {
  for (let offset = 0; offset <= 7; offset++) {
    const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset, RUN_HOUR_UTC))
    if (at > now && runsOnDay(days, at)) return at
  }
  return null
}
