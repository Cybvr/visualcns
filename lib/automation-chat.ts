// An automation's own chat: three questions set it up, and changes made in
// Settings show up here. Kept apart from the project, which is public.

import { doc, onSnapshot, setDoc } from "firebase/firestore"

import { db } from "@/lib/firebase"
import { hourLabel, WEEKDAYS } from "@/lib/automation-schedule"
import { AUTOMATION_CONTENT, AUTOMATION_JOBS, jobFromRequest, type AutomationContentType } from "@/lib/automations"
import type { Project } from "@/lib/projects"

export type ChatLine = { id: string; role: "assistant" | "user" | "event"; text: string; at: string; key?: string }
/** Which question the chat is waiting on. */
export type ChatStep = "job" | "content" | "schedule" | "done"
export type AutomationChatDoc = { companyId: string; step: ChatStep; lines: ChatLine[] }
export type Automation = NonNullable<Project["automation"]>
export type NamedItem = { id: string; title: string }

export const QUESTIONS: Record<Exclude<ChatStep, "done">, string> = {
  job: "What should this automation do?",
  content: "What should it work with?",
  schedule: "How often should it run?",
}

const lineId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)
export const line = (role: ChatLine["role"], text: string, key?: string): ChatLine => ({ id: lineId(), role, text, at: new Date().toISOString(), ...(key ? { key } : {}) })

export function watchAutomationChat(projectId: string, onChange: (chat: AutomationChatDoc | null) => void, onError: (error: Error) => void) {
  return onSnapshot(doc(db, "automationChats", projectId), (snapshot) => onChange(snapshot.exists() ? snapshot.data() as AutomationChatDoc : null), onError)
}

export function saveAutomationChat(projectId: string, chat: AutomationChatDoc) {
  return setDoc(doc(db, "automationChats", projectId), { ...chat, lines: chat.lines.slice(-200) })
}

/** The first chat for an automation: the first open question, or a summary if it is already set up. */
export function startingChat(project: Project, companyId: string, items: NamedItem[] | null): AutomationChatDoc {
  const automation = project.automation
  if (!automation?.job) return { companyId, step: "job", lines: [line("assistant", QUESTIONS.job)] }
  if (automation.days || automation.manual) return { companyId, step: "done", lines: [line("assistant", summary(automation, items))] }
  return { companyId, step: "content", lines: [line("assistant", QUESTIONS.content)] }
}

/** "Lagos, Nairobi and Accra", or "A, B, C and 4 more". */
export function nameList(names: string[]) {
  if (names.length <= 1) return names[0] ?? ""
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names
  return `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`
}

export function contentType(automation: Automation): AutomationContentType {
  if (automation.content?.type) return automation.content.type
  const types = Object.keys(AUTOMATION_CONTENT) as AutomationContentType[]
  return types.find((type) => AUTOMATION_CONTENT[type].job === automation.job) ?? "posts"
}

export function targetText(automation: Automation, items: NamedItem[] | null) {
  const { plural } = AUTOMATION_CONTENT[contentType(automation)]
  const ids = automation.content?.ids
  if (!ids) return `all ${plural}`
  if (!ids.length) return `no ${plural}`
  const names = ids.map((id) => items?.find((item) => item.id === id)?.title).filter((name): name is string => Boolean(name))
  return names.length === ids.length ? `${ids.length} ${ids.length === 1 ? AUTOMATION_CONTENT[contentType(automation)].singular : plural}: ${nameList(names)}` : `${ids.length} ${plural}`
}

export function whenText(automation: Automation) {
  if (automation.manual) return "only when you run it"
  const days = automation.days ?? []
  const time = automation.hour === undefined ? "" : ` at ${hourLabel(automation.hour)}`
  if (!days.length || days.length === 7) return `every day${time}`
  if (days.length === 5 && [1, 2, 3, 4, 5].every((day) => days.includes(day))) return `on weekdays${time}`
  const names = WEEKDAYS.filter((item) => days.includes(item.day)).map((item) => item.label)
  return `every ${nameList(names)}${time}`
}

