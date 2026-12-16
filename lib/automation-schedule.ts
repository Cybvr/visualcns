// When automations run. No Firebase imports: the cron job and the page both use this.

/** Automations saved before times could be chosen run at this hour, UTC. */
const DEFAULT_HOUR_UTC = 8

const STEP = 15 * 60_000
const DAY = 24 * 60 * 60_000

export const WEEKDAYS = [
  { day: 1, label: "Monday" },
  { day: 2, label: "Tuesday" },
  { day: 3, label: "Wednesday" },
  { day: 4, label: "Thursday" },
  { day: 5, label: "Friday" },
  { day: 6, label: "Saturday" },
  { day: 0, label: "Sunday" },
]

export interface Schedule {
  /** 0 for Sunday. No days means every day. */
  days?: number[]
  /** 0 to 23, in timeZone. */
  hour?: number
  timeZone?: string
}

const viewerTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"

/** "9:00 AM", written the way the viewer writes times. */
export function hourLabel(hour: number) {
  return new Date(2026, 0, 1, hour).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
}

/** The hour and zone an automation runs in. Without a saved time, the default hour in the viewer's zone. */
export function scheduleTime(schedule?: Schedule): { hour: number; timeZone: string } {
  if (typeof schedule?.hour === "number" && schedule.timeZone) return { hour: schedule.hour, timeZone: schedule.timeZone }
  return { hour: new Date(Date.UTC(2026, 0, 1, DEFAULT_HOUR_UTC)).getHours(), timeZone: viewerTimeZone() }
}

/** Whether the zone's clock reads the same as the viewer's right now. */
function sameClock(timeZone: string) {
  const now = new Date()
  const clock = (zone?: string) => now.toLocaleString("en-US", { timeZone: zone })
  return clock(timeZone) === clock()
}

/** "Every day, around 9:00 AM". Names the timezone when its clock differs from the viewer's. */
export function scheduleLabel(schedule?: Schedule) {
  const { hour, timeZone } = scheduleTime(schedule)
  const chosen = WEEKDAYS.filter((item) => schedule?.days?.includes(item.day)).map((item) => item.label)
  const days = chosen.length && chosen.length < 7 ? chosen.join(", ") : "Every day"
  return `${days}, around ${hourLabel(hour)}${sameClock(timeZone) ? "" : ` (${timeZone.replace(/_/g, " ")})`}`
}

/** Tests whether a moment is one of the schedule's start times. */
function startsAt(schedule?: Schedule) {
  const saved = typeof schedule?.hour === "number" && schedule.timeZone
  const hour = saved ? schedule.hour : DEFAULT_HOUR_UTC
  const days = Array.isArray(schedule?.days) ? schedule.days : []
  const format = new Intl.DateTimeFormat("en-US", { timeZone: saved || "UTC", weekday: "long", hour: "numeric", minute: "numeric", hourCycle: "h23" })
  return (at: number) => {
    const parts = Object.fromEntries(format.formatToParts(at).map((part) => [part.type, part.value]))
    if (Number(parts.hour) !== hour || Number(parts.minute) !== 0) return false
    return !days.length || days.includes(WEEKDAYS.find((item) => item.label === parts.weekday)?.day ?? -1)
  }
}

/** The latest start time in the past day, if there was one. */
export function lastStart(schedule?: Schedule, now = new Date()) {
  const matches = startsAt(schedule)
  const latest = Math.floor(now.getTime() / STEP) * STEP
  for (let at = latest; at > latest - DAY; at -= STEP) if (matches(at)) return new Date(at)
  return null
}

export function nextRun(schedule?: Schedule, now = new Date()) {
  const matches = startsAt(schedule)
  const first = (Math.floor(now.getTime() / STEP) + 1) * STEP
  for (let at = first; at <= first + 8 * DAY; at += STEP) if (matches(at)) return new Date(at)
  return null
}
