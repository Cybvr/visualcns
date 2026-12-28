// No Firebase imports: the server and the chat both use this.

/** The Gaia chat: each person's one lasting chat, the same in every company they work with. */
export const HOME_CHAT_ID = "gaia-home"

/** The cards under Gaia's greeting in the Gaia chat. */
export const STARTERS = ["Find new customers", "Improve AI visibility", "Create a campaign"]

/** A chat the Gaia chat points to. */
export type HomeChatLink = { id: string; companyId: string; company: string; slug: string; title: string }

export type HomeJobState = "working" | "needs" | "done" | "stopped"

/** How a chat opened from the Gaia chat is going. `at` is when that last changed. */
export type HomeJob = HomeChatLink & { state: HomeJobState; at: number }

export const JOB_STATES: Record<HomeJobState, string> = { working: "Working", needs: "Needs you", done: "Done", stopped: "Stopped" }

/** "Good evening, Jide." and the question under it. */
export function greetingFor(hour: number, firstName: string) {
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  return `${greeting}${firstName ? `, ${firstName}` : ""}.\n\nWhat would you like to work on today?`
}

const HOUR_MS = 3_600_000

/** "Yesterday 08:06", for the first message of a day and after a quiet hour. Empty when none is needed. */
export function timeLabel(at: number | undefined, before: number | undefined, now: number) {
  if (!at) return ""
  const day = (time: number) => new Date(time).setHours(0, 0, 0, 0)
  if (before && day(before) === day(at) && at - before < HOUR_MS) return ""
  // Rounded, as a day is an hour longer or shorter when the clocks change.
  const ago = Math.round((day(now) - day(at)) / (24 * HOUR_MS))
  const date = new Date(at)
  const name = ago <= 0 ? "Today" : ago === 1 ? "Yesterday" : ago < 7
    ? date.toLocaleDateString("en-GB", { weekday: "long" })
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(date.getFullYear() !== new Date(now).getFullYear() ? { year: "numeric" } : {}) })
  return `${name} ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
}
