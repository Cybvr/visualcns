"use client"

import { Check, CircleAlert, Loader2 } from "lucide-react"

import type { AgentTrailItem } from "@/components/agent/agent-context"
import { isStepLabel } from "@/lib/agent/marketing-trail"

/** What Gaia is doing before its first word of a reply. */
export function TrailThinking() {
  return (
    <div className="flex items-center gap-2 text-muted-foreground" role="status">
      <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      Thinking
    </div>
  )
}

/** A Marketing run as it goes: what Gaia says it is doing, and each thing it did ticked off underneath. */
export function MarketingTrail({ trail, live }: { trail: AgentTrailItem[]; live: boolean }) {
  return (
    <div className="space-y-1.5" aria-live={live ? "polite" : undefined}>
      {trail.map((item, index) => item.kind === "say" ? (
        <div key={index} className="text-foreground">{item.text}</div>
      ) : (
        <div key={index} className="flex items-start gap-2 text-muted-foreground">
          {item.kind === "failed" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            : item.kind === "doing" && live ? <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            : <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />}
          <span className="min-w-0">{item.text}</span>
        </div>
      ))}
      {live && trail[trail.length - 1]?.kind !== "doing" && <TrailThinking />}
      {live && trail[trail.length - 1]?.kind === "doing" && isStepLabel(trail[trail.length - 1].text) && <div className="pt-1.5"><StepSkeleton /></div>}
    </div>
  )
}

/** Holds the place of a step's results until they arrive. */
export function StepSkeleton() {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card" aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-3 px-4 py-2.5">
          <span className="size-10 shrink-0 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-2/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="block h-3 w-3/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          </span>
        </div>
      ))}
    </div>
  )
}
