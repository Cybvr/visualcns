"use client"

import { useState, type FormEvent } from "react"
import { AudioLines, Mic, PanelRight, Plus } from "lucide-react"

import { GaiaMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { cn } from "@/lib/utils"

const ICON = "size-4 shrink-0 text-muted-foreground"
const TOOL = "flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"

/**
 * The web bar for talking to Gaia from any dashboard page: "Work with Gaia",
 * type and it answers in the docked panel, or open the panel with the last
 * button. Hidden on phones (the floating bar there has Gaia), on the full Gaia
 * page, on an open task (a chat of its own), and while the panel is already open.
 */
export function GaiaWorkBar() {
  const { section, recordOpen } = useCompanyPage()
  const gaia = useCompanyGaia()
  const [text, setText] = useState("")

  if (!gaia || gaia.open || section === "about" || (section === "projects" && recordOpen)) return null

  function submit(event: FormEvent) {
    event.preventDefault()
    const message = text.trim()
    if (!gaia || !message || gaia.sending) return
    gaia.send(message)
    gaia.setOpen(true)
    setText("")
  }

  return (
    <form
      onSubmit={submit}
      className="sticky bottom-4 z-30 mx-auto my-4 hidden w-[min(26rem,calc(100%_-_2rem))] items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 shadow-[0_10px_30px_rgba(15,23,42,0.14)] md:flex"
    >
      <GaiaMark className="size-6 shrink-0" />
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Work with Gaia"
        aria-label="Work with Gaia"
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
      <span className={cn(ICON, "opacity-70")} aria-hidden="true"><Plus className="size-4" /></span>
      <span className={cn(ICON, "opacity-70")} aria-hidden="true"><Mic className="size-4" /></span>
      <span className={cn(ICON, "opacity-70")} aria-hidden="true"><AudioLines className="size-4" /></span>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <button type="button" onClick={() => gaia.setOpen(true)} aria-label="Open Gaia" className={TOOL}>
        <PanelRight className="size-4" aria-hidden="true" />
      </button>
    </form>
  )
}
