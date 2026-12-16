"use client"

import { Fragment, useEffect, useState, type ReactNode } from "react"
import { CalendarClock, ChevronDown, CircleAlert, CircleCheck, Copy, ListChecks, Loader2, X } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { AutomationContentPicker, softField } from "@/components/dashboard/automation-content"
import { AutomationStatus, RunStatus, runDate, StatTiles, useAutomationRuns } from "@/components/dashboard/automation-parts"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { hourLabel, nextRun, scheduleTime, WEEKDAYS } from "@/lib/automation-schedule"
import { AUTOMATION_CONTENT, AUTOMATION_JOBS, automationContentType, automationJob, automationState, RUN_STATUSES, type AutomationRun } from "@/lib/automations"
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
  const ngai = useCompanyNgai()
  const setNgaiOpen = ngai?.setOpen
  useEffect(() => {
    setNgaiOpen?.(true)
  }, [project.id, setNgaiOpen])

  const tabs: [DetailTab, string][] = [["details", "Settings"], ["activity", "Activity"]]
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
          <h1 className="min-w-0 text-lg font-semibold leading-7 tracking-tight text-foreground">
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
              className="w-auto min-w-0 max-w-full border-b border-transparent bg-transparent p-0 font-semibold tracking-tight text-foreground outline-none hover:border-input focus-visible:border-foreground [field-sizing:content]"
            />
          </h1>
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
        <Settings key={`${project.id}-${project.status}`} project={project} companyId={companyId} onPatched={onPatched} />
      ) : (
        <Overview project={project} onTab={onTab} />
      ))}
      {tab === "activity" && <RunHistory runs={runs} failed={failed} />}
    </div>
  )
}

function Block({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-border pb-6 last:border-b-0">
      <div className="mb-3 flex min-h-8 items-center justify-between gap-3"><h3 className="text-lg font-semibold tracking-tight text-foreground">{title}</h3>{action}</div>
      <div className="text-sm">{children}</div>
    </section>
  )
}