/** "Every Monday at 9:00 AM it will publish approved posts. It uses 3 posts: …" */
export function summary(automation: Automation, items: NamedItem[] | null) {
  const job = AUTOMATION_JOBS.find((item) => item.key === automation.job)
  const when = whenText(automation)
  const doing = job ? job.sentence.charAt(0).toLowerCase() + job.sentence.slice(1) : "do nothing yet"
  return `${when.charAt(0).toUpperCase()}${when.slice(1)} it will ${doing}. It uses ${targetText(automation, items)}.`
}

const DAY_WORDS: [RegExp, number][] = [
  [/\bmon(day)?s?\b/, 1], [/\btue(s|sday)?s?\b/, 2], [/\bwed(nesday)?s?\b/, 3], [/\bthu(r|rs|rsday)?s?\b/, 4],
  [/\bfri(day)?s?\b/, 5], [/\bsat(urday)?s?\b/, 6], [/\bsun(day)?s?\b/, 0],
]

/** Reads "every Monday at 9 AM", "weekdays 8:30", "daily", "only when I run it". Null when it finds nothing. */
export function parseSchedule(text: string): Partial<Pick<Automation, "manual" | "days" | "hour">> | null {
  const lower = text.toLowerCase()
  if (/\b(manual(ly)?|only when i|myself|on demand)\b/.test(lower)) return { manual: true }
  const result: Partial<Pick<Automation, "manual" | "days" | "hour">> = {}
  if (/\b(every ?day|daily|each day)\b/.test(lower)) result.days = [0, 1, 2, 3, 4, 5, 6]
  else if (/\bweekdays?\b/.test(lower)) result.days = [1, 2, 3, 4, 5]
  else if (/\bweekends?\b/.test(lower)) result.days = [0, 6]
  else {
    const days = DAY_WORDS.filter(([pattern]) => pattern.test(lower)).map(([, day]) => day)
    if (days.length) result.days = days
    else if (/\b(weekly|every week|once a week)\b/.test(lower)) result.days = [1]
  }
  const time = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\b/)
  const named = /\bnoon\b/.test(lower) ? 12 : /\bmidnight\b/.test(lower) ? 0 : /\bmorning\b/.test(lower) ? 9 : /\bevening\b/.test(lower) ? 18 : undefined
  if (time && (time[3] || time[2] || /\bat\b/.test(lower))) {
    let hour = Number(time[1])
    const pm = time[3]?.startsWith("p")
    if (pm && hour < 12) hour += 12
    if (time[3] && !pm && hour === 12) hour = 0
    if (hour >= 0 && hour <= 23) result.hour = hour
  } else if (named !== undefined) result.hour = named
  if (result.days || result.hour !== undefined) result.manual = false
  return Object.keys(result).length ? result : null
}

/** Items whose names appear in the text. */
export function itemsIn(text: string, items: NamedItem[]) {
  const lower = text.toLowerCase()
  return items.filter((item) => item.title.trim().length > 1 && lower.includes(item.title.trim().toLowerCase()))
}

/** Reads "all", "only A and B", "remove A", "add B". Null when it finds nothing. */
export function parseContent(text: string, current: string[] | undefined, items: NamedItem[]): { ids: string[] | undefined } | null {
  const lower = text.toLowerCase()
  const found = itemsIn(text, items).map((item) => item.id)
  if (/\b(remove|drop|without|except|take out|exclude)\b/.test(lower) && found.length) {
    const base = current ?? items.map((item) => item.id)
    return { ids: base.filter((id) => !found.includes(id)) }
  }
  if (/\b(add|include|also)\b/.test(lower) && found.length) return { ids: [...new Set([...(current ?? []), ...found])] }
  if (found.length) return { ids: found }
  if (/\b(all|every|everything|any)\b/.test(lower)) return { ids: undefined }
  return null
}

export { jobFromRequest }
