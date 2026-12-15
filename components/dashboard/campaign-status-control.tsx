"use client"

import { Pause, Play, Square } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { ProjectStatus } from "@/lib/projects"
import { cn } from "@/lib/utils"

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
        variant="outline"
        size="icon"
        aria-label={running ? "Pause automation" : "Play automation"}
        title={running ? "Pause automation" : "Play automation"}
        onClick={() => onChange(running ? "on-hold" : "in-progress")}
        className={running ? "text-amber-500 hover:text-amber-600" : "text-emerald-600 hover:text-emerald-700"}
      >
        <ToggleIcon className="size-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Stop automation"
        title={stopped ? "Automation stopped" : "Stop automation"}
        disabled={stopped}
        onClick={() => onChange("done")}
        className="text-red-600 hover:text-red-700"
      >
        <Square className="size-4" aria-hidden="true" />
      </Button>
    </span>
  )
}
