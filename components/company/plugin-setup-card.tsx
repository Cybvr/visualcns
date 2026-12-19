import { ChevronRight, Loader2 } from "lucide-react"

import { PLUGINS, type PluginKey } from "@/lib/plugins"
import { cn } from "@/lib/utils"

export function PluginSetupCard({ plugin, title, description, onClick, busy }: { plugin: PluginKey; title?: string; description?: string; onClick?: () => void; busy?: boolean }) {
  const details = PLUGINS[plugin]
  const content = <>
    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted" aria-hidden="true">
      <details.Icon className={details.iconClassName} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block font-semibold text-foreground">{title ?? `Connect ${details.name}`}</span>
      <span className="block text-sm leading-snug text-muted-foreground">{description ?? details.description}</span>
    </span>
  </>
  const className = "flex w-full items-center gap-3 rounded-full border border-border bg-card px-4 py-2 text-left"
  return onClick
    ? <button type="button" onClick={onClick} disabled={busy} aria-busy={busy} className={cn(className, "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
      {content}
      {busy ? <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" /> : <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
    </button>
    : <div className={className}>{content}</div>
}
