"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useWebsiteSummary, type WebsiteSummary } from "@/components/company/use-website-summary"
import { useAgent } from "@/components/agent/agent-context"
import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-mobile"
import { automationState } from "@/lib/automations"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"
import { tsToMillis } from "@/lib/timestamps"

const KEY_EVENTS_HELP = "https://support.google.com/analytics/answer/13128484"
const count = (value: number) => new Intl.NumberFormat("en-US").format(value)
const plural = (value: number, word: string) => `${count(value)} ${word}${value === 1 ? "" : "s"}`

/** "Score your leads", "Score your leads and Draft welcome notes", or "3 tasks". */
function names(titles: string[]) {
  if (titles.length === 1) return titles[0]
  if (titles.length === 2) return `${titles[0]} and ${titles[1]}`
  return `${count(titles.length)} tasks`
}

/** A greeting for the hour, filled in by the browser, whose hour can differ from the server's. */
function useGreeting() {
  const [greeting, setGreeting] = useState("Hello")
  useEffect(() => {
    const hour = new Date().getHours()
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening")
  }, [])
  return greeting
}

function websiteLine(summary: WebsiteSummary) {
  if (summary.state === "setup") return "Connect Google Analytics and I'll tell you how many people visit your website."
  if (summary.state === "error") return "I couldn't load your website numbers just now."
  if (summary.state !== "ready") return null
  const { visitors, pageViews, keyEvents } = summary
  return `Your website had ${plural(visitors, "visitor")} and ${plural(pageViews, "page view")} in the last 30 days. `
    + (keyEvents ? `Visitors did ${plural(keyEvents, "key event")}, like sign-ups or contact clicks.` : "You aren't tracking sign-ups or contact clicks yet.")
}

/** A button under Gaia's message, the chat's own small button. */
function Action({ href, label, external = false }: { href: string; label: string; external?: boolean }) {
  return (
    <Button asChild size="sm">
      {external ? <a href={href} target="_blank" rel="noreferrer">{label}</a> : <Link href={href}>{label}</Link>}
    </Button>
  )
}

/**
 * Gaia's first message on the company dashboard: one reply that sums up your day
 * and asks what you'd like to do, with up to three buttons for the next steps.
 */
export function GaiaWelcome() {
  const { tasks, invoices, sections, sectionHref } = useCompanyPage()
  const { firstName, setOpen } = useAgent()
  const isMobile = useIsMobile()
  const greeting = useGreeting()
  const summary = useWebsiteSummary()
  const has = (key: string) => sections.some((item) => item.key === key)

  // Tasks by state, newest first.
  const openTasks = has("projects") ? (tasks ?? []).filter((task) => !task.isArchived).sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt))) : []
  const titled = (list: typeof openTasks) => list.map((task) => task.title || "Untitled task")
  const running = openTasks.filter((task) => automationState(task) === "active")
  const broken = openTasks.filter((task) => automationState(task) === "attention")
  const notSetUp = openTasks.filter((task) => automationState(task) === "setup")
  const idle = openTasks.filter((task) => ["not-started", "paused", "stopped"].includes(automationState(task)))

  const taskLine = [
    running.length ? (running.length === 1 ? "1 task is running." : `${count(running.length)} tasks are running.`) : "",
    broken.length ? `${names(titled(broken))} ${broken.length === 1 ? "needs" : "need"} fixing.` : "",
    notSetUp.length ? `${names(titled(notSetUp))} ${notSetUp.length === 1 ? "isn't" : "aren't"} set up yet.` : "",
    idle.length ? `${names(titled(idle))} ${idle.length === 1 ? "isn't" : "aren't"} running.` : "",
  ].filter(Boolean).join(" ")

  const unpaid = has("invoices") ? invoices.filter(invoiceIsOpen) : []
  const overdue = unpaid.filter((invoice) => invoiceIsOverdue(invoice)).length
  const invoiceLine = unpaid.length
    ? `${unpaid.length === 1 ? "1 invoice is" : `${count(unpaid.length)} invoices are`} unpaid${overdue ? `, ${count(overdue)} overdue` : ""}.`
    : ""

  const website = websiteLine(summary)
  const lines = [website, taskLine, invoiceLine].filter((line): line is string => Boolean(line))

  // The most useful next steps first, three at most.
  const fixable = [...broken, ...notSetUp, ...idle]
  const fixHref = fixable.length === 1 ? sectionHref("projects", { automation: fixable[0].id }) : sectionHref("projects")
  const actions: { href: string; label: string; external?: boolean }[] = [
    ...(notSetUp.length ? [{ href: fixHref, label: notSetUp.length === 1 && !broken.length ? "Set up my task" : "Set up my tasks" }]
      : broken.length ? [{ href: fixHref, label: broken.length === 1 ? "Fix my task" : "Fix my tasks" }] : []),
    ...(unpaid.length ? [{ href: sectionHref("invoices"), label: "See unpaid invoices" }] : []),
    ...(summary.state === "setup" ? [{ href: sectionHref("analytics"), label: "Connect analytics" }]
      : summary.state === "ready" || summary.state === "error" ? [{ href: sectionHref("analytics"), label: "View analytics" }] : []),
    ...(summary.state === "ready" && !summary.keyEvents ? [{ href: KEY_EVENTS_HELP, label: "Track sign-ups", external: true }] : []),
  ].slice(0, 3)

  return (
    <div className="flex w-full items-start" onClick={(event) => {
      // In the full-screen chat on a phone, a link leaves the chat for its page.
      if (isMobile && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && (event.target as Element).closest("a")) setOpen(false)
    }}>
      <div className="max-w-[88%]">
        {/* The same white bubble as Gaia's replies. */}
        <div className="space-y-3 rounded-[1.5rem] border border-border bg-card px-5 py-3 text-foreground">
          <p>{greeting}{firstName ? `, ${firstName}` : ""}.</p>
          {summary.state === "loading" && <p className="text-muted-foreground" aria-busy="true">Checking your website…</p>}
          {lines.map((line) => <p key={line}>{line}</p>)}
          <p>{lines.length ? "What would you like to do?" : "How can I help?"}</p>
        </div>
        {actions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {actions.map((action) => <Action key={action.label} {...action} />)}
          </div>
        )}
      </div>
    </div>
  )
}
