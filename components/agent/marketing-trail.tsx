"use client"

import Link from "next/link"
import { Check, ChevronRight, CircleAlert, FileText, Loader2, Mail, Megaphone, MessageSquare, Users } from "lucide-react"

import type { AgentRunStep, AgentTrailItem } from "@/components/agent/agent-context"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import type { RunCard } from "@/lib/agent/marketing-trail"

/** What Gaia is doing before its first word of a reply. */
export function TrailThinking() {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      Thinking
    </div>
  )
}

/** A Marketing run as it goes: what Gaia says it is doing, and each thing it did ticked off underneath. */
export function MarketingTrail({ trail, live }: { trail: AgentTrailItem[]; live: boolean }) {
  return (
    <div className="space-y-1.5" aria-live={live ? "polite" : undefined}>
      {trail.map((item, index) => item.kind === "say" ? (
        <div key={index} className="text-base text-foreground md:text-sm">{item.text}</div>
      ) : (
        <div key={index} className="flex items-start gap-2 text-sm text-muted-foreground">
          {item.kind === "failed" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            : item.kind === "doing" && live ? <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            : <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />}
          <span className="min-w-0 leading-5">{item.text}</span>
        </div>
      ))}
      {live && trail[trail.length - 1]?.kind !== "doing" && <TrailThinking />}
    </div>
  )
}

const ICONS: Partial<Record<RunCard["step"], typeof Mail>> = { customers: Users, emails: Mail, social: MessageSquare, ads: Megaphone, articles: FileText }
/** Where each result lives: a tab of its project, or its own page. */
const PLACES = { customers: "leads", emails: "outreach", social: "social", ads: "ads", articles: "library" } as const

/** What a step made. It opens on the page beside the chat. */
export function MarketingCard({ card, projectId }: { card: RunCard; projectId: AgentRunStep["projectId"] }) {
  const page = useOptionalCompanyPage()
  const gaia = useOptionalAgent()
  const Icon = ICONS[card.step] ?? FileText
  const place = PLACES[card.step as keyof typeof PLACES]
  const inside = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><Icon className="size-4" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{card.title}</span>
        {card.detail && <span className="block truncate text-sm text-muted-foreground">{card.detail}</span>}
      </span>
    </>
  )
  const box = "mt-3 flex w-full items-center gap-3 rounded-xl border border-border bg-card p-2.5 text-left"
  if (!page || !place) return <div className={box}>{inside}</div>
  // The Library holds every project's articles together.
  const href = projectId && place !== "library"
    ? `${page.sectionHref("marketing-projects")}/${encodeURIComponent(projectId)}?tab=${place}`
    : page.sectionHref(place)
  return (
    <Link
      href={href}
      // On a phone the chat covers the page, so it steps aside.
      onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) gaia?.setOpen(false) }}
      className={`${box} outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring`}
    >
      {inside}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )
}