function Overview({ project, onTab }: { project: Project; onTab: (tab: DetailTab) => void }) {
  const job = automationJob(project)
  const on = automationState(project) === "active" || automationState(project) === "attention"
  const next = on && !project.automation?.manual ? nextRun(project.automation) : null
  return (
    <div className="space-y-5">
      <Block title="Instructions">
        <p className="whitespace-pre-wrap">{project.description || (job ? `${job.sentence}.` : "No instructions yet.")}</p>
      </Block>
      {!job ? (
        <Block title="Job"><p className="text-muted-foreground">No job chosen, so this doesn&apos;t run.</p></Block>
      ) : (
        <>
          <JobActions job={job} />
          <Block title="Works with">
            <p>{project.automation?.content?.ids ? `${project.automation.content.ids.length} selected ${AUTOMATION_CONTENT[automationContentType(project)].plural}` : `All ${AUTOMATION_CONTENT[automationContentType(project)].plural}`}</p>
          </Block>
          <Block title="Schedule">
            {job.live ? (
              <>
                <div className="flex items-center gap-3">
                  <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
                  <div><p className="font-medium text-foreground">{project.automation?.manual ? "Manual" : "Recurring schedule"}</p></div>
                </div>
                <div className="mt-4 flex justify-between gap-3 border-t border-border pt-4">
                  <span className="text-muted-foreground">Next run</span>
                  <span>{next ? next.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Not scheduled"}</span>
                </div>
              </>
            ) : <p className="text-muted-foreground">This job isn&apos;t available yet, so it doesn&apos;t run.</p>}
          </Block>
        </>
      )}
    </div>
  )
}

/** What the automation does each run, as numbered steps. */
function JobActions({ job }: { job: ReturnType<typeof automationJob> }) {
  if (!job) return null
  return (
    <Block title="Task">
      <ol className="space-y-3">
        {job.steps.map((step, index) => (
          <li key={step.title} className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground" aria-hidden="true">{index + 1}</span>
            <span className="text-base text-foreground md:text-sm">{step.title}</span>
          </li>
        ))}
      </ol>
    </Block>
  )
}

const runName = (run: AutomationRun) => run.event === "status" ? run.summary : `RUN-${String(run.number).padStart(3, "0")}`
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

function Settings({ project, companyId, onPatched }: { project: Project; companyId: string; onPatched: (patch: Partial<Project>) => void }) {
  const { user } = useAuth()
  const saved = project.automation
  const savedType = automationContentType(project)
  const [content, setContent] = useState<{ type: typeof savedType; ids?: string[] }>({ type: savedType, ids: saved?.content?.ids })
  const { job: contentJob, plural } = AUTOMATION_CONTENT[content.type]
  const job = AUTOMATION_JOBS.find((item) => item.key === contentJob)
  const [manual, setManual] = useState(saved?.manual === true)
  const [days, setDays] = useState<number[]>(saved?.days?.length ? saved.days : WEEKDAYS.map((item) => item.day))
  const [{ hour, timeZone }, setTime] = useState(() => scheduleTime(saved))
  const [approval, setApproval] = useState(saved?.approval === true)
  const [retry, setRetry] = useState(saved?.retry !== false)
  const [notifyFailure, setNotifyFailure] = useState(saved?.notifyFailure !== false)
  const [notifySuccess, setNotifySuccess] = useState(saved?.notifySuccess === true)
  const [saving, setSaving] = useState(false)
  const valid = manual || days.length > 0

  async function save(event: { preventDefault: () => void }) {
    event.preventDefault()
    if (!valid || saving) return
    setSaving(true)
    const before = scheduleTime(saved)
    const beforeDays = saved?.days?.length ? saved.days : WEEKDAYS.map((item) => item.day)
    // A different job also waits for the next start time.
    const rescheduled = saved?.job !== job?.key || manual !== (saved?.manual === true) || hour !== before.hour
      || days.length !== beforeDays.length || days.some((day) => !beforeDays.includes(day))
    const activeFrom = rescheduled ? new Date().toISOString() : saved?.activeFrom
    try {
      const patch: Partial<Project> = {
        ...(project.status === "in-progress" && !job?.live ? { status: "on-hold" as const } : {}),
        automation: {
          ...(job ? { job: job.key } : {}),
          content: { type: content.type, ...(content.ids ? { ids: content.ids } : {}) },
          manual, days, hour, timeZone, approval, retry, notifyFailure, notifySuccess,
          ...(activeFrom ? { activeFrom } : {}),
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
      <JobActions key={job?.key} job={job} />
      <Block title="Works with">
        <AutomationContentPicker
          companyId={companyId}
          type={content.type}
          ids={content.ids}
          onType={(type) => setContent({ type })}
          onIds={(ids) => setContent({ type: content.type, ids })}
        />
        {!job?.live && <p className="mt-3 text-muted-foreground">Automations can&apos;t work on {plural} yet. You can save your setup, and it won&apos;t run until that&apos;s ready.</p>}
      </Block>
      <Block title="Schedule">
        <ScheduleFields manual={manual} days={days} hour={hour} onManual={setManual} onDays={setDays} onHour={(value) => setTime({ hour: value, timeZone })} />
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

type Frequency = "daily" | "weekdays" | "weekly" | "custom" | "manual"
const ALL_DAYS = WEEKDAYS.map((item) => item.day)
const WORK_DAYS = [1, 2, 3, 4, 5]
const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((day) => b.includes(day))
const shortDay = (day: number) => WEEKDAYS.find((item) => item.day === day)?.label.slice(0, 3) ?? ""

function frequencyOf(manual: boolean, days: number[]): Frequency {
  if (manual) return "manual"
  if (sameDays(days, ALL_DAYS)) return "daily"
  if (sameDays(days, WORK_DAYS)) return "weekdays"
  if (days.length === 1) return "weekly"
  return "custom"
}

/** How often it runs, and the day and time, as two soft dropdowns. */
function ScheduleFields({ manual, days, hour, onManual, onDays, onHour }: {
  manual: boolean
  days: number[]
  hour: number
  onManual: (manual: boolean) => void
  onDays: (days: number[]) => void
  onHour: (hour: number) => void
}) {
  // Custom stays chosen while its days are being picked, even if they briefly match another option.
  const [custom, setCustom] = useState(() => frequencyOf(manual, days) === "custom")
  const frequency: Frequency = manual ? "manual" : custom ? "custom" : frequencyOf(manual, days)
  const [open, setOpen] = useState(false)

  function pickFrequency(value: Frequency) {
    setCustom(value === "custom")
    onManual(value === "manual")
    if (value === "daily") onDays(ALL_DAYS)
    else if (value === "weekdays") onDays(WORK_DAYS)
    else if (value === "weekly") onDays([days.length === 1 ? days[0] : 1])
  }

  const when = frequency === "weekly" ? `${shortDay(days[0])} ${hourLabel(hour)}` : hourLabel(hour)
  const dayButton = (active: boolean) => cn(
    "h-10 min-w-11 flex-1 rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
    active ? "bg-foreground text-background" : "bg-muted text-foreground hover:bg-muted/70",
  )

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Select value={frequency} onValueChange={(value) => pickFrequency(value as Frequency)}>
          <SelectTrigger aria-label="How often" className={cn(softField, manual && "col-span-2")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Every day</SelectItem>
            <SelectItem value="weekdays">Weekdays</SelectItem>
            <SelectItem value="weekly">Every week</SelectItem>
            <SelectItem value="custom">Custom days</SelectItem>
            <SelectItem value="manual">Only when I run it</SelectItem>
          </SelectContent>
        </Select>
        {!manual && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger aria-label="Day and time" className={cn(softField, "flex items-center justify-between gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
              <span className="min-w-0 truncate text-foreground">{when}</span>
              <ChevronDown className="size-4 shrink-0 opacity-50" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-3">
              {frequency === "weekly" && (
                <div className="mb-3 grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((item) => (
                    <button key={item.day} type="button" aria-pressed={days[0] === item.day} aria-label={item.label} onClick={() => onDays([item.day])} className={cn(dayButton(days[0] === item.day), "min-w-0 px-0 text-xs")}>
                      {item.label.slice(0, 2)}
                    </button>
                  ))}
                </div>
              )}
              <ul aria-label="Time" className="max-h-56 overflow-y-auto">
                {Array.from({ length: 24 }, (_, value) => (
                  <li key={value}>
                    <button
                      type="button"
                      onClick={() => { onHour(value); setOpen(false) }}
                      className={cn("flex w-full items-center justify-between rounded-md px-3 py-2 text-sm outline-none hover:bg-muted focus-visible:bg-muted", value === hour && "font-semibold")}
                    >
                      {hourLabel(value)}
                      {value === hour && <CircleCheck className="size-4" aria-hidden="true" />}
                    </button>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        )}
      </div>
      {frequency === "custom" && (
        <div role="group" aria-label="Days" className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((item) => {
            const on = days.includes(item.day)
            return (
              <button key={item.day} type="button" aria-pressed={on} onClick={() => onDays(on ? days.filter((day) => day !== item.day) : [...days, item.day])} className={dayButton(on)}>
                {item.label.slice(0, 3)}
              </button>
            )
          })}
        </div>
      )}
      {!manual && !days.length && <p className="text-destructive">Choose at least one day.</p>}
    </div>
  )
}
