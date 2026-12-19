"use client"

import { HomeTaskTemplates } from "@/components/company/home-task-templates"
import { HomeActionCard, HomeActionRow, HomeViewAll } from "@/components/company/home-action-card"

import { useRef, useState, type FocusEvent, type FormEvent, type KeyboardEvent, type MouseEvent } from "react"
import { ArrowRight, ArrowUp, History, PanelRight } from "lucide-react"

import { useGaiaHistory } from "@/components/agent/ngai"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { formatMoney } from "@/lib/billing"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"
import { invoiceBalance } from "@/lib/portal-model"
import { tsToMillis } from "@/lib/timestamps"
import { cn } from "@/lib/utils"

const toolButton = "flex h-8 items-center justify-center gap-1.5 rounded-full px-2 text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"

/** What the box suggests first: three jobs Gaia can start on straight away. */
const HOME_PROMPTS = [
  "Build me a quick landing page",
  "Turn my existing website into customers",
  "Generate product drafts for my business",
]

/**
 * The dashboard home: today's date, a greeting, cards for what needs doing, and a
 * box to ask Gaia floating at the bottom. Focusing the box offers a few starting prompts; picking one opens the docked Gaia panel with it already
 * sent, so Gaia answers straight away. Recents opens the panel on its Conversations.
 */
export function GaiaHomeComposer() {
  const { projects, invoices, sections, sectionHref } = useCompanyPage()
  const gaia = useCompanyGaia()
  const history = useGaiaHistory()
  const [text, setText] = useState("")
  const [promptsOpen, setPromptsOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const name = gaia?.firstName

  function ask(message: string) {
    if (!gaia || !message || gaia.sending) return
    // Open first, then send: the chat is on screen while Gaia starts answering.
    history?.[1](false)
    gaia.setOpen(true)
    gaia.send(message)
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

  const today = new Date()
  const hour = today.getHours()
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const dateLabel = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(today)

  // What needs doing: the automations on the Autopilot page, newest first, and unpaid invoices (overdue first).
  const automations = [...projects].sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt)))
  const openInvoices = invoices
    .filter(invoiceIsOpen)
    .sort((a, b) => Number(invoiceIsOverdue(b)) - Number(invoiceIsOverdue(a)))
  const hasInvoices = sections.some((item) => item.key === "invoices")

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col px-1 pt-6 sm:pt-10">
      <p className="text-sm text-muted-foreground">{dateLabel}</p>
      <h1 className="mt-2 text-3xl font-medium leading-tight tracking-[-0.02em] sm:text-4xl">
        {part}{name ? `, ${name}` : ""}. Here&apos;s what needs you today.
      </h1>

      <div className="mt-8 space-y-4">
        {automations.length > 0 && (
          <HomeActionCard verb="Tasks" action={<HomeViewAll href={sectionHref("projects")} />}>
            {automations.slice(0, 3).map((project) => (
              <HomeActionRow
                key={project.id}
                href={sectionHref("projects", { automation: project.id })}
                title={project.title || "Untitled automation"}
                detail={project.description || undefined}
              />
            ))}
          </HomeActionCard>
        )}
        {openInvoices.length > 0 && hasInvoices && (
          <HomeActionCard verb="Review" rest={`${openInvoices.length} unpaid ${openInvoices.length === 1 ? "invoice" : "invoices"}`} action={<HomeViewAll href={sectionHref("invoices")} />}>
            {openInvoices.slice(0, 3).map((invoice) => (
              <HomeActionRow
                key={invoice.id}
                href={sectionHref("invoices")}
                title={`${invoice.title || invoice.invoiceNumber || "Invoice"} · ${formatMoney(invoiceBalance(invoice), invoice.currency)}`}
                detail={invoiceIsOverdue(invoice) ? "Overdue" : "Unpaid"}
                alert={invoiceIsOverdue(invoice)}
              />
            ))}
          </HomeActionCard>
        )}
        {automations.length === 0 && !(openInvoices.length > 0 && hasInvoices) && (
          <p className="rounded-3xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">Nothing needs you right now.</p>
        )}
        <HomeTaskTemplates />
      </div>

      {gaia && (
        // The message box floats at the bottom of the page, above the phone bar.
        <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 mt-10 pb-4 md:bottom-0" onBlur={onBlur}>
          <div
            aria-hidden={!promptsOpen}
            className={cn(
              "grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
              promptsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <ul
              className={cn(
                "flex min-h-0 flex-col gap-0.5 rounded-3xl bg-card p-1.5 shadow-[0_10px_30px_rgba(15,23,42,0.14)] transition-[opacity,translate] duration-500 ease-out motion-reduce:transition-none",
                promptsOpen ? "mb-3 translate-y-0 opacity-100" : "translate-y-0.5 opacity-0",
              )}
            >
              {HOME_PROMPTS.map((prompt) => (
                <li key={prompt}>
                  <button
                    type="button"
                    tabIndex={promptsOpen ? undefined : -1}
                    onClick={() => ask(prompt)}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    {prompt}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <form
            onClick={focusBox}
            onSubmit={submit}
            className="flex items-center gap-1 rounded-full border border-border bg-card py-1.5 pl-4 pr-1.5 shadow-[0_10px_30px_rgba(15,23,42,0.14)]"
          >
            <GaiaMark className="size-6 shrink-0" />
            <label htmlFor="gaia-home-input" className="sr-only">Work with Gaia</label>
            <textarea
              ref={inputRef}
              id="gaia-home-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onFocus={() => setPromptsOpen(true)}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder="Ask, search, create…"
              className="max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base outline-none placeholder:text-muted-foreground"
            />
            <button type="button" onClick={() => { history?.[1](true); gaia.setOpen(true) }} aria-label="Recent chats" className={toolButton}>
              <History className="size-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => { if (!gaia.open) history?.[1](false); gaia.setOpen(!gaia.open) }} aria-label={gaia.open ? "Close Gaia panel" : "Open Gaia panel"} aria-pressed={gaia.open} className={cn(toolButton, "max-sm:hidden")}>
              <PanelRight className="size-4" aria-hidden="true" />
            </button>
            <button type="submit" disabled={!text.trim() || gaia.sending} aria-label="Send" className="ml-1 flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30">
              <ArrowUp className="size-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </section>
  )
}
