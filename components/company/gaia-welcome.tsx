"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { HomeActionRow } from "@/components/company/home-action-card"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useWebsiteSummary } from "@/components/company/use-website-summary"
import { useAgent } from "@/components/agent/agent-context"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { AutomationStatus } from "@/components/dashboard/automation-parts"
import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-mobile"
import { formatMoney } from "@/lib/billing"
import { OFFERED_TEMPLATES } from "@/lib/automations"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"
import { invoiceBalance } from "@/lib/portal-model"
import { tsToMillis } from "@/lib/timestamps"

const KEY_EVENTS_HELP = "https://support.google.com/analytics/answer/13128484"
const templates = OFFERED_TEMPLATES.filter((template) => template.homeAction)
const count = (value: number) => new Intl.NumberFormat("en-US").format(value)
const plural = (value: number, word: string) => `${count(value)} ${word}${value === 1 ? "" : "s"}`

/** A button under Gaia's message that takes you somewhere. */
function Action({ href, children, external = false }: { href: string; children: ReactNode; external?: boolean }) {
  return (
    <Button asChild variant="outline" className="h-9 rounded-full px-4">
      {external
        ? <a href={href} target="_blank" rel="noreferrer">{children}</a>
        : <Link href={href}>{children} <ArrowRight className="size-4" aria-hidden="true" /></Link>}
    </Button>
  )
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>
}

/** The day and a greeting, filled in by the browser, whose day and hour can differ from the server's. */
function useToday() {
  const [today, setToday] = useState<{ date: string; greeting: string } | null>(null)
  useEffect(() => {
    const now = new Date()
    const hour = now.getHours()
    setToday({
      date: new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(now),
      greeting: hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening",
    })
  }, [])
  return today
}

function WebsiteLine() {
  const { sectionHref } = useCompanyPage()
  const summary = useWebsiteSummary()
  const analytics = sectionHref("analytics")

  if (summary.state === "loading") return <p className="text-muted-foreground" aria-busy="true">Checking your website…</p>
  if (summary.state === "setup") return <>
    <p>Connect Google Analytics and I'll tell you how many people visit your website.</p>
    <Actions><Action href={analytics}>Connect analytics</Action></Actions>
  </>
  if (summary.state === "error") return <>
    <p>I couldn't load your website numbers just now.</p>
    <Actions><Action href={analytics}>View analytics</Action></Actions>
  </>

  const { visitors, pageViews, keyEvents } = summary
  const perVisitor = visitors ? (pageViews / visitors).toFixed(1) : "0"
  return <>
    <p>
      Your website had {plural(visitors, "visitor")} in the last 30 days, with {plural(pageViews, "page view")}, about {perVisitor} pages each.{" "}
      {keyEvents
        ? `They did ${plural(keyEvents, "key event")}, like sign-ups or contact clicks.`
        : "You aren't tracking key events yet, like sign-ups or contact clicks."}
    </p>
    <Actions>
      <Action href={analytics}>View analytics</Action>
      {!keyEvents && <Action href={KEY_EVENTS_HELP} external>Set up key events</Action>}
    </Actions>
  </>
}

/** Gaia's first message on the company dashboard: your day, with buttons to act on it. */
export function GaiaWelcome() {
  const { tasks, invoices, sections, sectionHref } = useCompanyPage()
  const { firstName, setOpen } = useAgent()
  const isMobile = useIsMobile()
  const today = useToday()
  const has = (key: string) => sections.some((item) => item.key === key)

  // What needs doing: the tasks, newest first, and unpaid invoices (overdue first).
  const openTasks = (tasks ?? []).filter((task) => !task.isArchived).sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt)))
  const openInvoices = has("invoices") ? invoices.filter(invoiceIsOpen).sort((a, b) => Number(invoiceIsOverdue(b)) - Number(invoiceIsOverdue(a))) : []
  const overdue = openInvoices.filter((invoice) => invoiceIsOverdue(invoice)).length
  const hasTasks = has("projects")

  return (
    <section aria-label="Gaia" className="mx-auto w-full max-w-xl shrink-0" onClick={(event) => {
      // In the full-screen chat on a phone, a link leaves the chat for its page.
      if (isMobile && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && (event.target as Element).closest("a")) setOpen(false)
    }}>
      <p className="surface-caption min-h-4 text-center">{today?.date}</p>

      <div className="mt-4 flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-foreground text-background"><GaiaMark className="size-3" /></span>
        <span className="surface-caption">Gaia</span>
      </div>

      <div className="mt-2 space-y-3 text-foreground">
        <p>{today?.greeting ?? "Hello"}{firstName ? `, ${firstName}` : ""}. Here&apos;s your day.</p>

        <WebsiteLine />

        {openTasks.length > 0 && <>
          <p>{openTasks.length === 1 ? "You have 1 task going:" : `You have ${count(openTasks.length)} tasks going:`}</p>
          <ul>
            {openTasks.slice(0, 3).map((task) => (
              <HomeActionRow key={task.id} href={sectionHref("projects", { automation: task.id })} title={task.title || "Untitled task"} leading={<AutomationStatus project={task} compact />} />
            ))}
          </ul>
        </>}

        {openInvoices.length > 0 && <>
          <p>
            {openInvoices.length === 1 ? "1 invoice is unpaid" : `${count(openInvoices.length)} invoices are unpaid`}
            {overdue ? `, ${overdue === openInvoices.length ? (overdue === 1 ? "and it's" : "all") : count(overdue)} overdue.` : "."}
          </p>
          <ul>
            {openInvoices.slice(0, 3).map((invoice) => (
              <HomeActionRow
                key={invoice.id}
                href={sectionHref("invoices")}
                title={`${invoice.title || invoice.invoiceNumber || "Invoice"} · ${formatMoney(invoiceBalance(invoice), invoice.currency)}`}
                detail={invoiceIsOverdue(invoice) ? "Overdue" : "Unpaid"}
                alert={invoiceIsOverdue(invoice)}
              />
            ))}
          </ul>
        </>}

        {(hasTasks || has("email") || openInvoices.length > 0) && (
          <Actions>
            {has("email") && <Action href={sectionHref("email")}>Inbox</Action>}
            {hasTasks && <Action href={sectionHref("projects")}>Tasks</Action>}
            {openInvoices.length > 0 && <Action href={sectionHref("invoices")}>Invoices</Action>}
          </Actions>
        )}

        {hasTasks && templates.length > 0 && <>
          <p>I can also start one of these for you, or just ask me below.</p>
          <Actions>
            {templates.slice(0, 3).map((template) => (
              <Action key={template.key} href={sectionHref("projects", { template: template.key })}>{template.title}</Action>
            ))}
          </Actions>
        </>}
      </div>
    </section>
  )
}
