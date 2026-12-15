"use client"

import { Fragment, useState, type FormEvent, type ReactNode } from "react"
import { ArrowRight, CalendarClock, ChevronDown, CircleAlert, CircleCheck, Copy, ListChecks, Loader2, Pencil } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { AutomationStatus, RunStatus, runDate, StatTiles, useAutomationRuns } from "@/components/dashboard/automation-parts"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { nextRun, scheduleLabel, WEEKDAYS } from "@/lib/automation-schedule"
import { automationJob, automationState, RUN_STATUSES, type AutomationRun } from "@/lib/automations"
import { renameProject, updateProject, type Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

type DetailTab = "overview" | "activity" | "settings"

/**
 * An open automation. Its name and buttons are in the breadcrumb row; here are
 * its counts, then what it does, what it has done, and its settings.
 */
export function AutomationDetail({ project, companyId, canEdit, tab: requestedTab, onTab, onPatched, onSetUp, onApprove, running }: {
  project: Project
  companyId: string
  canEdit: boolean
  tab: string | null
  onTab: (tab: DetailTab) => void
  onPatched: (patch: Partial<Project>) => void
  onSetUp: () => void
  /** Runs it now, which is how waiting reminders are approved. */
  onApprove: () => void
  running: boolean
}) {
  const tabs: [DetailTab, string][] = [["overview", "Overview"], ["activity", "Activity"], ...(canEdit ? [["settings", "Settings"] as [DetailTab, string]] : [])]
  const tab = tabs.find(([key]) => key === requestedTab)?.[0] ?? "overview"
  const stats = project.automationStats
  // A finished run changes the count, which reloads the history.
  const { runs, failed } = useAutomationRuns(companyId, project.id, stats?.runs)

  return (
    <div className="space-y-5 pb-8">
      <p className="text-sm"><AutomationStatus project={project} /></p>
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
      {tab === "overview" && <Overview project={project} runs={runs} failed={failed} canEdit={canEdit} onTab={onTab} onSetUp={onSetUp} />}
      {tab === "activity" && <RunHistory runs={runs} failed={failed} />}
      {tab === "settings" && <Settings key={`${project.id}-${project.status}`} project={project} onPatched={onPatched} onSetUp={onSetUp} />}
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

function Overview({ project, runs, failed, canEdit, onTab, onSetUp }: { project: Project; runs: AutomationRun[] | null; failed: boolean; canEdit: boolean; onTab: (tab: DetailTab) => void; onSetUp: () => void }) {
  const job = automationJob(project)
  const on = automationState(project) === "active" || automationState(project) === "attention"
  const next = on ? nextRun(project.automation?.days) : null
  const edit = canEdit ? <Button type="button" variant="ghost" size="sm" onClick={() => onTab("settings")}><Pencil className="size-4" aria-hidden="true" />Edit</Button> : undefined
  return (
    <div className="space-y-5">
      <Block title="Instructions" action={edit}>
        <p className="whitespace-pre-wrap">{project.description || (job ? `${job.sentence}.` : "No instructions yet.")}</p>
      </Block>
      {!job ? (
        <Block title="Job">
          <div className="flex items-center justify-between gap-3">
            <p className="text-muted-foreground">No job chosen, so this doesn&apos;t run.</p>
            {canEdit && <Button type="button" variant="outline" size="sm" onClick={onSetUp}>Set up</Button>}
          </div>
        </Block>
      ) : (
        <>
          <Block title="Trigger" action={job.live ? edit : undefined}>
            {job.live ? (
              <>
                <div className="flex items-center gap-3">
                  <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
                  <div><p className="font-medium text-foreground">Recurring schedule</p><p className="text-muted-foreground">{scheduleLabel(project.automation?.days)}</p></div>
                </div>
                <div className="mt-4 flex justify-between gap-3 border-t border-border pt-4">
                  <span className="text-muted-foreground">Next run</span>
                  <span>{next ? next.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Not scheduled"}</span>
                </div>
              </>
            ) : <p className="text-muted-foreground">This job isn&apos;t available yet, so it doesn&apos;t run.</p>}
          </Block>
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
        </>
      )}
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
    </div>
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

function Settings({ project, onPatched, onSetUp }: { project: Project; onPatched: (patch: Partial<Project>) => void; onSetUp: () => void }) {
  const { user } = useAuth()
  const job = automationJob(project)
  const saved = project.automation
  const [title, setTitle] = useState(project.title)
  const [description, setDescription] = useState(project.description ?? "")
  const [active, setActive] = useState(project.status === "in-progress")
  const [days, setDays] = useState<number[]>(saved?.days?.length ? saved.days : WEEKDAYS.map((item) => item.day))
  const [approval, setApproval] = useState(saved?.approval === true)
  const [retry, setRetry] = useState(saved?.retry !== false)
  const [notifyFailure, setNotifyFailure] = useState(saved?.notifyFailure !== false)
  const [notifySuccess, setNotifySuccess] = useState(saved?.notifySuccess === true)
  const [saving, setSaving] = useState(false)
  const valid = Boolean(title.trim()) && days.length > 0

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!valid || saving) return
    setSaving(true)
    try {
      const name = title.trim()
      const patch: Partial<Project> = {
        description: description.trim(),
        ...(saved && job?.live ? {
          // Pausing keeps a stopped automation stopped.
          status: active ? "in-progress" : project.status === "done" ? "done" : "on-hold",
          automation: {
            ...saved, days, approval, retry, notifyFailure, notifySuccess,
            // Alerts go to whoever saved these settings last.
            ...(user ? { notifyUid: user.uid } : {}),
          },
        } : {}),
      }
      if (name !== project.title) await renameProject(project.id, name)
      await updateProject(project.id, patch)
      onPatched(name !== project.title ? { ...patch, title: name } : patch)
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
          <div className="space-y-1.5"><Label htmlFor="automation-title">Automation name</Label><Input id="automation-title" value={title} onChange={(event) => setTitle(event.target.value)} required /></div>
          <div className="space-y-1.5">
            <Label htmlFor="automation-instructions">Instructions</Label>
            <Textarea id="automation-instructions" rows={3} value={description} placeholder={job?.sentence} onChange={(event) => setDescription(event.target.value)} />
            {job?.live && <p className="text-muted-foreground">A note for your team. It doesn&apos;t change the reminder emails.</p>}
          </div>
          {job?.live && (
            <fieldset>
              <legend className="text-sm font-medium">Status</legend>
              <div className="mt-2 flex gap-5">
                {[true, false].map((value) => (
                  <label key={String(value)} className="flex cursor-pointer items-center gap-2">
                    <input type="radio" name="automation-status" className="size-4 accent-primary" checked={active === value} onChange={() => setActive(value)} />
                    {value ? "Active" : "Paused"}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      </Block>
      {job?.live ? (
        <>
          <Block title="Trigger">
            <fieldset>
              <legend className="font-medium text-foreground">Run on</legend>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                {WEEKDAYS.map((item) => (
                  <label key={item.day} className="flex cursor-pointer items-center gap-2">
                    <Checkbox checked={days.includes(item.day)} onChange={(event) => setDays(event.currentTarget.checked ? [...days, item.day] : days.filter((day) => day !== item.day))} />
                    {item.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className={cn("mt-3", days.length ? "text-muted-foreground" : "text-destructive")}>{days.length ? scheduleLabel(days) : "Choose at least one day."}</p>
          </Block>
          <Block title="Execution">
            <div className="divide-y divide-border">
              <Option label="Require approval" hint="Scheduled reminders wait until someone approves them." checked={approval} onChange={setApproval} />
              <Option label="Retry failed emails" hint="Tries a second time if an email isn't accepted." checked={retry} onChange={setRetry} />
            </div>
          </Block>
          <Block title="Notifications">
            <div className="divide-y divide-border">
              <Option label="Email me when it needs attention" hint="When a scheduled run fails or is waiting for approval." checked={notifyFailure} onChange={setNotifyFailure} />
              <Option label="Email me when reminders are sent" hint="After a scheduled run that sent at least one." checked={notifySuccess} onChange={setNotifySuccess} />
            </div>
          </Block>
        </>
      ) : (
        <Block title="Job">
          <div className="flex items-center justify-between gap-3">
            <p className="text-muted-foreground">{job ? `${job.title} isn't available yet.` : "No job chosen."}</p>
            <Button type="button" variant="outline" size="sm" onClick={onSetUp}>{job ? "Change" : "Set up"}</Button>
          </div>
        </Block>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={saving || !valid}>{saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Save changes</Button>
      </div>
    </form>
  )
}
