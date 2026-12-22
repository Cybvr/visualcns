"use client"

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { CalendarClock, ChevronDown, CircleCheck, CircleX, Copy, RotateCw } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { AgentChat } from "@/components/agent/agent-chat"
import { AgentProvider, useAgent, type AgentAutomationContext } from "@/components/agent/agent-context"
import { useCompanyPage } from "@/components/company/company-page-context"
import { AutomationContentPicker, softField, useContentItems } from "@/components/dashboard/automation-content"
import { AutomationStatus, RunStatus, runDate, useAutomationRuns } from "@/components/dashboard/automation-parts"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { contentType, QUESTIONS, summary, type Automation, type NamedItem } from "@/lib/automation-chat"
import { db } from "@/lib/firebase"
import { doc, onSnapshot } from "firebase/firestore"
import { hourLabel, nextRun, scheduleLabel, scheduleTime, WEEKDAYS } from "@/lib/automation-schedule"
import { AUTOMATION_CONTENT, automationContentType, automationState, isTurnedOn, automationTemplate, RUN_STATUSES, type AutomationRun } from "@/lib/automations"
import { updateProject, type Project } from "@/lib/projects"
import { cn } from "@/lib/utils"

type DetailTab = "chat" | "details" | "activity"
/** How a change in Settings is told in the chat. */
type Change = { event?: string; reply?: boolean }

/**
 * An open automation, as two views of the same thing: in Chat, Gaia sets it up
 * by asking what to do, what to work on and when, and Settings shows those
 * answers as fields. A change in either shows up in the other. The run counts
 * sit beside the tabs and open the run history.
 */
export function AutomationDetail(props: {
  project: Project
  companyId: string
  canEdit: boolean
  tab: string | null
  onTab: (tab: DetailTab) => void
  onPatched: (patch: Partial<Project>) => void
  /** Runs it now, which is also how a waiting run is approved. */
  onApprove: () => void
  running: boolean
}) {
  const { project, companyId, onPatched } = props
  const { company } = useCompanyPage()
  const automation: Automation = project.automation ?? {}
  const type = contentType(automation)
  const { items } = useContentItems(companyId, type)

  // Gaia saves to the automation itself, so its changes arrive here.
  const latest = useRef({ project, onPatched })
  latest.current = { project, onPatched }
  useEffect(() => onSnapshot(doc(db, "projects", project.id), (snapshot) => {
    const data = snapshot.data() as Partial<Project> | undefined
    if (!data) return
    const current = latest.current.project
    if (data.status !== current.status || data.timerStartedAt !== current.timerStartedAt || JSON.stringify(data.automation ?? null) !== JSON.stringify(current.automation ?? null) || (data.description ?? "") !== (current.description ?? "")) {
      latest.current.onPatched({ status: data.status, timerStartedAt: data.timerStartedAt, automation: data.automation, description: data.description ?? "" })
    }
  }, (error) => console.error("Error watching the automation:", error)), [project.id])

  // What Gaia is told about this automation with every message.
  const automationContext = useMemo<AgentAutomationContext>(() => ({
    id: project.id,
    title: project.title,
    setup: `Saved status: ${project.status}. Turned on: ${isTurnedOn(project)}. Run in progress: ${Boolean(project.timerStartedAt)}. ` + (project.description ? `Instruction: ${project.description} ${summary(automation, items)}` : "nothing set yet"),
    contentLabel: AUTOMATION_CONTENT[type].label,
    items: (items ?? []).filter((item) => !item.done).slice(0, 300).map((item) => ({ id: item.id, title: item.title })),
  }), [project.id, project.title, project.description, project.status, project.timerStartedAt, automation, items, type])

  return (
    <AgentProvider companyContext={{ id: company.id, name: company.name }} automationContext={automationContext}>
      <DetailBody {...props} automation={automation} items={items} />
    </AgentProvider>
  )
}

