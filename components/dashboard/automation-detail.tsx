"use client"

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react"
import { CalendarClock, ChevronDown, CircleCheck, CircleX, Copy, RotateCw } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { AutomationChat } from "@/components/dashboard/automation-chat"
import { AutomationContentPicker, softField, useContentItems } from "@/components/dashboard/automation-content"
import { AutomationStatus, RunStatus, runDate, useAutomationRuns } from "@/components/dashboard/automation-parts"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { contentType, itemsIn, jobFromRequest, line, nameList, parseContent, parseSchedule, QUESTIONS, saveAutomationChat, startingChat, summary, watchAutomationChat, type Automation, type AutomationChatDoc, type ChatLine, type ChatStep, type NamedItem } from "@/lib/automation-chat"
import { hourLabel, nextRun, scheduleTime, WEEKDAYS } from "@/lib/automation-schedule"
import { AUTOMATION_CONTENT, AUTOMATION_JOBS, automationContentType, automationJob, automationState, RUN_STATUSES, type AutomationContentType, type AutomationRun } from "@/lib/automations"
import { updateProject, type Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

type DetailTab = "chat" | "details" | "activity"
/** How a change was made, so the chat can say so. */
type Change = { event?: string; eventKey?: string; reply?: boolean; user?: string }

/**
 * An open automation, as two views of the same thing: Chat sets it up by asking
 * what to do, what to work with and when, and Settings shows those answers as
 * fields. A change in either shows up in the other. The run counts sit beside
 * the tabs and open the run history.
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
  const { user } = useAuth()
  const tab: DetailTab = requestedTab === "activity" ? "activity" : requestedTab === "details" ? "details" : "chat"
  const tabs: [DetailTab, string][] = [["chat", "Chat"], ["details", "Settings"]]
  const stats = project.automationStats
  // A finished run changes the count, which reloads the history.
  const { runs, failed } = useAutomationRuns(companyId, project.id, stats?.runs)
  const automation: Automation = project.automation ?? {}
  const type = contentType(automation)
  const { items } = useContentItems(companyId, type)

  // The chat, kept in its own private record.
  const [chat, setChat] = useState<AutomationChatDoc | null>(null)
  const [chatLoaded, setChatLoaded] = useState(false)
  const chatRef = useRef<AutomationChatDoc | null>(null)
  useEffect(() => {
    setChat(null)
    setChatLoaded(false)
    chatRef.current = null
    return watchAutomationChat(project.id, (found) => {
      chatRef.current = found
      setChat(found)
      setChatLoaded(true)
    }, (error) => {
      console.error("Error loading the automation chat:", error)
      setChatLoaded(true)
    })
  }, [project.id])
  // Its first question, the first time it is opened.
  useEffect(() => {
    if (!canEdit || !chatLoaded || chat) return
    const first = startingChat(project, companyId, items)
    chatRef.current = first
    setChat(first)
    saveAutomationChat(project.id, first).catch((error) => console.error("Error starting the automation chat:", error))
  }, [canEdit, chatLoaded, chat, project, companyId, items])

  function writeChat(next: AutomationChatDoc) {
    chatRef.current = next
    setChat(next)
    saveAutomationChat(project.id, next).catch((error) => {
      console.error("Error saving the automation chat:", error)
      toast.error("The chat could not be saved.")
    })
  }

  /** Adds lines to the chat. A repeated Settings change of the same kind replaces the last one. */
  function addLines(added: ChatLine[], step?: ChatStep, replaceKey?: string) {
    const current = chatRef.current ?? { companyId, step: "done" as ChatStep, lines: [] }
    let lines = current.lines
    if (replaceKey) {
      const last = lines.findLastIndex((item) => item.role !== "assistant")
      if (last >= 0 && lines[last].key === replaceKey) lines = lines.slice(0, last)
    }
    writeChat({ ...current, step: step ?? current.step, lines: [...lines, ...added] })
  }

  /** Saves a new setup, from Chat or Settings, and tells the chat. */
  async function apply(next: Automation, change: Change = {}, step?: ChatStep) {
    const job = AUTOMATION_JOBS.find((item) => item.key === next.job)
    const before = automation
    const sameDays = (a?: number[], b?: number[]) => (a ?? []).length === (b ?? []).length && (a ?? []).every((day) => (b ?? []).includes(day))
    // A new job or time waits for the next start time.
    const rescheduled = before.job !== next.job || Boolean(before.manual) !== Boolean(next.manual) || before.hour !== next.hour || !sameDays(before.days, next.days)
    const { timeZone } = scheduleTime(before)
    const saved: Automation = {
      ...next,
      timeZone: next.timeZone ?? timeZone,
      ...(rescheduled ? { activeFrom: new Date().toISOString() } : {}),
      // Alerts go to whoever changed it last.
      ...(user ? { notifyUid: user.uid } : {}),
    }
    if (!saved.content?.ids && saved.content) saved.content = { type: saved.content.type }
    // Firestore refuses empty fields.
    for (const key of Object.keys(saved) as (keyof Automation)[]) if (saved[key] === undefined) delete saved[key]
    const patch: Partial<Project> = {
      ...(project.status === "in-progress" && !job?.live ? { status: "on-hold" as const } : {}),
      automation: saved,
    }
    const lines: ChatLine[] = []
    if (change.user) lines.push(line("user", change.user))
    if (change.event) lines.push(line("event", change.event, change.eventKey))
    if (change.reply) lines.push(line("assistant", `${step === "done" && chatRef.current?.step !== "done" ? "Set up." : "Updated."} ${summary(saved, items)}`))
    try {
      await updateProject(project.id, patch)
      onPatched(patch)
      if (lines.length || step) addLines(lines, step, change.eventKey)
    } catch (error) {
      console.error("Error saving the automation:", error)
      toast.error("The change could not be saved.")
    }
  }

  /** Answers a message in the chat: the open question first, then any change it names. */
  function answer(text: string) {
    const step = chatRef.current?.step ?? "done"
    const names = items ?? []
    const say = (reply: string, nextStep?: ChatStep) => addLines([line("user", text), line("assistant", reply)], nextStep)
    if (step === "job") {
      const key = jobFromRequest(text)
      const job = AUTOMATION_JOBS.find((item) => item.key === key)
      if (!job) return say(`I can ${nameList(AUTOMATION_JOBS.map((item) => item.title.toLowerCase()))}. Which one?`)
      const nextType = (Object.keys(AUTOMATION_CONTENT) as AutomationContentType[]).find((item) => AUTOMATION_CONTENT[item].job === job.key) ?? type
      addLines([line("user", text)])
      void updateProject(project.id, { description: text }).then(() => onPatched({ description: text })).catch(() => undefined)
      return void apply({ ...automation, job: job.key, content: { type: nextType } }, {}, "content").then(() => addLines([line("assistant", QUESTIONS.content)]))
    }
    if (step === "content") {
      const found = parseContent(text, automation.content?.ids, names)
      if (!found) return say(`Name the ${AUTOMATION_CONTENT[type].plural} to use, or say all.`)
      addLines([line("user", text)])
      return void apply({ ...automation, content: { type, ...(found.ids ? { ids: found.ids } : {}) } }, {}, "schedule").then(() => addLines([line("assistant", QUESTIONS.schedule)]))
    }
    if (step === "schedule") {
      const when = parseSchedule(text)
      if (!when) return say("Say when, like every Monday at 9 AM.")
      return void apply({ ...automation, days: automation.days ?? [0, 1, 2, 3, 4, 5, 6], hour: automation.hour ?? scheduleTime(automation).hour, ...when }, { user: text, reply: true }, "done")
    }
    // Set up already: change whatever the message names.
    if (itemsIn(text, names).length) {
      const found = parseContent(text, automation.content?.ids, names)
      if (found) return void apply({ ...automation, content: { type, ...(found.ids ? { ids: found.ids } : {}) } }, { user: text, reply: true })
    }
    const when = parseSchedule(text)
    if (when) return void apply({ ...automation, ...when }, { user: text, reply: true })
    const key = jobFromRequest(text)
    if (key && key !== automation.job) {
      const nextType = (Object.keys(AUTOMATION_CONTENT) as AutomationContentType[]).find((item) => AUTOMATION_CONTENT[item].job === key) ?? type
      return void apply({ ...automation, job: key, content: { type: nextType } }, { user: text, reply: true })
    }
    if (/\b(all|everything)\b/i.test(text)) return void apply({ ...automation, content: { type } }, { user: text, reply: true })
    say("I can change what it does, what it uses, or when it runs.")
  }

  return (
    <div className="mt-5 space-y-5 pb-8">
      {/* Phones show the name in the page header. */}
      <div className="flex flex-wrap items-center gap-2 max-md:hidden">
        <h1 className="min-w-0 text-lg font-semibold tracking-tight text-foreground">{project.title}</h1>
        <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          <AutomationStatus project={project} />
        </span>
      </div>
      {automationState(project) === "attention" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 text-sm">
          <p>{stats?.waiting ? `${stats.waiting} waiting for approval` : stats?.lastError}</p>
          {canEdit && Boolean(stats?.waiting) && <Button type="button" size="sm" onClick={onApprove} disabled={running}>{running ? "Sending…" : "Approve and send"}</Button>}
        </div>
      )}
      {/* Tabs on the left; the run counts on the right open the run history. */}
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-4 border-b border-border bg-card px-4 sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="Automation" className="flex gap-6">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => onTab(key)}
              className={cn("-mb-px border-b-2 px-1 py-3 text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm", tab === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onTab("activity")}
          aria-label={`Run history: ${stats?.runs ?? 0} runs, ${stats?.successful ?? 0} successful, ${stats?.failed ?? 0} failed`}
          aria-pressed={tab === "activity"}
          className={cn("-mb-px ml-auto flex items-center gap-4 border-b-2 py-3 text-sm font-semibold tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === "activity" ? "border-primary" : "border-transparent")}
        >
          {([
            [stats?.runs ?? 0, RotateCw, "text-muted-foreground"],
            [stats?.successful ?? 0, CircleCheck, "text-emerald-600"],
            [stats?.failed ?? 0, CircleX, "text-destructive"],
          ] as const).map(([value, Icon, tone], index) => (
            <span key={index} className="flex items-center gap-1.5">
              <Icon className={cn("size-4", tone)} aria-hidden="true" />
              {value}
            </span>
          ))}
        </button>
      </div>
      {tab === "chat" && <AutomationChat lines={chat?.lines ?? []} loading={!chatLoaded} onSend={canEdit ? answer : undefined} />}
      {tab === "details" && (canEdit ? (
        <Settings automation={automation} companyId={companyId} items={items} apply={apply} />
      ) : (
        <Overview project={project} onTab={onTab} />
      ))}
      {tab === "activity" && <RunHistory runs={runs} failed={failed} />}
    </div>
  )
}

function Block({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-border pb-6 last:border-b-0">
      {title && <div className="mb-3 flex min-h-8 items-center justify-between gap-3"><h3 className="text-lg font-semibold tracking-tight text-foreground">{title}</h3>{action}</div>}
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
        <Block title="Task"><p className="text-muted-foreground">Not set</p></Block>
      ) : (
        <>
          <JobActions job={job} />
          <Block>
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
            ) : <p className="text-muted-foreground">Coming soon</p>}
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
  if (failed) return <p className="py-8 text-center text-sm text-muted-foreground">Couldn&apos;t load activity</p>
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
      {!shown.length ? <p className="py-8 text-center text-sm text-muted-foreground">{runs.length ? "No matching runs" : "No runs yet"}</p> : (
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

function Option({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-3 first:pt-0 last:pb-0">
      <Checkbox className="mt-0.5" checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} />
      <span className="font-medium text-foreground">{label}</span>
    </label>
  )
}

function Settings({ automation, companyId, items, apply }: {
  automation: Automation
  companyId: string
  items: NamedItem[] | null
  apply: (next: Automation, change?: Change) => Promise<void>
}) {
  const type = contentType(automation)
  const { plural } = AUTOMATION_CONTENT[type]
  const job = AUTOMATION_JOBS.find((item) => item.key === automation.job)
  const days = automation.days?.length ? automation.days : WEEKDAYS.map((item) => item.day)
  const { hour } = scheduleTime(automation)
  const nameOf = (id: string) => items?.find((item) => item.id === id)?.title ?? `1 ${AUTOMATION_CONTENT[type].singular}`
  const changed = (event: string, eventKey?: string) => ({ event: `You ${event} in Settings`, eventKey, reply: true })

  function setIds(ids: string[] | undefined) {
    const before = automation.content?.ids
    const content = { type, ...(ids ? { ids } : {}) }
    if (!ids) return void apply({ ...automation, content }, changed(`chose all ${plural}`))
    if (!before) return void apply({ ...automation, content }, changed(`switched to selected ${plural}`))
    const removed = before.filter((id) => !ids.includes(id))
    const added = ids.filter((id) => !before.includes(id))
    const event = removed.length === 1 && !added.length ? `removed ${nameOf(removed[0])}`
      : added.length === 1 && !removed.length ? `added ${nameOf(added[0])}`
      : `selected ${ids.length} ${plural}`
    void apply({ ...automation, content }, changed(event))
  }

  const toggle = (label: string, key: "approval" | "retry" | "notifyFailure" | "notifySuccess") => (on: boolean) =>
    void apply({ ...automation, [key]: on }, { event: `You turned ${on ? "on" : "off"} ${label.charAt(0).toLowerCase()}${label.slice(1)} in Settings` })

  return (
    <div className="space-y-5">
      <JobActions key={job?.key} job={job} />
      <Block>
        <AutomationContentPicker
          companyId={companyId}
          type={type}
          ids={automation.content?.ids}
          onType={(next) => void apply({ ...automation, job: AUTOMATION_CONTENT[next].job, content: { type: next } }, changed(`changed it to ${AUTOMATION_CONTENT[next].label.toLowerCase()}`))}
          onIds={setIds}
        />
        {!job?.live && <p className="mt-3 text-muted-foreground">Coming soon</p>}
      </Block>
      <Block title="Schedule">
        <ScheduleFields
          manual={automation.manual === true}
          days={days}
          hour={hour}
          onManual={(manual) => void apply({ ...automation, manual, days }, changed("changed the schedule", "schedule"))}
          onDays={(next) => void apply({ ...automation, manual: false, days: next, hour }, changed("changed the schedule", "schedule"))}
          onHour={(next) => void apply({ ...automation, days, hour: next }, changed("changed the schedule", "schedule"))}
        />
      </Block>
      <Block title="Runs">
        <div className="divide-y divide-border">
          <Option label="Ask before each run" checked={automation.approval === true} onChange={toggle("Ask before each run", "approval")} />
          <Option label="Retry failed runs" checked={automation.retry !== false} onChange={toggle("Retry failed runs", "retry")} />
        </div>
      </Block>
      <Block title="Notifications">
        <div className="divide-y divide-border">
          <Option label="Email me when a run fails" checked={automation.notifyFailure !== false} onChange={toggle("Email me when a run fails", "notifyFailure")} />
          <Option label="Email me after each run" checked={automation.notifySuccess === true} onChange={toggle("Email me after each run", "notifySuccess")} />
        </div>
      </Block>
    </div>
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
    // One change each: picking days also turns off "only when I run it".
    if (value === "manual") onManual(true)
    else if (value === "daily") onDays(ALL_DAYS)
    else if (value === "weekdays") onDays(WORK_DAYS)
    else if (value === "weekly") onDays([days.length === 1 ? days[0] : 1])
    else if (manual) onDays(days)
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
      {!manual && !days.length && <p className="text-destructive">Pick a day</p>}
    </div>
  )
}
