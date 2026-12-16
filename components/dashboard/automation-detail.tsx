"use client"

import { Fragment, useEffect, useState, type FormEvent, type ReactNode } from "react"
import { ArrowRight, CalendarClock, ChevronDown, CircleAlert, CircleCheck, Copy, ListChecks, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { AutomationStatus, RunStatus, runDate, StatTiles, useAutomationRuns } from "@/components/dashboard/automation-parts"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { nextRun, scheduleLabel, WEEKDAYS } from "@/lib/automation-schedule"
import { AUTOMATION_JOBS, automationJob, automationState, RUN_STATUSES, type AutomationRun } from "@/lib/automations"
import { renameProject, updateProject, type Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

type DetailTab = "details" | "activity"

/**
 * An open automation. Its name and buttons are in the breadcrumb row; here are
 * its counts, then what it does, what it has done, and its settings.
 */
export function AutomationDetail({ project, companyId, canEdit, tab: requestedTab, onTab, onPatched, onApprove, running }: {
  project: Project
  companyId: string
  canEdit: boolean
  tab: string | null
  onTab: (tab: DetailTab) => void
  onPatched: (patch: Partial<Project>) => void
  /** Runs it now, which is how waiting reminders are approved. */
  onApprove: () => void
  running: boolean
}) {
  const tabs: [DetailTab, string][] = [["details", "Details"], ["activity", "Activity"]]
  const tab: DetailTab = requestedTab === "activity" ? "activity" : "details"
  const stats = project.automationStats
  // A finished run changes the count, which reloads the history.
  const { runs, failed } = useAutomationRuns(companyId, project.id, stats?.runs)
  const [title, setTitle] = useState(project.title)
  useEffect(() => { setTitle(project.title) }, [project.id, project.title])

  async function saveTitle() {
    const name = title.trim()
    if (!name) { setTitle(project.title); return }
    if (name === project.title) return
    try {
      await renameProject(project.id, name)
      setTitle(name)
      onPatched({ title: name })
      toast.success("Automation renamed")
    } catch (error) {
      console.error("Error renaming automation:", error)
      setTitle(project.title)
      toast.error("The automation could not be renamed.")
    }
  }

  return (
    <div className="mt-5 space-y-5 pb-8">
      <div className="flex flex-wrap items-center gap-2">
        {canEdit ? (
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => void saveTitle()}
            onKeyDown={(event) => {
              if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur() }
              else if (event.key === "Escape") { setTitle(project.title); event.currentTarget.blur() }
            }}
            aria-label="Automation name"
            title="Click to rename"
            className="w-auto min-w-0 max-w-full border-b border-transparent bg-transparent p-0 text-lg font-semibold leading-7 tracking-tight text-foreground outline-none hover:border-input focus-visible:border-foreground [field-sizing:content]"
          />
        ) : (
          <h1 className="text-lg font-semibold tracking-tight text-foreground">{project.title}</h1>
        )}
        <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          <AutomationStatus project={project} />
        </span>
      </div>
      <StatTiles items={[
        { label: "Total runs", value: stats?.runs ?? 0, icon: ListChecks },
        { label: "Successful", value: stats?.successful ?? 0, icon: CircleCheck },
        { label: "Failed", value: stats?.failed ?? 0, icon: CircleAlert },
      ]} />
      {automationState(project) === "attention" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 text-sm">
          <p>{stats?.waiting ? `${stats.waiting} ${stats.waiting === 1 ? "reminder is" : "reminders are"} waiting for approval.` : stats?.lastError}</p>
          {canEdit && Boolean(stats?.waiting) && <Button type="button" size="sm" onClick={onApprove} disabled={running}>{running ? "Sending…" : "Approve and send"}</Button>}
        </div>
      )}
      <div role="tablist" aria-label="Automation" className="flex gap-5 border-b border-border">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => onTab(key)}
            className={cn("-mb-px border-b-2 py-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "details" && (canEdit ? (
        <div className="space-y-5">
          <Settings key={`${project.id}-${project.status}`} project={project} onPatched={onPatched} />
          <JobActions job={automationJob(project)} />
          <RecentActivity runs={runs} failed={failed} onTab={onTab} />
        </div>
      ) : (
        <Overview project={project} runs={runs} failed={failed} onTab={onTab} />
      ))}
      {tab === "activity" && <RunHistory runs={runs} failed={failed} />}
    </div>
  )
}

