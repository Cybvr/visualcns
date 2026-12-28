"use client"

import { useState } from "react"
import { SiMinimax, SiMoonshotai, SiQwen } from "react-icons/si"
import { Check, ChevronDown, Search } from "lucide-react"

import { useAgent } from "@/components/agent/agent-context"
import { routerModels, type ChatModel } from "@/lib/agent/models"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { ClaudeLogo, DeepSeekLogo, GeminiLogo, MuseLogo } from "@/components/brand/integration-logos"
import { BottomSheet } from "@/components/ui/bottom-sheet"
import { cn } from "@/lib/utils"

const logos = {
  gaia: GaiaMark,
  claude: ClaudeLogo,
  gemini: GeminiLogo,
  deepseek: DeepSeekLogo,
  muse: MuseLogo,
  kimi: SiMoonshotai,
  minimax: SiMinimax,
  qwen: SiQwen,
}
const options = Object.keys(logos) as ChatModel[]
// Short lists are quicker to scan than to search.
const SEARCHABLE = options.length > 10

const ROW = "flex min-h-16 w-full items-center gap-3.5 border-t border-border px-1 py-2.5 text-left outline-none first:border-t-0 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
const LOGO = "grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-white text-black"

function matches(id: ChatModel, query: string) {
  const words = (id === "gaia" ? "Gaia V1" : `${routerModels[id].name} ${routerModels[id].version}`).toLowerCase().split(" ")
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(part => words.some(word => word.startsWith(part)))
}

export function ModelPicker({ disabled }: { disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const { model, setModel } = useAgent()
  const available = process.env.GAIA_ROUTER_ENABLED === "true"
  const ActiveLogo = logos[model]
  const label = model === "gaia" ? "Gaia V1" : routerModels[model].name

  const shown = options.filter(id => matches(id, query))

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`View models. Current model: ${label}`}
        onClick={() => { setQuery(""); setOpen(true) }}
        className="flex h-8 min-w-0 items-center gap-1.5 rounded-full bg-muted px-2.5 text-foreground outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 max-md:h-9 max-md:px-3"
      >
        <ActiveLogo className="size-4 shrink-0" />
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      <BottomSheet open={open} onOpenChange={setOpen} title="Models"
        className={cn("max-sm:max-h-[min(372px,90dvh)] sm:max-h-[min(480px,85dvh)]", SEARCHABLE && "h-[480px]")}>
        {SEARCHABLE && (
          <div className="sticky top-0 z-10 bg-background pb-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 size-5 text-muted-foreground" aria-hidden="true" />
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search models" aria-label="Search models"
              className="h-11 w-full rounded-xl border border-border bg-card pl-11 pr-3.5 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        )}
        <div>
          {shown.length === 0 && <p className="py-8 text-center text-muted-foreground">No models found</p>}
          {shown.map(id => {
            const Logo = logos[id]
            const native = id === "gaia"
            const name = native ? "Gaia V1" : routerModels[id].name
            const detail = native ? "Default" : available ? routerModels[id].version : "Coming soon"
            return (
              <button key={id} type="button" className={ROW} disabled={disabled || (!native && !available)}
                aria-current={model === id || undefined} onClick={() => { setModel(id); setOpen(false) }}>
                <span className={LOGO}><Logo className="size-5" /></span>
                <Words name={name} detail={detail} />
                {model === id && <Check className="size-5 shrink-0" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      </BottomSheet>
    </>
  )
}

function Words({ name, detail }: { name: string; detail: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-foreground">{name}</span>
      <span className="block truncate surface-caption text-muted-foreground">{detail}</span>
    </span>
  )
}