function DetailBody({ project, companyId, canEdit, tab: requestedTab, onTab, onPatched, onApprove, running, automation, items }: Parameters<typeof AutomationDetail>[0] & { automation: Automation; items: NamedItem[] | null }) {
  const { user } = useAuth()
  const agent = useAgent()
  const tab: DetailTab = requestedTab === "activity" ? "activity" : requestedTab === "details" || !canEdit ? "details" : "chat"
  const tabs: [DetailTab, string][] = canEdit ? [["chat", "Chat"], ["details", "Settings"]] : [["details", "Settings"]]
  const stats = project.automationStats
  // A finished run changes the count, which reloads the history.
  const { runs, failed } = useAutomationRuns(companyId, project.id, stats?.runs)

  /** Saves a change made in Settings, and tells the chat. */
  async function apply(next: Automation, change: Change = {}) {
    const before = automation
    const sameDays = (a?: number[], b?: number[]) => (a ?? []).length === (b ?? []).length && (a ?? []).every((day) => (b ?? []).includes(day))
    // A new time waits for the next start time.
    const rescheduled = Boolean(before.manual) !== Boolean(next.manual) || before.hour !== next.hour || !sameDays(before.days, next.days)
    const saved: Automation = {
      ...next,
      timeZone: next.timeZone ?? scheduleTime(before).timeZone,
      ...(rescheduled ? { activeFrom: new Date().toISOString() } : {}),
      // Alerts go to whoever changed it last.
      ...(user ? { notifyUid: user.uid } : {}),
    }
    if (saved.content && !saved.content.ids) saved.content = { type: saved.content.type }
    // Firestore refuses empty fields.
    for (const key of Object.keys(saved) as (keyof Automation)[]) if (saved[key] === undefined) delete saved[key]
    const patch: Partial<Project> = { automation: saved }
    try {
      await updateProject(project.id, patch)
      onPatched(patch)
      if (change.event) agent.addNotes([
        { role: "user", content: change.event, note: true },
        ...(change.reply ? [{ role: "assistant" as const, content: `Updated. ${summary(saved, items)}` }] : []),
      ])
    } catch (error) {
      console.error("Error saving the automation:", error)
      toast.error("The change could not be saved.")
    }
  }

  /** Saves the instruction, which is what each run is told to do. */
  async function applyInstruction(text: string) {
    const description = text.trim()
    if (description === (project.description ?? "").trim()) return
    try {
      await updateProject(project.id, { description })
      onPatched({ description })
      agent.addNotes([{ role: "user", content: "You changed the instruction in Settings", note: true }])
    } catch (error) {
      console.error("Error saving the instruction:", error)
      toast.error("The instruction could not be saved.")
    }
  }

  return (
    <div className={cn("mt-5 space-y-5", tab !== "chat" && "pb-8")}>
      {/* Phones show the name in the page header. */}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 text-lg font-semibold tracking-tight text-foreground max-md:hidden">{project.title}</h1>
        <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          <AutomationStatus project={project} />
        </span>
      </div>
      {automationState(project) === "attention" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 text-sm">
          <p>{stats?.waiting ? "A run is waiting for your approval" : stats?.lastError}</p>
          {canEdit && Boolean(stats?.waiting) && <Button type="button" size="sm" onClick={onApprove} disabled={running}>{running ? "Running…" : "Approve and run"}</Button>}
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
      {tab === "chat" && <AutomationChat projectId={project.id} instruction={project.description ?? ""} automation={automation} items={items} />}
      {tab === "details" && (canEdit ? (
        <Settings instruction={project.description ?? ""} automation={automation} companyId={companyId} items={items} apply={apply} applyInstruction={applyInstruction} />
      ) : (
        <Overview project={project} onTab={onTab} />
      ))}
      {tab === "activity" && <RunHistory runs={runs} failed={failed} />}
    </div>
  )
}

/** Gaia, open inside this automation. A new chat starts with Gaia's first question, or with how it is set up. */
function AutomationChat({ projectId, instruction, automation, items }: { projectId: string; instruction: string; automation: Automation; items: NamedItem[] | null }) {
  const agent = useAgent()
  const started = useRef(false)
  const frame = useRef<HTMLDivElement>(null)

  // The chat runs from where it starts to the bottom of the window, so the message box sits at the bottom edge.
  useLayoutEffect(() => {
    const element = frame.current
    if (!element) return
    const scroller = element.closest("[data-slot=sidebar-inset]")
    const fit = () => {
      const top = element.getBoundingClientRect().top + (scroller?.scrollTop ?? window.scrollY)
      const main = element.closest("main:not([data-slot])")
      const below = main ? parseFloat(getComputedStyle(main).paddingBottom) + parseFloat(getComputedStyle(main).marginBottom) : 0
      element.style.height = `${Math.max(320, Math.floor(window.innerHeight - top - below))}px`
    }
    fit()
    const frameId = requestAnimationFrame(fit)
    const observer = new ResizeObserver(fit)
    observer.observe(document.body)
    window.addEventListener("resize", fit)
    return () => {
      cancelAnimationFrame(frameId)
      observer.disconnect()
      window.removeEventListener("resize", fit)
    }
  }, [])

  useEffect(() => {
    if (started.current || agent.conversationsLoading || agent.sending) return
    const setupSummary = instruction.trim() && (automation.days || automation.manual)
      ? `${instruction.trim()}\n\n${summary(automation, items)}`
      : ""
    // Resume older chats that contain only the generated setup summary.
    const summaryOnly = agent.messages.length === 1 && agent.messages[0].role === "assistant" && agent.messages[0].content === setupSummary
    if (agent.messages.length && !summaryOnly) return
    // Wait while Gaia reopens this automation's last chat.
    if (!summaryOnly && agent.conversations.some((chat) => chat.context?.kind === "automation" && chat.context.id === projectId && chat.messages.length)) return
    started.current = true
    if (instruction.trim()) {
      agent.send(`Help me set up this task: ${instruction.trim()}\n\n${summary(automation, items)}\n\nCheck the saved setup and available connections. Save any missing configuration you can infer, and explain what happens next or ask for anything required. Keep the scheduled timing unless I ask to run now.`)
    } else {
      agent.addNotes([{ role: "assistant", content: QUESTIONS.job }])
    }
  }, [agent, projectId, instruction, automation, items])

  return (
    // data-gaia-page drops the page's bottom padding, which is there for the phone's bottom bar.
    <div ref={frame} data-gaia-page="" className="-mx-4 flex flex-col overflow-hidden border-border sm:mx-0 sm:rounded-xl sm:border">
      <AgentChat
        className="min-h-0 flex-1"
        messages={agent.messages}
        conversations={agent.conversations}
        activeConversationId={agent.activeConversationId}
        sending={agent.sending}
        onSend={agent.send}
        onFeedback={agent.rateResponse}
        onSelectConversation={agent.selectConversation}
        onNewChat={agent.reset}
        compact
        allowAttachments={false}
      />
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

function Overview({ project }: { project: Project; onTab: (tab: DetailTab) => void }) {
  const on = automationState(project) === "active" || automationState(project) === "attention"
  const next = on && !project.automation?.manual ? nextRun(project.automation) : null
  const type = automationContentType(project)
  const ids = project.automation?.content?.ids
  return (
    <div className="space-y-5">
      <Block title="Instruction">
        <p className="whitespace-pre-wrap">{project.description || "No instruction yet."}</p>
      </Block>
      <Block title="Content">
        <p>{type === "everything" ? AUTOMATION_CONTENT.everything.label : ids ? `${ids.length} selected ${AUTOMATION_CONTENT[type].plural}` : `All ${AUTOMATION_CONTENT[type].plural}`}</p>
      </Block>
      <Block title="Schedule">
        <div className="flex items-center gap-3">
          <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
          <p className="font-medium text-foreground">{project.automation?.manual ? "Only when someone runs it" : scheduleLabel(project.automation)}</p>
        </div>
        <div className="mt-4 flex justify-between gap-3 border-t border-border pt-4">
          <span className="text-muted-foreground">Next run</span>
          <span>{next ? next.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "Not scheduled"}</span>
        </div>
      </Block>
    </div>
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
    const lines = [["Run", "Date", "Trigger", "Status", "Seconds", "Count", "Result"], ...shown.map((run) => [runName(run), run.at, TRIGGERS[run.trigger], RUN_STATUSES[run.status].label, (run.durationMs / 1000).toFixed(1), run.count ?? "", run.summary])]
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
                  {open && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="space-y-3 whitespace-normal text-muted-foreground">
                        <p className="whitespace-pre-wrap">{run.summary}</p>
                        {Boolean(run.actions?.length) && (
                          <div><p className="font-medium text-foreground">What it did</p><ul className="mt-1 list-disc pl-5">{run.actions?.map((line, index) => <li key={index}>{line}</li>)}</ul></div>
                        )}
                        {Boolean(run.blocked?.length) && (
                          <div><p className="font-medium text-foreground">Stopped by the laws</p><ul className="mt-1 list-disc pl-5">{run.blocked?.map((line, index) => <li key={index}>{line}</li>)}</ul></div>
                        )}
                      </TableCell>
                    </TableRow>
                  )}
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

function Settings({ instruction, automation, companyId, items, apply, applyInstruction }: {
  instruction: string
  automation: Automation
  companyId: string
  items: NamedItem[] | null
  apply: (next: Automation, change?: Change) => Promise<void>
  applyInstruction: (text: string) => Promise<void>
}) {
  const type = contentType(automation)
  const { plural } = AUTOMATION_CONTENT[type]
  const [draft, setDraft] = useState(instruction)
  // A change from the chat shows here too, unless it is being typed over.
  const [synced, setSynced] = useState(instruction)
  if (instruction !== synced) {
    setSynced(instruction)
    setDraft(instruction)
  }
  const days = automation.days?.length ? automation.days : WEEKDAYS.map((item) => item.day)
  const { hour } = scheduleTime(automation)
  const nameOf = (id: string) => items?.find((item) => item.id === id)?.title ?? `1 ${AUTOMATION_CONTENT[type].singular}`
  const changed = (event: string) => ({ event: `You ${event} in Settings`, reply: true })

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
      <Block title="Instruction">
        <Textarea
          aria-label="Instruction"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void applyInstruction(draft)}
          placeholder="What should it do?"
          className="min-h-28 rounded-xl bg-muted/50 text-base shadow-none md:text-sm"
        />
      </Block>
      <Block title={automation.template ? AUTOMATION_CONTENT[type].label : "Content"}>
        <AutomationContentPicker
          companyId={companyId}
          type={type}
          ids={automation.content?.ids}
          onType={automation.template ? undefined : (next) => void apply({ ...automation, content: { type: next } }, changed(`changed it to ${AUTOMATION_CONTENT[next].label.toLowerCase()}`))}
          onIds={setIds}
        />
      </Block>
      <Block title="Schedule">
        <ScheduleFields
          manual={automation.manual === true}
          days={days}
          hour={hour}
          onManual={(manual) => void apply({ ...automation, manual, days }, changed("changed the schedule"))}
          onDays={(next) => void apply({ ...automation, manual: false, days: next, hour }, changed("changed the schedule"))}
          onHour={(next) => void apply({ ...automation, days, hour: next }, changed("changed the schedule"))}
        />
      </Block>
      <Block title="Runs">
        <div className="divide-y divide-border">
          <Option label="Ask before each scheduled run" checked={automation.approval === true} onChange={toggle("Ask before each scheduled run", "approval")} />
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
