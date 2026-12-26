"use client"

import { useEffect, useState } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useWebsiteSummary, type WebsiteSummary } from "@/components/company/use-website-summary"
import { useAgent } from "@/components/agent/agent-context"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"

const KEY_EVENTS_HELP = "https://support.google.com/analytics/answer/13128484"
const count = (value: number) => new Intl.NumberFormat("en-US").format(value)
const plural = (value: number, word: string) => `${count(value)} ${word}${value === 1 ? "" : "s"}`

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

/**
 * Gaia's opening message for a new company chat: one reply that sums up your day and
 * asks what you'd like to do, with up to three buttons. It is a real chat message,
 * shown while the chat is empty and saved as its first message when you reply.
 */
export function GaiaOpening() {
  const { invoices, sections, sectionHref } = useCompanyPage()
  const { firstName, setOpening, conversations } = useAgent()
  const greeting = useGreeting()
  const summary = useWebsiteSummary()
  const has = (key: string) => sections.some((item) => item.key === key)

  // Tasks where I wrote something they haven't opened yet.
  const news = has("projects") ? conversations.filter((chat) => chat.task && chat.unread) : []
  const taskLine = news.length ? (news.length === 1 ? `There's something new in "${news[0].title}".` : `${count(news.length)} tasks have something new.`) : ""

  const unpaid = has("invoices") ? invoices.filter(invoiceIsOpen) : []
  const overdue = unpaid.filter((invoice) => invoiceIsOverdue(invoice)).length
  const invoiceLine = unpaid.length
    ? `${unpaid.length === 1 ? "1 invoice is" : `${count(unpaid.length)} invoices are`} unpaid${overdue ? `, ${count(overdue)} overdue` : ""}.`
    : ""

  const lines = [websiteLine(summary), taskLine, invoiceLine].filter((line): line is string => Boolean(line))
  const content = [
    `${greeting}${firstName ? `, ${firstName}` : ""}.`,
    ...(summary.state === "loading" ? ["Checking your website…"] : []),
    ...lines,
    lines.length ? "What would you like to do?" : "How can I help?",
  ].join("\n\n")

  // The most useful next steps first, three at most.
  const links: { label: string; href: string; external?: boolean }[] = [
    ...(news.length ? [{ href: news.length === 1 ? sectionHref("projects", { chat: news[0].id }) : sectionHref("projects"), label: news.length === 1 ? "Open task" : "See my tasks" }] : []),
    ...(unpaid.length ? [{ href: sectionHref("invoices"), label: "See unpaid invoices" }] : []),
    ...(summary.state === "setup" ? [{ href: sectionHref("analytics"), label: "Connect analytics" }]
      : summary.state === "ready" || summary.state === "error" ? [{ href: sectionHref("analytics"), label: "View analytics" }] : []),
    ...(summary.state === "ready" && !summary.keyEvents ? [{ href: KEY_EVENTS_HELP, label: "Track sign-ups", external: true }] : []),
  ].slice(0, 3)
  const linksKey = JSON.stringify(links)

  useEffect(() => {
    const parsed = JSON.parse(linksKey) as typeof links
    setOpening({ id: "gaia-opening", role: "assistant", content, intro: true, ...(parsed.length ? { links: parsed } : {}) })
  }, [content, linksKey, setOpening])
  useEffect(() => () => setOpening(null), [setOpening])

  return null
}
