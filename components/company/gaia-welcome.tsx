"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"

import { HomeActionRow } from "@/components/company/home-action-card"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useWebsiteSummary } from "@/components/company/use-website-summary"
import { useAgent } from "@/components/agent/agent-context"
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

/** A button under Gaia's message, the chat's own small button. */
function Action({ href, children, external = false }: { href: string; children: ReactNode; external?: boolean }) {
  return (
    <Button asChild size="sm">
      {external ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : <Link href={href}>{children}</Link>}
    </Button>
  )
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-2 flex flex-wrap gap-2">{children}</div>
}

/** One of Gaia's messages: the same white bubble as its replies, with any buttons under it. */
function GaiaMessage({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex w-full items-start">
      <div className="max-w-[88%]">
        <div className="rounded-[1.5rem] border border-border bg-card px-5 py-3 text-foreground">{children}</div>
        {actions && <Actions>{actions}</Actions>}
      </div>
    </div>
  )
}

/** A greeting for the hour, filled in by the browser, whose hour can differ from the server's. */
function useToday() {
  const [today, setToday] = useState<{ greeting: string } | null>(null)
  useEffect(() => {
    const now = new Date()
    const hour = now.getHours()
    setToday({
      greeting: hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening",
    })
  }, [])
  return today
}

function WebsiteMessage() {
  const { sectionHref } = useCompanyPage()
  const summary = useWebsiteSummary()
  const analytics = sectionHref("analytics")

  if (summary.state === "loading") return <GaiaMessage><span className="text-muted-foreground">Checking your website…</span></GaiaMessage>
  if (summary.state === "setup") return (
    <GaiaMessage actions={<Action href={analytics}>Connect analytics</Action>}>
      Connect Google Analytics and I&apos;ll tell you how many people visit your website.
    </GaiaMessage>
  )
  if (summary.state === "error") return (
    <GaiaMessage actions={<Action href={analytics}>View analytics</Action>}>I couldn&apos;t load your website numbers just now.</GaiaMessage>
  )

  const { visitors, pageViews, keyEvents } = summary
  const perVisitor = visitors ? (pageViews / visitors).toFixed(1) : "0"
  return (
    <GaiaMessage actions={<>
      <Action href={analytics}>View analytics</Action>
      {!keyEvents && <Action href={KEY_EVENTS_HELP} external>Set up key events</Action>}
    </>}>
      Your website had {plural(visitors, "visitor")} in the last 30 days, with {plural(pageViews, "page view")}, about {perVisitor} pages each.{" "}
      {keyEvents
        ? `They did ${plural(keyEvents, "key event")}, like sign-ups or contact clicks.`
        : "You aren't tracking key events yet, like sign-ups or contact clicks."}
    </GaiaMessage>
  )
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
    <section aria-label="Gaia" className="flex w-full shrink-0 flex-col gap-4" onClick={(event) => {
      // In the full-screen chat on a phone, a link leaves the chat for its page.
      if (isMobile && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && (event.target as Element).closest("a")) setOpen(false)
    }}>
      <GaiaMessage actions={has("email") && <Action href={sectionHref("email")}>Inbox</Action>}>{today?.greeting ?? "Hello"}{firstName ? `, ${firstName}` : ""}. Here&apos;s your day.</GaiaMessage>

      <WebsiteMessage />

      {openTasks.length > 0 && (
        <GaiaMessage actions={hasTasks && <Action href={sectionHref("projects")}>Tasks</Action>}>
          {openTasks.length === 1 ? "You have 1 task going:" : `You have ${count(openTasks.length)} tasks going:`}
          <ul className="mt-1">
            {openTasks.slice(0, 3).map((task) => (
              <HomeActionRow key={task.id} href={sectionHref("projects", { automation: task.id })} title={task.title || "Untitled task"} leading={<AutomationStatus project={task} compact />} />
            ))}
          </ul>
        </GaiaMessage>
      )}

      {openInvoices.length > 0 && (
        <GaiaMessage actions={<Action href={sectionHref("invoices")}>Invoices</Action>}>
          {openInvoices.length === 1 ? "1 invoice is unpaid" : `${count(openInvoices.length)} invoices are unpaid`}
          {overdue ? `, ${overdue === openInvoices.length ? (overdue === 1 ? "and it's" : "all") : count(overdue)} overdue:` : ":"}
          <ul className="mt-1">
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
        </GaiaMessage>
      )}

      {hasTasks && templates.length > 0 && (
        <GaiaMessage actions={templates.slice(0, 3).map((template) => (
          <Action key={template.key} href={sectionHref("projects", { template: template.key })}>{template.title}</Action>
        ))}>
          I can also start one of these for you, or just ask me below.
        </GaiaMessage>
      )}
    </section>
  )
}
