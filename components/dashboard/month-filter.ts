import type { PhoneFilterGroup } from "@/components/dashboard/phone-search"
import { tsToMillis } from "@/lib/timestamps"

/** A date's month, for filtering: "2026-10" sorts in order. */
export function monthKey(value: unknown) {
  const time = tsToMillis(value)
  if (!time) return ""
  const day = new Date(time)
  return `${day.getFullYear()}-${String(day.getMonth()).padStart(2, "0")}`
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number)
  return new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", ...(year === new Date().getFullYear() ? {} : { year: "numeric" }) })
}

/** Months offered as pills before the rest fold into "Older". */
const MONTH_PILLS = 5

/** The phone filter panel's Date pills for a list with these months in it, offered only when they would split the list. */
export function monthFilter(keys: string[], picked: string, onChange: (value: string) => void): { groups: PhoneFilterGroup[]; active: boolean; matches: (value: unknown) => boolean } {
  const months = Array.from(new Set(keys.filter(Boolean))).sort().reverse()
  const shown = months.slice(0, MONTH_PILLS)
  const options = months.length > 1 ? [{ value: "any", label: "Any time" }, ...shown.map((key) => ({ value: key, label: monthLabel(key) })), ...(months.length > MONTH_PILLS ? [{ value: "older", label: "Older" }] : [])] : []
  const value = options.some((option) => option.value === picked) ? picked : "any"
  return {
    groups: options.length ? [{ label: "Date", options, value, onChange }] : [],
    active: value !== "any",
    matches: (date) => {
      if (value === "any") return true
      const key = monthKey(date)
      return value === "older" ? !key || !shown.includes(key) : key === value
    },
  }
}
