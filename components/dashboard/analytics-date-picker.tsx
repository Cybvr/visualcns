"use client"

import { useState } from "react"
import { differenceInCalendarDays, format, parseISO, startOfDay, subDays } from "date-fns"
import { CalendarDays, Check, ChevronDown } from "lucide-react"
import { DayPicker, type DateRange } from "react-day-picker"
import "react-day-picker/style.css"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

const PRESETS = [
  { value: "24h", label: "Last 24 hours", hours: 24 },
  { value: "7d", label: "Last 7 days", hours: 168 },
  { value: "30d", label: "Last 30 days", hours: 720 },
  { value: "all", label: "All time", hours: null },
] as const

export type AnalyticsDateRange =
  | { preset: (typeof PRESETS)[number]["value"] }
  | { preset: "custom"; from: string; to: string }

export const DEFAULT_ANALYTICS_DATE_RANGE: AnalyticsDateRange = { preset: "7d" }

export function analyticsRangeLabel(range: AnalyticsDateRange) {
  if (range.preset === "custom") return "Custom range"
  return PRESETS.find(({ value }) => value === range.preset)!.label
}

export function analyticsDateBounds(range: AnalyticsDateRange, now: number) {
  if (range.preset === "custom") {
    const end = parseISO(range.to)
    end.setDate(end.getDate() + 1)
    return { start: parseISO(range.from).getTime(), end: end.getTime() - 1 }
  }
  const hours = PRESETS.find(({ value }) => value === range.preset)!.hours
  return { start: hours === null ? null : now - hours * 3_600_000, end: now }
}

export function AnalyticsDatePicker({ value, onChange }: { value: AnalyticsDateRange; onChange: (value: AnalyticsDateRange) => void }) {
  const mobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState(false)
  const [draft, setDraft] = useState<DateRange>()
  const [month, setMonth] = useState(() => new Date())
  const today = startOfDay(new Date())
  const dayString = (date?: Date) => date ? format(date, "yyyy-MM-dd") : ""
  const days = draft?.from && draft.to ? differenceInCalendarDays(draft.to, draft.from) + 1 : 0
  const valid = days > 0 && draft?.to && draft.to <= today

  function beginCustom() {
    const selection = value.preset === "custom"
      ? { from: parseISO(value.from), to: parseISO(value.to) }
      : { from: subDays(today, value.preset === "30d" ? 29 : value.preset === "24h" ? 0 : 6), to: today }
    setDraft(selection)
    setMonth(selection.from)
    setCustom(true)
  }

  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setCustom(false) }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={`Date range, ${analyticsRangeLabel(value)}`} className="min-w-36 justify-between">
          {value.preset === "custom" ? `${format(parseISO(value.from), "MMM d")} – ${format(parseISO(value.to), "MMM d")}` : analyticsRangeLabel(value)}
          <ChevronDown className="size-4 opacity-50" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className={cn("max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-1rem)] overflow-auto p-0", custom ? "w-auto" : "w-44")}>
        <div className={cn("flex flex-col", custom && "md:flex-row")}>
          <div className={cn("space-y-0.5 p-1.5", custom && "md:w-44 md:shrink-0 md:border-r")}>
            {PRESETS.map(({ value: preset, label }) => (
              <Button key={preset} type="button" variant="ghost" aria-pressed={value.preset === preset} className="w-full justify-between" onClick={() => { onChange({ preset }); setOpen(false); setCustom(false) }}>
                {label}
                {value.preset === preset && <Check className="size-4" aria-hidden="true" />}
              </Button>
            ))}
            <div className="mt-1 border-t pt-1">
              <Button type="button" variant="ghost" aria-expanded={custom} className="w-full justify-between" onClick={beginCustom}>
                Custom range <CalendarDays className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          {custom && (
            <div className="min-w-0 border-t p-3 md:border-t-0">
              <div className="grid grid-cols-2 gap-3">
                <label className="surface-caption">From
                  <Input type="date" value={dayString(draft?.from)} max={dayString(today)} onChange={(event) => {
                    const from = event.target.value ? parseISO(event.target.value) : undefined
                    setDraft({ from, to: draft?.to })
                    if (from) setMonth(from)
                  }} />
                </label>
                <label className="surface-caption">To
                  <Input type="date" value={dayString(draft?.to)} max={dayString(today)} onChange={(event) => {
                    setDraft({ from: draft?.from, to: event.target.value ? parseISO(event.target.value) : undefined })
                  }} />
                </label>
              </div>
              <DayPicker
                className="surface-body mt-3 [--rdp-accent-background-color:var(--muted)] [--rdp-accent-color:var(--foreground)] [--rdp-day-height:2rem] [--rdp-day-width:2rem] [--rdp-day_button-height:2rem] [--rdp-day_button-width:2rem] [--rdp-months-gap:1rem]"
                aria-label="Choose dates"
                mode="range"
                numberOfMonths={mobile ? 1 : 2}
                month={month}
                onMonthChange={setMonth}
                selected={draft}
                onSelect={setDraft}
                disabled={{ after: today }}
                endMonth={today}
                weekStartsOn={1}
              />
              <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
                <span className="surface-caption" aria-live="polite">{valid ? `${days} ${days === 1 ? "day" : "days"}` : "Choose valid dates"}</span>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => { setOpen(false); setCustom(false) }}>Cancel</Button>
                  <Button type="button" size="sm" disabled={!valid} onClick={() => {
                    onChange({ preset: "custom", from: dayString(draft?.from), to: dayString(draft?.to) })
                    setOpen(false)
                    setCustom(false)
                  }}>Apply</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
