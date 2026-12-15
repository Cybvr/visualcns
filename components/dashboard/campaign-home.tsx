"use client"

import { useState } from "react"

import { formatBriefDate, resolveBrief } from "@/lib/campaign-brief"
import type { Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

export type CampaignTab = "home" | "build" | "analytics" | "about" | "creatives" | "media" | "tasks" | "settings"
export type CampaignQuickAction = "run" | "post" | "media"

type HomeTab = "overview" | "execution" | "audience" | "results"

/**
 * MOCKUP: sample figures until the campaign's numbers come from its ad accounts,
 * leads and sales. Every number on this page reads from here.
 */
const SAMPLE = {
  objective: { label: "Acquire 100 new customers", metric: "Customers acquired", current: 48, target: 100 },
  revenue: 3840,
  spend: 420,
  budget: 500,
  currency: "EUR",
  offer: "Spring Sale — 20% off",
  target: "New customers interested in the product category.",
  channels: ["Instagram", "Facebook", "Website"],
  execution: [
    { label: "Audience research", status: "Completed" },
    { label: "Social content", status: "Published" },
    { label: "Paid advertising", status: "Running" },
    { label: "Website promotion", status: "Live" },
    { label: "Lead capture", status: "Active" },
    { label: "Customer follow-up", status: "Running" },
  ],
  funnel: [
    { label: "Prospects identified", value: 1260 },
    { label: "Interested prospects", value: 310 },
    { label: "Qualified leads", value: 126 },
    { label: "New customers", value: 48 },
  ],
  visits: 1482,
  activity: [
    { label: "New customer acquired", when: "Today" },
    { label: "Advertising optimised", when: "Today" },
    { label: "Spring Sale promotion published", when: "Yesterday" },
  ],
}

const money = (value: number, digits = 0) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: SAMPLE.currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
const number = (value: number) => new Intl.NumberFormat("en-GB").format(value)

const STATUS_LABEL: Record<string, string> = { "in-progress": "Running", review: "In review", done: "Done", "on-hold": "Paused" }

/** A campaign as one measurable objective: how far along it is, what it earned and cost, and what's being done. */
export function CampaignHome({ project }: { project: Project }) {
  const [tab, setTab] = useState<HomeTab>("overview")
  const brief = resolveBrief(project.brief)
  // The plan keeps the campaign's own run dates; older campaigns only have the brief's posting window.
  const dates = [project.startDate || brief.postFrom, project.endDate || brief.postTo].filter(Boolean).map(formatBriefDate).join(" – ")
  // The budget typed into the plan, when it has one.
  const budget = Number(project.budget) > 0 ? money(Number(project.budget)) : "Not set"
  const { objective } = SAMPLE
  const progress = Math.min(100, Math.round((objective.current / objective.target) * 100))
  const costPerCustomer = objective.current ? SAMPLE.spend / objective.current : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", project.status === "in-progress" ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground")}>
          {STATUS_LABEL[project.status] ?? "Planned"}
        </span>
        {dates && <span>{dates}</span>}
      </div>

      <section aria-labelledby="campaign-objective" className="space-y-3 rounded-xl border border-border p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Automation objective</p>
        <h3 id="campaign-objective" className="text-lg font-semibold text-foreground">{objective.label}</h3>
        <div className="flex items-end justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{objective.metric}</span>
          <span className="font-semibold tabular-nums text-foreground">{objective.current} / {objective.target}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={objective.target} aria-valuenow={objective.current} aria-label={objective.metric}>
          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${progress}%` }} />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Revenue generated", value: money(SAMPLE.revenue) },
          { label: "Automation spend", value: money(SAMPLE.spend) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-border p-4">
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{item.value}</p>
          </div>
        ))}
      </div>

      <div role="tablist" aria-label="Automation details" className="grid grid-cols-4 gap-1 rounded-full bg-muted/50 p-1">
        {(["overview", "execution", "audience", "results"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "h-8 rounded-full text-sm capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              tab === key ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {key}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="space-y-4 text-sm">
        {tab === "overview" && (
          <>
            <div className="space-y-1">
              <h4 className="font-semibold text-foreground">{SAMPLE.offer}</h4>
              <p className="text-muted-foreground">Target: {SAMPLE.target}</p>
            </div>
            <Section title="Automation settings">
              <List items={[`Budget: ${budget}`, `Duration: ${dates || "Not set"}`, `Channels: ${SAMPLE.channels.join(", ")}`]} />
            </Section>
          </>
        )}

        {tab === "execution" && (
          <Section title="Automation execution">
            <ul className="divide-y divide-border">
              {SAMPLE.execution.map((step) => (
                <li key={step.label} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-foreground">{step.label}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">{step.status}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {tab === "audience" && (
          <Section title="Customer acquisition">
            <List items={SAMPLE.funnel.map((step) => `${step.label}: ${number(step.value)}`)} />
          </Section>
        )}

        {tab === "results" && (
          <Section title="Automation results">
            <List items={[
              `New customers: ${number(objective.current)}`,
              `Qualified leads: ${number(SAMPLE.funnel[2].value)}`,
              `Website visits: ${number(SAMPLE.visits)}`,
              `Revenue: ${money(SAMPLE.revenue)}`,
              `Acquisition cost: ${money(costPerCustomer, 2)}`,
            ]} />
          </Section>
        )}

        <div className="border-t border-border pt-4">
          <Section title="Automation activity history">
            <List items={SAMPLE.activity.map((item) => `${item.label} · ${item.when}`)} />
          </Section>
        </div>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h4 className="font-semibold text-foreground">{title}</h4>
      {children}
    </section>
  )
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-foreground">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  )
}
