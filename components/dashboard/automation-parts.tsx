"use client"

import { useEffect, useState } from "react"
import { CircleAlert, CircleCheck, Clock, FileText, Plus, Search, Target, UsersRound, Volume1, Zap, type LucideIcon } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import { scheduleLabel } from "@/lib/automation-schedule"
import { AUTOMATION_JOBS, AUTOMATION_STATES, RUN_STATUSES, automationJob, automationState, getAutomationRuns, lastRunLabel, type AutomationJob, type AutomationRun } from "@/lib/automations"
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

export function AutomationIcon({ job, hoverPlus = false }: { job?: AutomationJob; hoverPlus?: boolean }) {
  const Icon = job ? JOB_ICONS[job] : Zap
  return (
    <span className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-xl", job ? JOB_COLORS[job] : "bg-muted text-foreground")}>
      <Icon className={cn("size-4 transition-opacity", hoverPlus && "group-hover:opacity-0")} aria-hidden="true" />
      {hoverPlus && <Plus className="absolute inset-0 m-auto size-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
    </span>
  )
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

/** Counts, one compact row each in three columns. */
export function StatTiles({ items }: { items: { label: string; value: number; icon: LucideIcon }[] }) {
  return (
    <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
      {items.map(({ label, value }) => (
        <div key={label} className="flex min-w-0 items-baseline justify-start gap-2">
          <dt className="truncate text-xs text-muted-foreground">{label}</dt>
          <dd className="shrink-0 text-xs font-semibold tabular-nums text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Ready-made jobs to turn on. */
export function AutomationTemplates({ onUse }: { onUse?: (job: AutomationJob) => void }) {
  return (
    <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2">
      {ORDERED_JOBS.map((job) => (
        <AutomationTemplateRow key={job.key} job={job} onUse={onUse ? () => onUse(job.key) : undefined} />
      ))}
    </div>
  )
}

function AutomationTemplateRow({ job, onUse }: { job: (typeof AUTOMATION_JOBS)[number]; onUse?: () => void }) {
  const content = (
    <>
      <AutomationIcon job={job.key} hoverPlus={Boolean(onUse)} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">{job.title}</span>
          {!job.live && <span className="shrink-0 text-xs text-muted-foreground">Coming soon</span>}
        </span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{job.sentence}{job.sentence.endsWith(".") ? "" : "."}</span>
        <span className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="size-4 shrink-0" aria-hidden="true" />
          {scheduleLabel()}
        </span>
      </span>
    </>
  )
  return onUse ? (
    <button
      type="button"
      onClick={onUse}
      aria-label={job.live ? `Create ${job.title}` : `Set up ${job.title}`}
      className="group flex w-full cursor-pointer items-start gap-3 rounded-xl p-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {content}
    </button>
  ) : (
    <div className="group flex w-full items-start gap-3 rounded-xl p-3">{content}</div>
  )
}

/** One automation template, shared by the Try suggestions and the Templates tab. */
export function AutomationTemplateCard({ job, onUse, actionLabel = "Create", available = job.live }: {
  job: (typeof AUTOMATION_JOBS)[number]
  onUse?: () => void
  actionLabel?: string
  available?: boolean
}) {
  const content = (
    <CardContent className="flex h-full flex-col items-start p-5">
      <AutomationIcon job={job.key} hoverPlus={Boolean(onUse)} />
      <div className="mt-4 min-w-0 flex-1">
        <p className="text-base font-medium text-foreground">{job.title}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{job.sentence}{job.sentence.endsWith(".") ? "" : "."}</p>
      </div>
      {!available && <span className="mt-4 text-xs text-muted-foreground">Coming soon</span>}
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
