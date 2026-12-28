"use client"

import { useEffect, useState } from "react"
import { Check, ChevronDown } from "lucide-react"

import { useAgent } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { routerModels, type ChatModel } from "@/lib/agent/models"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { ClaudeLogo, DeepSeekLogo, GeminiLogo, MuseLogo } from "@/components/brand/integration-logos"
import { BottomSheet } from "@/components/ui/bottom-sheet"

const logos = { gaia: GaiaMark, claude: ClaudeLogo, gemini: GeminiLogo, deepseek: DeepSeekLogo, muse: MuseLogo }
const options = Object.keys(logos) as ChatModel[]

const ROW = "flex min-h-16 w-full items-center gap-3.5 border-t border-border px-1 py-2.5 text-left outline-none first:border-t-0 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
const LOGO = "grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-white text-black"

export function ModelPicker({ disabled }: { disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const { model, setModel } = useAgent()
  const { user } = useAuth()
  const [available, setAvailable] = useState<boolean | null>(null)
  const ActiveLogo = logos[model]
  const label = model === "gaia" ? "Gaia" : routerModels[model].name

  useEffect(() => {
    if (!open || !user) return
    let active = true
    void user.getIdToken()
      .then(token => fetch("/api/agent", { headers: { Authorization: "Bearer " + token }, cache: "no-store" }))
      .then(response => response.json())
      .then(data => { if (active) setAvailable(data.available === true) })
      .catch(() => { if (active) setAvailable(false) })
    return () => { active = false }
  }, [open, user])

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`View models. Current model: ${label}`}
        onClick={() => setOpen(true)}
        className="flex h-8 min-w-0 items-center gap-1.5 rounded-full bg-muted px-2.5 text-foreground outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 max-md:h-9 max-md:px-3"
      >
        <ActiveLogo className="size-4 shrink-0" />
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      <BottomSheet open={open} onOpenChange={setOpen} title="Models">
        <div>
          {options.map(id => {
            const Logo = logos[id]
            const native = id === "gaia"
            const name = native ? "Gaia" : routerModels[id].name
            const detail = native ? "OpenAI · Default" : available ? routerModels[id].version : available === null ? "Checking…" : "Coming soon"
            return (
              <button key={id} type="button" className={ROW} disabled={disabled || (!native && !available)}
                aria-current={model === id || undefined} onClick={() => { setModel(id); setOpen(false) }}>
                <span className={LOGO}><Logo className="size-5" /></span>
                <Words name={name} detail={detail} />
                {model === id && <Check className="size-5 shrink-0" aria-hidden="true" />}
              </button>
            )
          })}
          <p className="py-2 text-sm text-muted-foreground">Other models use your company’s AI credits and send chat history and attachments through OpenRouter to the selected provider.</p>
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
