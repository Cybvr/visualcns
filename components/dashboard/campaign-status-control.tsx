"use client"

import { Pause, Play, Square } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { ProjectStatus } from "@/lib/projects"
import { cn } from "@/lib/utils"

const ROW_BUTTON = "flex size-7 items-center justify-center rounded-md outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"

/**
 * Play and stop on a campaign's row in the list. The row has little width to
 * spare, so play and pause share one button that shows the next move.
 */
export function CampaignRowStatusControl({ status, onChange }: { status: ProjectStatus; onChange: (status: ProjectStatus) => void }) {
  const running = status === "in-progress"
  const stopped = status === "done"
  const ToggleIcon = running ? Pause : Play
  return (
    <span className="flex items-center gap-0.5">
      <button
        type="button"
        aria-label={running ? "Pause" : "Play"}
        title={running ? "Pause" : "Play"}
        onClick={() => onChange(running ? "on-hold" : "in-progress")}
        className={cn(ROW_BUTTON, running ? "bg-muted text-foreground" : "text-muted-foreground")}
      >
        <ToggleIcon className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Stop"
        aria-pressed={stopped}
        title="Stop"
        onClick={() => onChange("done")}
        className={cn(ROW_BUTTON, stopped ? "bg-muted text-foreground" : "text-muted-foreground")}
      >
        <Square className="size-3.5" aria-hidden="true" />
      </button>
    </span>
  )
}

/**
 * Play or pause, and stop, beside the open campaign's actions so its state can
 * be changed without going back to the list. Play and pause are one action: the
 * button shows the way out of the state the campaign is in, never the state it
 * is already in. Green plays, yellow pauses, red stops.
 */
export function CampaignStatusButtons({ status, onChange, className }: { status: ProjectStatus; onChange: (status: ProjectStatus) => void; className?: string }) {
  const running = status === "in-progress"
  const stopped = status === "done"
  const ToggleIcon = running ? Pause : Play
  return (
    <span className={cn("flex items-center gap-1", className)}>
      <Button
        type="button"
        size="icon"
        aria-label={running ? "Pause campaign" : "Play campaign"}
        title={running ? "Pause campaign" : "Play campaign"}
        onClick={() => onChange(running ? "on-hold" : "in-progress")}
        className={running
          ? "bg-amber-400 text-amber-950 hover:bg-amber-500 hover:text-amber-950"
          : "bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white"}
      >
        <ToggleIcon className="size-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        aria-label="Stop campaign"
        title={stopped ? "Campaign stopped" : "Stop campaign"}
        disabled={stopped}
        onClick={() => onChange("done")}
        className="bg-red-600 text-white hover:bg-red-700 hover:text-white"
      >
        <Square className="size-4" aria-hidden="true" />
      </Button>
    </span>
  )
}
