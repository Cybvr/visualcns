"use client"

import { useState, type FormEvent, type KeyboardEvent } from "react"
import { ArrowUp, History, PanelRight } from "lucide-react"

import { useNgaiHistory } from "@/components/agent/ngai"
import { NgaiMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyNgai } from "@/components/company/ngai-panel"

const toolButton = "flex h-8 items-center justify-center gap-1.5 rounded-full px-2 text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"

/**
 * The dashboard home: a greeting and a box to ask Ngai. Asking opens the docked
 * Ngai panel with the question already sent; Recents opens the panel on its Conversations.
 */
export function NgaiHomeComposer() {
  const { company } = useCompanyPage()
  const ngai = useCompanyNgai()
  const history = useNgaiHistory()
  const [text, setText] = useState("")
  const name = ngai?.firstName

  function submit(event?: FormEvent) {
    event?.preventDefault()
    const message = text.trim()
    if (!ngai || !message || ngai.sending) return
    history?.[1](false)
    ngai.send(message)
    ngai.setOpen(true)
    setText("")
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-1 pt-10 sm:pt-20">
      <h2 className="text-center text-3xl font-medium leading-tight tracking-[-0.02em] sm:text-4xl">
        {name ? `Welcome back, ${name}` : "Welcome back"}
        <span className="block">Let&apos;s grow {company.name}</span>
      </h2>

      {ngai && (
        <form onSubmit={submit} className="mt-8 w-full rounded-3xl border border-border bg-card p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)] sm:mt-10">
          <label htmlFor="ngai-home-input" className="sr-only">Ask Ngai</label>
          <textarea
            id="ngai-home-input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            placeholder={`Ask Ngai anything about ${company.name}`}
            className="w-full resize-none bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          <div className="mt-2 flex items-center gap-1">
            <NgaiMark className="size-6 shrink-0" />
            <div className="ml-auto flex items-center gap-1">
              <button type="button" onClick={() => { history?.[1](true); ngai.setOpen(true) }} className={toolButton}>
                <History className="size-4" aria-hidden="true" />
                <span className="max-sm:sr-only">Recents</span>
              </button>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
              <button type="button" onClick={() => { if (!ngai.open) history?.[1](false); ngai.setOpen(!ngai.open) }} aria-label={ngai.open ? "Close Ngai panel" : "Open Ngai panel"} aria-pressed={ngai.open} className={toolButton}>
                <PanelRight className="size-4" aria-hidden="true" />
              </button>
              <button type="submit" disabled={!text.trim() || ngai.sending} aria-label="Send" className="ml-1 flex size-8 items-center justify-center rounded-full bg-foreground text-background outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30">
                <ArrowUp className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  )
}
