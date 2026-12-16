// Words for an automation's setup: Ngai's first question, and the one-line
// summaries the chat shows after a change in Settings.

import { hourLabel, WEEKDAYS } from "@/lib/automation-schedule"
import { AUTOMATION_CONTENT, isContentType, type AutomationContentType } from "@/lib/automations"
import type { Project } from "@/lib/projects"

export type Automation = NonNullable<Project["automation"]>
export type NamedItem = { id: string; title: string; done?: boolean }

export const QUESTIONS = { job: "What should this automation do?" }

/** "Lagos, Nairobi and Accra", or "A, B, C and 4 more". */
export function nameList(names: string[]) {
  if (names.length <= 1) return names[0] ?? ""
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names
  return `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`
}

export function contentType(automation: Automation): AutomationContentType {
  return isContentType(automation.content?.type) ? automation.content.type : "everything"
}

export function targetText(automation: Automation, items: NamedItem[] | null) {
  const type = contentType(automation)
  if (type === "everything") return "the whole workspace"
  const { plural } = AUTOMATION_CONTENT[type]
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

/** "Every Monday at 9:00 AM it works on 3 leads: …" */
export function summary(automation: Automation, items: NamedItem[] | null) {
  const when = whenText(automation)
  return `${when.charAt(0).toUpperCase()}${when.slice(1)} it works on ${targetText(automation, items)}.`
}
