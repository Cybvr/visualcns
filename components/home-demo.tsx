import { ChevronRight, FileText } from "lucide-react"

import { GaiaMark } from "@/components/agent/ngai-mark"

export type DemoRow = { label: string; meta: string }

export type Demo = {
  /** What the company asks Gaia. Left out to show Gaia at work instead. */
  ask?: string
  /** What Gaia says back, or what it is doing right now. */
  reply: string
  card: { title: string; action: string; rows: DemoRow[] }
}

/** A still of Gaia doing the work: the ask, the reply, and what it made, staged for the company to check. */
export function HomeDemo({ demo }: { demo: Demo }) {
  return (
    <div className="flex flex-col gap-5">
      {demo.ask && (
        <p className="ml-auto max-w-sm rounded-[0.75rem] bg-muted px-4 py-3 text-sm leading-6 text-foreground">{demo.ask}</p>
      )}
      <div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <GaiaMark className="size-4 text-primary" />
          Gaia
        </p>
        <p className="mt-1.5 text-sm leading-6 text-foreground">{demo.reply}</p>
      </div>
      <div className="overflow-hidden rounded-[0.5rem] border border-border bg-background">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <span className="text-sm text-muted-foreground">{demo.card.title}</span>
          <span className="rounded-full bg-foreground px-3 py-1 text-xs text-background">{demo.card.action}</span>
        </div>
        <ul>
          {demo.card.rows.map((row) => (
            <li key={row.label} className="flex items-center gap-3 border-b border-border px-4 py-2.5 last:border-b-0">
              <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{row.label}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{row.meta}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
