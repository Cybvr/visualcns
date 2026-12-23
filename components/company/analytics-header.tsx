"use client"

import type { ReactNode } from "react"
import { CalendarDays, RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Reads saved numbers again. */
export function RefreshButton({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  return (
    <Button type="button" variant="outline" size="icon" className="size-9 shrink-0 rounded-lg" disabled={refreshing} onClick={onRefresh} aria-label="Refresh" title="Refresh">
      <RefreshCw className={cn("size-4", refreshing && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
    </Button>
  )
}

/** The dates the numbers cover, where they can't be changed. */
export function PeriodLabel({ children }: { children: ReactNode }) {
  return <span className="flex h-9 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium text-foreground"><CalendarDays className="size-4 shrink-0" aria-hidden="true" />{children}</span>
}

/** The row on top of every Analytics tab: where the numbers come from, their dates and refresh. */
export function AnalyticsHeader({ icon, title, children, refreshing, onRefresh }: { icon: ReactNode; title: string; children?: ReactNode; refreshing: boolean; onRefresh?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex min-w-0 items-center gap-2 text-xl font-bold text-foreground">{icon}<span className="truncate">{title}</span></h2>
      <div className="flex min-w-0 items-center gap-2">
        {children}
        {onRefresh && <RefreshButton refreshing={refreshing} onRefresh={onRefresh} />}
      </div>
    </div>
  )
}
