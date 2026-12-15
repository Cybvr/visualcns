"use client"

import { useEffect, useState, type FormEvent } from "react"
import { ArrowUp, CircleAlert, CircleCheck, FileText, Megaphone, Sparkles, UsersRound, Zap, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AUTOMATION_JOBS, AUTOMATION_STATES, RUN_STATUSES, automationJob, automationState, getAutomationRuns, lastRunLabel, type AutomationJob, type AutomationRun } from "@/lib/automations"
import type { Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

const JOB_ICONS: Record<AutomationJob, LucideIcon> = { "invoice-reminders": FileText, "social-posts": Megaphone, "customer-follow-ups": UsersRound }

export function AutomationIcon({ job }: { job?: AutomationJob }) {
  const Icon = job ? JOB_ICONS[job] : Zap
  return <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Icon className="size-4" aria-hidden="true" /></span>
}

/** What an automation does, in one sentence. */
export function automationSentence(project: Project) {
  return automationJob(project)?.sentence || project.description || project.service || "Choose what this should do"
}

export function AutomationStatus({ project }: { project: Project }) {
  const state = AUTOMATION_STATES[automationState(project)]
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><span className={cn("size-2 rounded-full", state.dot)} aria-hidden="true" />{state.label}</span>
}

/** Describe a job in plain words, or pick a suggestion. Sending it opens the set-up dialog; nothing turns on here. */
export function AutomationAsk({ onAsk }: { onAsk: (request: string) => void }) {
  const [request, setRequest] = useState("")

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!request.trim()) return
    onAsk(request.trim())
    setRequest("")
  }

  return (
    <section aria-labelledby="automation-ask" className="rounded-lg border border-border p-4 sm:p-5">
      <h3 id="automation-ask" className="flex items-center gap-3 text-lg font-medium text-foreground">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Sparkles className="size-5" aria-hidden="true" /></span>
        What do you want to automate?
      </h3>
      <form onSubmit={submit} className="mt-4 flex items-center gap-2">
        <Input value={request} onChange={(event) => setRequest(event.target.value)} aria-label="What to automate" placeholder="Describe the task" className="min-w-0 flex-1" />
        <Button type="submit" size="icon" aria-label="Create this automation" disabled={!request.trim()}><ArrowUp className="size-4" aria-hidden="true" /></Button>
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Try</span>
        {AUTOMATION_JOBS.map((job) => <Button key={job.key} type="button" size="sm" variant="outline" onClick={() => onAsk(job.prompt)}>{job.prompt}</Button>)}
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
  return (
    <dl className="grid grid-cols-3 gap-3">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="flex min-w-0 flex-col justify-between rounded-lg border border-border p-4">
          <dt className="flex items-start justify-between gap-2 text-sm text-muted-foreground">{label}<Icon className="size-4 shrink-0 max-sm:hidden" aria-hidden="true" /></dt>
          <dd className="mt-3 text-2xl font-semibold tabular-nums text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Ready-made jobs to turn on. */
export function AutomationTemplates({ onUse }: { onUse?: (job: AutomationJob) => void }) {
  return (
    <ul className="divide-y divide-border">
      {AUTOMATION_JOBS.map((job) => (
        <li key={job.key} className="flex items-center gap-3 py-4">
          <AutomationIcon job={job.key} />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">{job.title}</p>
            <p className="text-sm text-muted-foreground">{job.sentence}</p>
          </div>
          {!job.live
            ? <span className="shrink-0 text-sm text-muted-foreground">Coming soon</span>
            : onUse && <Button type="button" variant="outline" onClick={() => onUse(job.key)}>Use</Button>}
        </li>
      ))}
    </ul>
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
