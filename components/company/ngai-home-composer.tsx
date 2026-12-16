"use client"

import { HomeTaskTemplates } from "@/components/company/home-task-templates"

import { useRef, useState, type FocusEvent, type FormEvent, type KeyboardEvent, type MouseEvent } from "react"
import { ArrowRight, ArrowUp, History, PanelRight } from "lucide-react"

import { useNgaiHistory } from "@/components/agent/ngai"
import { NgaiMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { cn } from "@/lib/utils"

const toolButton = "flex h-8 items-center justify-center gap-1.5 rounded-full px-2 text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"

/** What the box suggests first: three jobs Ngai can start on straight away. */
const HOME_PROMPTS = [
  "Build me a quick landing page",
  "Turn my existing website into customers",
  "Generate product drafts for my business",
]

/**
 * The dashboard home: a greeting and a box to ask Ngai. Focusing the box offers a
 * few starting prompts; picking one opens the docked Ngai panel with it already
 * sent, so Ngai answers straight away. Recents opens the panel on its Conversations.
 */
export function NgaiHomeComposer() {
  const { company } = useCompanyPage()
  const ngai = useCompanyNgai()
  const history = useNgaiHistory()
  const [text, setText] = useState("")
  const [promptsOpen, setPromptsOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const name = ngai?.firstName

  function ask(message: string) {
    if (!ngai || !message || ngai.sending) return
    // Open first, then send: the chat is on screen while Ngai starts answering.
    history?.[1](false)
    ngai.setOpen(true)
    ngai.send(message)
    setText("")
    setPromptsOpen(false)
  }

  function submit(event?: FormEvent) {
    event?.preventDefault()
    ask(text.trim())
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  // Clicking the card's whitespace should land in the box, not on nothing.
  function focusBox(event: MouseEvent<HTMLFormElement>) {
    if (!(event.target as HTMLElement).closest("button")) inputRef.current?.focus()
  }

  // The prompts stay while focus is anywhere in the box or the list under it.
  function onBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPromptsOpen(false)
  }

  return (
    // Centred in what is left of the window once the page header, the phone bar and
    // the page's own bottom padding have taken their room.
    <section className="mx-auto flex min-h-[calc(100svh-var(--shell-header-h,0px)-7rem)] w-full max-w-3xl flex-col items-center justify-center px-1 py-10 md:min-h-[calc(100svh-4rem)]">
      <h2 className="text-center text-xl font-medium leading-snug tracking-[-0.02em] sm:text-2xl">
        {name ? `Welcome back, ${name}` : "Welcome back"}
        <span className="block">Let&apos;s grow {company.name}</span>
      </h2>

      {ngai && (
        <div className="mt-8 w-full sm:mt-10" onBlur={onBlur}>
          <form onClick={focusBox} onSubmit={submit} className="w-full rounded-[12px] border border-border bg-card p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
            <label htmlFor="ngai-home-input" className="sr-only">Work with Ngai</label>
            <textarea
              ref={inputRef}
              id="ngai-home-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onFocus={() => setPromptsOpen(true)}
              onKeyDown={onKeyDown}
              rows={2}
              placeholder="Work with Ngai"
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

          {/* Kept mounted so its height can ease from 0: the centred block then drifts up
              smoothly instead of snapping when the prompts appear. The list fades in more
              slowly than the row opens, with a shorter lift, so it does not feel abrupt. */}
          <div
            aria-hidden={!promptsOpen}
            className={cn(
              "grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
              promptsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <ul
              className={cn(
                "flex min-h-0 flex-col gap-0.5 pt-3 transition-[opacity,translate] duration-500 ease-out motion-reduce:transition-none",
                promptsOpen ? "translate-y-0 opacity-100" : "-translate-y-0.5 opacity-0",
              )}
            >
              {HOME_PROMPTS.map((prompt) => (
                <li key={prompt}>
                  <button
                    type="button"
                    tabIndex={promptsOpen ? undefined : -1}
                    onClick={() => ask(prompt)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    {prompt}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="mt-6 w-full"><HomeTaskTemplates /></div>
    </section>
  )
}