function Block({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3"><h3 className="text-sm font-medium text-foreground">{title}</h3>{action}</div>
      <div className="rounded-lg border border-border p-4 text-sm">{children}</div>
    </section>
  )
}

function Overview({ project, runs, failed, onTab }: { project: Project; runs: AutomationRun[] | null; failed: boolean; onTab: (tab: DetailTab) => void }) {
  const job = automationJob(project)
  const on = automationState(project) === "active" || automationState(project) === "attention"
  const next = on && !project.automation?.manual ? nextRun(project.automation?.days) : null
  return (
    <div className="space-y-5">
      <Block title="Instructions">
        <p className="whitespace-pre-wrap">{project.description || (job ? `${job.sentence}.` : "No instructions yet.")}</p>
      </Block>
      {!job ? (
        <Block title="Job"><p className="text-muted-foreground">No job chosen, so this doesn&apos;t run.</p></Block>
      ) : (
        <>
          <Block title="Trigger">
            {job.live ? (
              <>
                <div className="flex items-center gap-3">
                  <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
                  <div><p className="font-medium text-foreground">{project.automation?.manual ? "Manual" : "Recurring schedule"}</p><p className="text-muted-foreground">{project.automation?.manual ? "Runs when someone presses Run now" : scheduleLabel(project.automation?.days)}</p></div>
                </div>
                <div className="mt-4 flex justify-between gap-3 border-t border-border pt-4">
                  <span className="text-muted-foreground">Next run</span>
                  <span>{next ? next.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Not scheduled"}</span>
                </div>
              </>
            ) : <p className="text-muted-foreground">This job isn&apos;t available yet, so it doesn&apos;t run.</p>}
          </Block>
          <JobActions job={job} />
        </>
      )}
      <RecentActivity runs={runs} failed={failed} onTab={onTab} />
    </div>
  )
}

function JobActions({ job }: { job: ReturnType<typeof automationJob> }) {
  if (!job) return null
  return (
    <Block title="Actions">
      <ol className="divide-y divide-border">
        {job.steps.map((step, index) => (
          <li key={step.title} className="flex gap-4 py-4 first:pt-0 last:pb-0">
            <span className="tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
            <div><p className="font-medium text-foreground">{step.title}</p><p className="text-muted-foreground">{step.text}</p></div>
          </li>
        ))}
      </ol>
    </Block>
  )
}

function RecentActivity({ runs, failed, onTab }: { runs: AutomationRun[] | null; failed: boolean; onTab: (tab: DetailTab) => void }) {
  return (
    <Block title="Recent activity" action={<Button type="button" variant="ghost" size="sm" onClick={() => onTab("activity")}>View all<ArrowRight className="size-4" aria-hidden="true" /></Button>}>
      {failed ? <p className="text-muted-foreground">Activity couldn&apos;t be loaded.</p>
        : !runs ? <p className="text-muted-foreground">Loading…</p>
        : !runs.length ? <p className="text-muted-foreground">No runs yet.</p>
        : (
          <ul className="divide-y divide-border">
            {runs.slice(0, 3).map((run) => (
              <li key={run.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0"><p className="text-foreground">{run.summary}</p><p className="text-muted-foreground">{runDate(run.at)}</p></div>
                <RunStatus run={run} />
              </li>
            ))}
          </ul>
        )}
    </Block>
  )
}
const runName = (run: AutomationRun) => `RUN-${String(run.number).padStart(3, "0")}`
const TRIGGERS: Record<AutomationRun["trigger"], string> = { scheduled: "Scheduled", manual: "Manual" }

function RunHistory({ runs, failed }: { runs: AutomationRun[] | null; failed: boolean }) {
  const [filter, setFilter] = useState<AutomationRun["status"] | "all">("all")
  const [openId, setOpenId] = useState<string | null>(null)
  if (failed) return <p className="py-8 text-center text-sm text-muted-foreground">Activity couldn&apos;t be loaded.</p>
  if (!runs) return <div className="h-24 animate-pulse rounded-lg bg-muted/50" role="status" aria-label="Loading runs" />
  const shown = filter === "all" ? runs : runs.filter((run) => run.status === filter)

  function copyCsv() {
    const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
    const lines = [["Run", "Date", "Trigger", "Status", "Seconds", "Result"], ...shown.map((run) => [runName(run), run.at, TRIGGERS[run.trigger], RUN_STATUSES[run.status].label, (run.durationMs / 1000).toFixed(1), run.summary])]
    navigator.clipboard.writeText(lines.map((line) => line.map(cell).join(",")).join("\n"))
      .then(() => toast.success("CSV copied"), () => toast.error("Couldn't copy the CSV."))
  }

  return (
    <section aria-label="Run history" className="space-y-3">
      <div className="flex items-center gap-2">
        <Select value={filter} onValueChange={(value) => setFilter(value as AutomationRun["status"] | "all")}>
          <SelectTrigger className="min-w-0 flex-1" aria-label="Status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All runs</SelectItem>
            {Object.entries(RUN_STATUSES).map(([key, status]) => <SelectItem key={key} value={key}>{status.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" onClick={copyCsv} disabled={!shown.length}><Copy className="size-4" aria-hidden="true" />Copy CSV</Button>
      </div>
      {!shown.length ? <p className="py-8 text-center text-sm text-muted-foreground">{runs.length ? "No runs with this status." : "No runs yet."}</p> : (
        <Table className="text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Run</TableHead><TableHead className="max-sm:hidden">Trigger</TableHead><TableHead>Status</TableHead><TableHead className="max-sm:hidden">Duration</TableHead><TableHead className="w-10"><span className="sr-only">Details</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((run) => {
              const open = openId === run.id
              return (
                <Fragment key={run.id}>
                  <TableRow>
                    <TableCell><p className="font-medium text-foreground">{runName(run)}</p><p className="text-muted-foreground">{runDate(run.at)}</p></TableCell>
                    <TableCell className="max-sm:hidden">{TRIGGERS[run.trigger]}</TableCell>
                    <TableCell><RunStatus run={run} /></TableCell>
                    <TableCell className="tabular-nums max-sm:hidden">{run.durationMs < 1000 ? "Under 1s" : `${Math.round(run.durationMs / 1000)}s`}</TableCell>
                    <TableCell>
                      <Button type="button" variant="ghost" size="icon" aria-expanded={open} aria-label={`Details of ${runName(run)}`} onClick={() => setOpenId(open ? null : run.id)}>
                        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                  {open && <TableRow className="hover:bg-transparent"><TableCell colSpan={5} className="whitespace-normal text-muted-foreground">{run.summary}</TableCell></TableRow>}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      )}
    </section>
  )
}

function Option({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-3 first:pt-0 last:pb-0">
      <Checkbox className="mt-0.5" checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} />
      <span><span className="block font-medium text-foreground">{label}</span><span className="text-muted-foreground">{hint}</span></span>
    </label>
  )
}

function Settings({ project, onPatched }: { project: Project; onPatched: (patch: Partial<Project>) => void }) {
  const { user } = useAuth()
  const saved = project.automation
  const [description, setDescription] = useState(project.description ?? "")
  const [jobKey, setJobKey] = useState<string>(saved?.job ?? "")
  const job = AUTOMATION_JOBS.find((item) => item.key === jobKey)
  // An automation with no working job opens as Paused, so choosing one doesn't also turn it on.
  const [active, setActive] = useState(automationState(project) !== "setup" && project.status === "in-progress")
  const [manual, setManual] = useState(saved?.manual === true)
  const [days, setDays] = useState<number[]>(saved?.days?.length ? saved.days : WEEKDAYS.map((item) => item.day))
  const [approval, setApproval] = useState(saved?.approval === true)
  const [retry, setRetry] = useState(saved?.retry !== false)
  const [notifyFailure, setNotifyFailure] = useState(saved?.notifyFailure !== false)
  const [notifySuccess, setNotifySuccess] = useState(saved?.notifySuccess === true)
  const [saving, setSaving] = useState(false)
  const on = active && Boolean(job?.live)
  const valid = manual || days.length > 0

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!valid || saving) return
    setSaving(true)
    try {
      const patch: Partial<Project> = {
        description: description.trim(),
        // Saving as Paused keeps a stopped automation stopped.
        status: on ? "in-progress" : project.status === "done" ? "done" : project.status === "review" ? "review" : "on-hold",
        automation: {
          ...(job ? { job: job.key } : {}),
          manual, days, approval, retry, notifyFailure, notifySuccess,
          // Alerts go to whoever saved these settings last.
          ...(user ? { notifyUid: user.uid } : saved?.notifyUid ? { notifyUid: saved.notifyUid } : {}),
        },
      }
      await updateProject(project.id, patch)
      onPatched(patch)
      toast.success("Settings saved")
    } catch (error) {
      console.error("Error saving automation settings:", error)
      toast.error("The settings could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <Block title="General">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="automation-job">Job</Label>
            <Select value={jobKey} onValueChange={setJobKey}>
              <SelectTrigger id="automation-job" className="w-full"><SelectValue placeholder="Choose a job" /></SelectTrigger>
              <SelectContent>
                {AUTOMATION_JOBS.map((item) => <SelectItem key={item.key} value={item.key}>{item.title}{item.live ? "" : " (not available yet)"}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="automation-instructions">Instructions</Label>
            <Textarea id="automation-instructions" rows={3} value={description} placeholder={job?.sentence} onChange={(event) => setDescription(event.target.value)} />
            <p className="text-muted-foreground">A note for your team. It doesn&apos;t change what the job does.</p>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Status</legend>
            <div className="mt-2 flex gap-5">
              {[true, false].map((value) => (
                <label key={String(value)} className={cn("flex items-center gap-2", value && !job?.live ? "text-muted-foreground" : "cursor-pointer")}>
                  <input type="radio" name="automation-status" className="size-4 accent-primary" checked={on === value} disabled={value && !job?.live} onChange={() => setActive(value)} />
                  {value ? "Active" : "Paused"}
                </label>
              ))}
            </div>
            {!job?.live && <p className="mt-2 text-muted-foreground">{job ? "This job isn't available yet, so it can't be turned on." : "Choose a job to turn this on."}</p>}
          </fieldset>
        </div>
      </Block>
      <Block title="Trigger">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="automation-trigger">When should this automation run?</Label>
            <Select value={manual ? "manual" : "schedule"} onValueChange={(value) => setManual(value === "manual")}>
              <SelectTrigger id="automation-trigger" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="schedule">Recurring schedule</SelectItem>
                <SelectItem value="manual">Only when I run it</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!manual && (
            <fieldset>
              <legend className="text-sm font-medium">Schedule</legend>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                {WEEKDAYS.map((item) => (
                  <label key={item.day} className="flex cursor-pointer items-center gap-2">
                    <Checkbox checked={days.includes(item.day)} onChange={(event) => setDays(event.currentTarget.checked ? [...days, item.day] : days.filter((day) => day !== item.day))} />
                    {item.label}
                  </label>
                ))}
              </div>
              <p className={cn("mt-3", days.length ? "text-muted-foreground" : "text-destructive")}>{days.length ? `${scheduleLabel(days)}, your time.` : "Choose at least one day."}</p>
            </fieldset>
          )}
        </div>
      </Block>
      <Block title="Execution">
        <div className="divide-y divide-border">
          <Option label="Require approval before execution" hint="Scheduled runs wait until someone approves them." checked={approval} onChange={setApproval} />
          <Option label="Automatically retry failed runs" hint="Tries a failed email a second time." checked={retry} onChange={setRetry} />
        </div>
      </Block>
      <Block title="Notifications">
        <div className="divide-y divide-border">
          <Option label="Notify me when something fails" hint="Emails you when a scheduled run fails or is waiting for approval." checked={notifyFailure} onChange={setNotifyFailure} />
          <Option label="Notify me after successful runs" hint="Emails you after a scheduled run that sent something." checked={notifySuccess} onChange={setNotifySuccess} />
        </div>
      </Block>
      <div className="flex justify-end">
        <Button type="submit" disabled={saving || !valid}>{saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Save changes</Button>
      </div>
    </form>
  )
}
