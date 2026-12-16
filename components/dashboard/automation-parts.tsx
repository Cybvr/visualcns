"use client"

import { useEffect, useState } from "react"
import { CircleAlert, CircleCheck, FileText, Search, Target, UsersRound, Volume1, Zap, type LucideIcon } from "lucide-react"

import { Stats } from "@/components/company/sections/section-stats"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { AUTOMATION_CATEGORIES, AUTOMATION_JOBS, AUTOMATION_STATES, RUN_STATUSES, automationJob, automationState, getAutomationRuns, lastRunLabel, type AutomationCategory, type AutomationJob, type AutomationRun } from "@/lib/automations"
import type { Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

const JOB_ICONS: Record<AutomationJob, LucideIcon> = { "invoice-reminders": FileText, "social-posts": Volume1, "customer-follow-ups": UsersRound, "find-leads": Search, "run-ads": Target }

// No dark: versions. The dashboard panel is always light, even when the app theme is dark.
const JOB_COLORS: Record<AutomationJob, string> = {
  "social-posts": "bg-[#EAF2FE] text-[#3B82F6]",
  "customer-follow-ups": "bg-[#F1ECFE] text-[#8B5CF6]",
  "invoice-reminders": "bg-[#FEF6E0] text-[#C98A00]",
  "find-leads": "bg-[#E4F8FB] text-[#0EA5C4]",
  "run-ads": "bg-[#FDECEF] text-[#E5486B]",
}

// Live automations lead the list; the rest keep their template order.
const ORDERED_JOBS = [...AUTOMATION_JOBS].sort((a, b) => Number(b.live) - Number(a.live))

export function AutomationIcon({ job }: { job?: AutomationJob }) {
  const Icon = job ? JOB_ICONS[job] : Zap
  return <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", job ? JOB_COLORS[job] : "bg-muted text-foreground")}><Icon className="size-4" aria-hidden="true" /></span>
}

/** What an automation does, in one sentence. */
export function automationSentence(project: Project) {
  return automationJob(project)?.sentence || project.description || project.service || "Choose what this should do"
}

export function AutomationStatus({ project }: { project: Project }) {
  const state = AUTOMATION_STATES[automationState(project)]
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><span className={cn("size-2 rounded-full", state.dot)} aria-hidden="true" />{state.label}</span>
}

/** Ready-made jobs to try from the top of the page. */
export function AutomationAsk({ onAsk }: { onAsk: (request: string) => void }) {
  return (
    <section aria-label="Try an automation" className="w-full">
      <div className="grid w-full gap-3 md:grid-cols-2 xl:grid-cols-3">
        {ORDERED_JOBS.filter((job) => job.featured).map((job) => (
          <AutomationTemplateCard key={job.key} job={job} onUse={() => onAsk(job.prompt)} />
        ))}
      </div>
    </section>
  )
}

export function AutomationStats({ projects }: { projects: Project[] }) {
  const states = projects.map(automationState)
  const attention = states.filter((state) => state === "attention").length
  const items = [
    { label: "Active automations", value: states.filter((state) => state === "active").length + attention, icon: Zap },
    { label: "Actions completed", value: projects.reduce((total, project) => total + (project.automationStats?.actions ?? 0), 0), icon: CircleCheck },
    { label: "Needs attention", value: attention, icon: CircleAlert },
  ]
  return <StatTiles items={items} />
}

/** Three counts in a row. */
export function StatTiles({ items }: { items: { label: string; value: number; icon: LucideIcon }[] }) {
  return <Stats className="mt-0" items={items.map(({ label, value }) => ({ label, value }))} />
}

/** Ready-made jobs to turn on. */
export function AutomationTemplates({ onUse }: { onUse?: (job: AutomationJob) => void }) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<"all" | AutomationCategory>("all")
  const [hideComingSoon, setHideComingSoon] = useState(false)
  const term = query.trim().toLowerCase()
  const visible = ORDERED_JOBS.filter((job) => {
    if (category !== "all" && job.category !== category) return false
    if (hideComingSoon && !job.live) return false
    if (!term) return true
    return [job.title, job.sentence, job.prompt].some((text) => text.toLowerCase().includes(term))
  })
  const groups = AUTOMATION_CATEGORIES
    .map((name) => ({ name, jobs: visible.filter((job) => job.category === name) }))
    .filter((group) => group.jobs.length > 0)
  const pillClass = (active: boolean) => cn(
    "rounded-full px-4 py-1.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
    active ? "bg-foreground text-background" : "bg-background text-foreground hover:bg-muted",
  )
  return (
    <div className="mt-5 space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search automations"
          aria-label="Search automations"
          className="h-12 rounded-xl border-0 bg-muted/40 pl-11 pr-4 text-base shadow-none"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category">
          <button type="button" onClick={() => setCategory("all")} aria-pressed={category === "all"} className={pillClass(category === "all")}>All</button>
          {AUTOMATION_CATEGORIES.map((name) => (
            <button key={name} type="button" onClick={() => setCategory(name)} aria-pressed={category === name} className={pillClass(category === name)}>{name}</button>
          ))}
        </div>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <Checkbox checked={hideComingSoon} onChange={(event) => setHideComingSoon(event.currentTarget.checked)} />
          Hide coming soon
        </label>
      </div>
      {groups.length ? (
        <div className="overflow-hidden rounded-xl bg-muted/30">
          {groups.map((group) => (
            <section key={group.name} aria-label={group.name}>
              <h3 className="px-5 pt-4 pb-1 text-xs font-medium text-muted-foreground">{group.name}</h3>
              <ul>
                {group.jobs.map((job) => (
                  <li key={job.key}>
                    <AutomationTemplateRow job={job} onUse={onUse ? () => onUse(job.key) : undefined} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-muted/30 px-5 py-10 text-center text-sm text-muted-foreground">No automations match these filters.</p>
      )}
    </div>
  )
}

function AutomationTemplateRow({ job, onUse }: { job: (typeof AUTOMATION_JOBS)[number]; onUse?: () => void }) {
  const content = (
    <>
      <AutomationIcon job={job.key} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{job.title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{job.sentence}{job.sentence.endsWith(".") ? "" : "."}</span>
      </span>
      {!job.live
        ? <span className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "pointer-events-none w-28 shrink-0 justify-center rounded-lg text-muted-foreground")}>Coming soon</span>
        : onUse && <span className={cn(buttonVariants({ variant: "default", size: "lg" }), "pointer-events-none w-28 shrink-0 justify-center rounded-lg")} aria-hidden="true">Create</span>}
    </>
  )
  return onUse ? (
    <button
      type="button"
      onClick={onUse}
      aria-label={job.live ? `Create ${job.title}` : `Set up ${job.title}`}
      className="flex w-full cursor-pointer items-center gap-4 px-5 py-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {content}
    </button>
  ) : (
    <div className="flex w-full items-center gap-4 px-5 py-3">{content}</div>
  )
}

/** One automation template, shared by the Try suggestions and the Templates tab. */
export function AutomationTemplateCard({ job, onUse, actionLabel = "Create", available = job.live }: {
  job: (typeof AUTOMATION_JOBS)[number]
  onUse?: () => void
  actionLabel?: string
  available?: boolean
}) {
  const action = !available
    ? <span className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "pointer-events-none rounded-lg text-muted-foreground")}>Coming soon</span>
    : onUse && <span className={cn(buttonVariants({ variant: "default", size: "lg" }), "pointer-events-none rounded-lg")} aria-hidden="true">{actionLabel}</span>
  const content = (
    <CardContent className="flex h-full flex-col items-start p-5">
      <AutomationIcon job={job.key} />
      <div className="mt-4 min-w-0 flex-1">
        <p className="text-base font-medium text-foreground">{job.title}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{job.sentence}{job.sentence.endsWith(".") ? "" : "."}</p>
      </div>
      {action && <span className="mt-5">{action}</span>}
    </CardContent>
  )
  return onUse ? (
    <button
      type="button"
      onClick={onUse}
      aria-label={available ? `${actionLabel} ${job.title}` : `Set up ${job.title}`}
      className="group block h-full w-full cursor-pointer rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className="h-full bg-muted/40 py-0 transition-colors group-hover:bg-muted/60">{content}</Card>
    </button>
  ) : (
    <Card className="h-full bg-muted/40 py-0">{content}</Card>
  )
}

export function RunStatus({ run }: { run: AutomationRun }) {
  const status = RUN_STATUSES[run.status]
  return <span className="inline-flex shrink-0 items-center gap-2"><span className={cn("size-2 shrink-0 rounded-full", status.dot)} aria-hidden="true" />{status.label}</span>
}

export function runDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
}

/** A company's runs, newest first. With a project, only its own. Loads again when `version` changes. */
export function useAutomationRuns(companyId: string, projectId?: string, version?: number) {
  const [runs, setRuns] = useState<AutomationRun[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    setFailed(false)
    getAutomationRuns(companyId)
      .then((found) => { if (active) setRuns(projectId ? found.filter((run) => run.projectId === projectId) : found) })
      .catch((error) => {
        console.error("Error loading automation activity:", error)
        if (active) setFailed(true)
      })
    return () => { active = false }
  }, [companyId, projectId, version])

  return { runs, failed }
}

/** What every automation did, newest first. */
export function AutomationActivity({ companyId }: { companyId: string }) {
  const { runs, failed } = useAutomationRuns(companyId)
  if (failed) return <p className="py-8 text-center text-sm text-muted-foreground">Activity couldn&apos;t be loaded.</p>
  if (!runs) return <div className="my-4 h-24 animate-pulse rounded-lg bg-muted/50" role="status" aria-label="Loading activity" />
  if (!runs.length) return <p className="py-8 text-center text-sm text-muted-foreground">No runs yet.</p>
  return (
    <ul className="divide-y divide-border">
      {runs.map((run) => (
        <li key={run.id} className="flex items-start gap-3 py-4 text-sm">
          {run.status === "successful"
            ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="Done" />
            : <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-600" aria-label="Needs attention" />}
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">{run.title}</p>
            <p className="text-muted-foreground">{run.summary}</p>
          </div>
          <time dateTime={run.at} className="shrink-0 text-muted-foreground">{lastRunLabel(run.at)}</time>
        </li>
      ))}
    </ul>
  )
}
