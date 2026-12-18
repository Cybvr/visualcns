"use client"

import { HomeTaskTemplates } from "@/components/company/home-task-templates"

import Link from "next/link"
import { useRef, useState, type FocusEvent, type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react"
import { ArrowRight, ArrowUp, History, ListTodo, PanelRight, Receipt } from "lucide-react"

import { useNgaiHistory } from "@/components/agent/ngai"
import { NgaiMark } from "@/components/agent/ngai-mark"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { formatMoney } from "@/lib/billing"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"
import { invoiceBalance } from "@/lib/portal-model"
import { cn } from "@/lib/utils"

const toolButton = "flex h-8 items-center justify-center gap-1.5 rounded-full px-2 text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"

/** What the box suggests first: three jobs Ngai can start on straight away. */
const HOME_PROMPTS = [
  "Build me a quick landing page",
  "Turn my existing website into customers",
  "Generate product drafts for my business",
]

/**
 * The dashboard home: today's date, a greeting, cards for what needs doing, and a
 * box to ask Ngai floating at the bottom. Focusing the box offers a few starting prompts; picking one opens the docked Ngai panel with it already
 * sent, so Ngai answers straight away. Recents opens the panel on its Conversations.
 */
export function NgaiHomeComposer() {
  const { tasks, invoices, sections, sectionHref } = useCompanyPage()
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

  const today = new Date()
  const todayIso = today.toISOString().slice(0, 10)
  const hour = today.getHours()
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const dateLabel = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(today)

  // What needs doing: open tasks (soonest due first) and unpaid invoices (overdue first).
  const openTasks = tasks
    .filter((task) => task.status !== "done")
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"))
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
        {openTasks.length > 0 && (
          <ActionCard icon={<ListTodo className="size-5" aria-hidden="true" />} verb="Complete" rest={`${openTasks.length} ${openTasks.length === 1 ? "task" : "tasks"}`} href={sectionHref("tasks")}>
            {openTasks.slice(0, 3).map((task) => (
              <ActionRow
                key={task.id}
                href={sectionHref("projects", { task: task.id })}
                title={task.name || "Untitled task"}
                detail={[task.project, dueLabel(task.dueDate)].filter(Boolean).join(" · ") || undefined}
                alert={Boolean(task.dueDate) && task.dueDate < todayIso}
              />
            ))}
          </ActionCard>
        )}
        {openInvoices.length > 0 && hasInvoices && (
          <ActionCard icon={<Receipt className="size-5" aria-hidden="true" />} verb="Review" rest={`${openInvoices.length} unpaid ${openInvoices.length === 1 ? "invoice" : "invoices"}`} href={sectionHref("invoices")}>
            {openInvoices.slice(0, 3).map((invoice) => (
              <ActionRow
                key={invoice.id}
                href={sectionHref("invoices")}
                title={`${invoice.title || invoice.invoiceNumber || "Invoice"} · ${formatMoney(invoiceBalance(invoice), invoice.currency)}`}
                detail={invoiceIsOverdue(invoice) ? "Overdue" : "Unpaid"}
                alert={invoiceIsOverdue(invoice)}
              />
            ))}
          </ActionCard>
        )}
        {openTasks.length === 0 && !(openInvoices.length > 0 && hasInvoices) && (
          <p className="rounded-3xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">Nothing needs you right now.</p>
        )}
        <HomeTaskTemplates />
      </div>

      {ngai && (
        // The message box floats at the bottom of the page, above the phone bar, with a coloured edge.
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
            className="flex items-center gap-1 rounded-full border-2 border-transparent py-1.5 pl-4 pr-1.5 shadow-[0_10px_30px_rgba(15,23,42,0.14)] [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(90deg,#f97316,#ec4899)_border-box]"
          >
            <NgaiMark className="size-6 shrink-0" />
            <label htmlFor="ngai-home-input" className="sr-only">Work with Ngai</label>
            <textarea
              ref={inputRef}
              id="ngai-home-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onFocus={() => setPromptsOpen(true)}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder="Ask, search, create…"
              className="max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base outline-none placeholder:text-muted-foreground"
            />
            <button type="button" onClick={() => { history?.[1](true); ngai.setOpen(true) }} aria-label="Recent chats" className={toolButton}>
              <History className="size-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => { if (!ngai.open) history?.[1](false); ngai.setOpen(!ngai.open) }} aria-label={ngai.open ? "Close Ngai panel" : "Open Ngai panel"} aria-pressed={ngai.open} className={cn(toolButton, "max-sm:hidden")}>
              <PanelRight className="size-4" aria-hidden="true" />
            </button>
            <button type="submit" disabled={!text.trim() || ngai.sending} aria-label="Send" className="ml-1 flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30">
              <ArrowUp className="size-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </section>
  )
}

function dueLabel(value: string) {
  if (!value) return ""
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return `Due ${new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date)}`
}

/** One card of things to do: an icon, "Complete 3 tasks", a View all link, then up to three rows. */
function ActionCard({ icon, verb, rest, href, children }: { icon: ReactNode; verb: string; rest: string; href: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">{icon}</span>
        <h2 className="min-w-0 flex-1 text-base">
          <span className="font-semibold text-foreground">{verb}</span> <span className="text-muted-foreground">{rest}</span>
        </h2>
        <Link href={href} className="shrink-0 text-sm font-medium text-foreground hover:underline">View all</Link>
      </div>
      <ul className="mt-2 divide-y divide-border/60">{children}</ul>
    </section>
  )
}

function ActionRow({ href, title, detail, alert = false }: { href: string; title: string; detail?: string; alert?: boolean }) {
  return (
    <li>
      <Link href={href} scroll={false} className="flex flex-col gap-0.5 rounded-lg px-1 py-3 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="truncate text-sm font-medium text-foreground">{title}</span>
        {detail && <span className={alert ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"}>{detail}</span>}
      </Link>
    </li>
  )
}
