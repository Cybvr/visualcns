"use client"

import { useState, type FormEvent } from "react"
import { AudioLines, Mic, PanelRight, Plus } from "lucide-react"

import { NgaiMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { cn } from "@/lib/utils"

const ICON = "size-4 shrink-0 text-muted-foreground"
const TOOL = "flex size-8 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"

/**
 * The web bar for talking to Ngai from any dashboard page: "Work with Ngai",
 * type and it answers in the docked panel, or open the panel with the last
 * button. Hidden on phones (the floating bar there has Ngai), on the full Ngai
 * page, and while the panel is already open.
 */
export function NgaiWorkBar() {
  const { section } = useCompanyPage()
  const ngai = useCompanyNgai()
  const [text, setText] = useState("")

  if (!ngai || ngai.open || section === "ngai" || section === "about") return null

  function submit(event: FormEvent) {
    event.preventDefault()
    const message = text.trim()
    if (!ngai || !message || ngai.sending) return
    ngai.send(message)
    ngai.setOpen(true)
    setText("")
  }

  return (
    <form
      onSubmit={submit}
      className="sticky bottom-4 z-30 mx-auto my-4 hidden w-[min(34rem,calc(100%_-_2rem))] items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 shadow-[0_10px_30px_rgba(15,23,42,0.14)] md:flex"
    >
      <NgaiMark className="size-6 shrink-0" />
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Work with Ngai"
        aria-label="Work with Ngai"
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
      <span className={cn(ICON, "opacity-70")} aria-hidden="true"><Plus className="size-4" /></span>
      <span className={cn(ICON, "opacity-70")} aria-hidden="true"><Mic className="size-4" /></span>
      <span className={cn(ICON, "opacity-70")} aria-hidden="true"><AudioLines className="size-4" /></span>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <button type="button" onClick={() => ngai.setOpen(true)} aria-label="Open Ngai" className={TOOL}>
        <PanelRight className="size-4" aria-hidden="true" />
      </button>
    </form>
  )
}
