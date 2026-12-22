"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Archive, ArchiveRestore, CirclePause, CirclePlay, CircleStop, Copy, Ellipsis, Pencil, Play, Plus, Trash2, Zap } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ItemActionsMenu, useItemActionDialogs } from "@/components/dashboard/item-menu"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { AutomationAsk, AutomationIcon, automationSentence, AutomationStatus, AutomationTemplates } from "@/components/dashboard/automation-parts"
import { AutomationDetail } from "@/components/dashboard/automation-detail"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AUTOMATION_STATES, OFFERED_TEMPLATES, automationState, isTurnedOn, lastRunLabel, type AutomationState } from "@/lib/automations"
import { scheduleTime } from "@/lib/automation-schedule"
import type { ProjectStatus } from "@/lib/projects"
import { createTask, deleteTask, updateTask, type Task } from "@/lib/tasks"
import { tsToMillis } from "@/lib/timestamps"
import { cn } from "@/lib/utils"

const TABS = [["automations", "My tasks"], ["templates", "Templates"]] as const

export default function SchedulesPage() {
  const { company, tasks, reloadTasks, admin, updateParams, setRecordOpen, goToSection } = useCompanyPage()
  const dialogs = useItemActionDialogs()
  const { user, appUser } = useAuth()
  // The public page has no admin handle, but VisualCNS's own admins can still create automations there.
  const canCreate = Boolean(admin)
    || appUser?.role === "superadmin"
  const [addedProjects, setAddedProjects] = useState<Task[]>([])
  const [removedProjectIds, setRemovedProjectIds] = useState<string[]>([])
  const loadedProjects = tasks ?? []
  // Tasks made or edited here show at once, before the list reloads.
  const projects = [
    ...addedProjects.filter((added) => !loadedProjects.some((project) => project.id === added.id)),
    ...loadedProjects.map((project) => addedProjects.find((added) => added.id === project.id) ?? project),
  ]
    .filter((project) => project.companyId === company.id && !removedProjectIds.includes(project.id))
    // Most recently changed first, the way the Home tab lists them.
    .sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt)))
  const searchParams = useSearchParams()
  // Posts live on the Social page now: an old shared post link (?view=content&post=) goes there.
  const oldPostLink = searchParams.get("view") === "content" ? searchParams.get("post") : null
  const redirectedPost = useRef<string | null>(null)
  useEffect(() => {
    if (!oldPostLink || redirectedPost.current === oldPostLink) return
    redirectedPost.current = oldPostLink
    goToSection("social", { post: oldPostLink })
  }, [oldPostLink, goToSection])
  const [selectedProject, setSelectedProject] = useState<Task | null>(null)
  // The open automation reads as the last crumb in the page's breadcrumb bar.
  useRecordTitle(selectedProject?.title)
  const openCampaignId = selectedProject?.id
  // Opening an automation swaps the page in place, so the panel keeps the list's scroll
  // position. Take it back to the top so the automation starts at its heading.
  useEffect(() => {
    if (!openCampaignId) return
    document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]')?.scrollTo({ top: 0 })
  }, [openCampaignId])
  const projectOpen = Boolean(selectedProject)
  useEffect(() => {
    setRecordOpen(projectOpen)
    return () => setRecordOpen(false)
  }, [projectOpen, setRecordOpen])

  // The open automation follows the address, so links, refresh and the back button all work.
  const linkedCampaignId = searchParams.get("automation") ?? searchParams.get("campaign")
  useEffect(() => {
    if (!linkedCampaignId) {
      setSelectedProject(null)
      return
    }
    const project = projects.find((item) => item.id === linkedCampaignId)
    if (project) setSelectedProject((current) => current?.id === project.id ? current : project)
  }, [linkedCampaignId, projects])

  // An open automation lives in the address (?automation=id), with its tab as ?view=.
  function openCampaign(project: Task) {
    updateParams({ new: null, request: null, automation: project.id, campaign: null, view: null, task: null })
  }

  /** Settings is where an automation gets its instruction, content and schedule. */
  function openSettings(project: Task) {
    updateParams({ automation: project.id, campaign: null, view: "details", task: null })
  }

  // Automation edits show at once, before the company data reloads.
  function patchSelected(patch: Partial<Task>) {
    if (!selectedProject) return
    const patched = { ...selectedProject, ...patch }
    setSelectedProject(patched)
    setAddedProjects((list) => [patched, ...list.filter((project) => project.id !== patched.id)])
  }

  /** Shows a saved task in the list, then refreshes the sidebar and Home too. */
  function showSaved(task: Task) {
    setAddedProjects((current) => [task, ...current.filter((item) => item.id !== task.id)])
    setSelectedProject((current) => current?.id === task.id ? task : current)
    void reloadTasks().catch(() => undefined)
  }

  // ?tab=templates opens straight on that tab, as Recommended's View all on Home does.
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(() => TABS.find(([key]) => key === searchParams.get("tab"))?.[0] ?? "automations")
  const [stateFilter, setStateFilter] = useState<AutomationState | "all">("all")
  const shownProjects = stateFilter === "all" ? projects : projects.filter((project) => automationState(project) === stateFilter)
  const tabCounts: Record<(typeof TABS)[number][0], number> = {
    automations: projects.length,
    templates: OFFERED_TEMPLATES.length,
  }
  const [busy, setBusy] = useState(false)

  async function handleDuplicate(project: Task) {
    if (!canCreate || busy) return
    setBusy(true)
    try {
      // The copy is private and switched off, with a chat of its own.
      showSaved(await createTask({ companyId: company.id, title: `${project.title} copy`, description: project.description, automation: project.automation }))
      toast.success("Task duplicated")
    } catch (error) {
      console.error("Error duplicating task:", error)
      toast.error("The task could not be duplicated.")
    } finally {
      setBusy(false)
    }
  }

  async function handleRename(project: Task, title: string) {
    if (!canCreate || title === project.title) return
    try {
      showSaved(await updateTask(project.id, { title }))
      toast.success("Task renamed")
    } catch (error) {
      console.error("Error renaming task:", error)
      toast.error("The task could not be renamed.")
    }
  }

  /** Turn an automation on, pause it or stop it, from its menu. */
  async function handleStatus(project: Task, status: ProjectStatus) {
    const on = status === "in-progress"
    if (!canCreate || (project.status === status && isTurnedOn(project) === on)) return
    const patch: Partial<Task> = {
      status,
      // Turning it on waits for the next start time instead of catching up on one that has passed.
      ...(on
        ? { automation: { ...project.automation, enabled: true, activeFrom: new Date().toISOString() } }
        : project.automation ? { automation: { ...project.automation, enabled: false } } : {}),
    }
    // Show the new state at once, then save it.
    setAddedProjects((current) => [{ ...project, ...patch }, ...current.filter((item) => item.id !== project.id)])
    // The open automation's header shows the same state, so it lights up with the row.
    setSelectedProject((current) => current?.id === project.id ? { ...current, ...patch } : current)
    try {
      if (!user) throw new Error("Please sign in again.")
      const response = await fetch("/api/automations/status", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ projectId: project.id, status }),
      })
      if (!response.ok) throw new Error("Status could not be saved.")
      void reloadTasks().catch(() => undefined)
    } catch (error) {
      console.error("Error updating task status:", error)
      setAddedProjects((current) => [project, ...current.filter((item) => item.id !== project.id)])
      setSelectedProject((current) => current?.id === project.id ? { ...current, status: project.status, automation: project.automation } : current)
      toast.error("The task status could not be changed.")
    }
  }

  /** The template prompt waiting to be sent in the chat of the task just made for it. */
  const [firstMessage, setFirstMessage] = useState<{ taskId: string; text: string } | null>(null)

  /** Opens a new task's chat. A template sends its prompt there as the first message; without one, the chat starts empty. */
  async function createAutomation(templateKey?: string) {
    if (!canCreate || busy) return
    setBusy(true)
    try {
      const template = OFFERED_TEMPLATES.find((item) => item.key === templateKey)
      const task = await createTask({
        companyId: company.id,
        title: template?.title ?? "New task",
        description: template?.instruction ?? "",
        automation: template
          ? { template: template.key, content: { type: template.content }, manual: true, timeZone: scheduleTime().timeZone }
          : { content: { type: "everything" } },
      })
      showSaved(task)
      setFirstMessage(template ? { taskId: task.id, text: template.instruction } : null)
      updateParams({ automation: task.id, campaign: null, template: null, view: null, task: null })
    } catch (error) {
      console.error("Error creating automation:", error)
      toast.error("The task could not be created.")
    } finally {
      setBusy(false)
    }
  }

  /** What an automation's menu offers, on its row and on its own page. */
  function actionsFor(project: Task) {
    return {
      noun: "task",
      name: project.title,
      onRename: canCreate ? (title: string) => handleRename(project, title) : undefined,
      onDuplicate: canCreate ? () => handleDuplicate(project) : undefined,
      onArchive: canCreate && !project.isArchived ? () => handleArchive(project, true) : undefined,
      onRestore: canCreate && project.isArchived ? () => handleArchive(project, false) : undefined,
      extra: canCreate ? (
        <>
          {canCreate && automationState(project) === "setup" && <DropdownMenuItem onSelect={() => openSettings(project)}>Settings</DropdownMenuItem>}
          {canCreate && automationState(project) !== "setup" && (
            <>
              {isTurnedOn(project)
                ? <DropdownMenuItem onSelect={() => void handleStatus(project, "on-hold")}>Pause</DropdownMenuItem>
                : <DropdownMenuItem onSelect={() => void handleStatus(project, "in-progress")}>Turn on</DropdownMenuItem>}
              {project.status !== "done" && <DropdownMenuItem onSelect={() => void handleStatus(project, "done")}>Stop</DropdownMenuItem>}
            </>
          )}
        </>
      ) : undefined,
      onDelete: project.mine ? () => handleDelete(project) : undefined,
    }
  }

  async function handleDelete(project: Task) {
    if (!project.mine) return
    try {
      await deleteTask(project.id)
      setRemovedProjectIds((current) => [...current, project.id])
      if (selectedProject?.id === project.id) updateParams({ automation: null, campaign: null, view: null })
      void reloadTasks().catch(() => undefined)
      toast.success("Task deleted")
    } catch (error) {
      console.error("Error deleting task:", error)
      toast.error("The task could not be deleted.")
    }
  }

  async function handleArchive(project: Task, isArchived: boolean) {
    if (!canCreate) return
    try {
      showSaved(await updateTask(project.id, { isArchived }))
      toast.success(isArchived ? "Task archived" : "Task restored")
    } catch (error) {
      console.error("Error archiving task:", error)
      toast.error(`The task could not be ${isArchived ? "archived" : "restored"}.`)
    }
  }

  const [running, setRunning] = useState(false)

  /** Runs it once, straight away. Gaia does the work, which can take a minute or two. */
  async function runNow(project: Task) {
    if (!user || running) return
    if (!project.description?.trim()) {
      toast.error("Add an instruction first.")
      return
    }
    setRunning(true)
    const pending = toast.loading("Running…")
    try {
      const response = await fetch("/api/automations/run", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ projectId: project.id }),
      })
      const result = (await response.json().catch(() => ({}))) as { error?: string; status?: string }
      if (!response.ok) throw new Error(result.error || "The task couldn't run.")
      toast.success(result.status === "failed" ? "Run failed" : "Run finished", { id: pending })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The task couldn't run.", { id: pending })
    } finally {
      setRunning(false)
    }
  }

  /** The open automation's menu, as one plain row each for the phone's ⋮ sheet. */
  function phoneOptions(project: Task) {
    const actions = actionsFor(project)
    const icons: Record<string, typeof Pencil> = { Rename: Pencil, Duplicate: Copy, Stop: CircleStop, Archive: Archive, Restore: ArchiveRestore, Delete: Trash2 }
    const row = (label: string, onClick: () => void, destructive = false) => {
      const Icon = icons[label]
      return (
        <Button key={label} type="button" variant="ghost" onClick={onClick} data-destructive={destructive || undefined} className={cn("md:hidden", destructive && "text-destructive")}>
          {Icon && <Icon aria-hidden="true" />}{label}
        </Button>
      )
    }
    const state = automationState(project)
    return [
      actions.onRename && dialogs && row("Rename", () => dialogs.rename(actions)),
      actions.onDuplicate && row("Duplicate", () => void actions.onDuplicate?.()),
      canCreate && state !== "setup" && project.status !== "done" && row("Stop", () => void handleStatus(project, "done")),
      actions.onArchive && row("Archive", () => void actions.onArchive?.()),
      actions.onRestore && row("Restore", () => void actions.onRestore?.()),
      actions.onDelete && dialogs && row("Delete", () => dialogs.remove(actions), true),
    ]
  }

  const isOn = Boolean(selectedProject && isTurnedOn(selectedProject))
  const openActions = selectedProject && canCreate ? (
    <>
      {/* Separate children, so on phones each is its own row in the ⋮ sheet: the options are listed there, not behind another menu. */}
      {phoneOptions(selectedProject)}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" aria-label="More options" title="More options" className="max-md:hidden md:size-9 md:px-0">
            <Ellipsis className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <ItemActionsMenu actions={actionsFor(selectedProject)} />
        </DropdownMenuContent>
      </DropdownMenu>
      <Button type="button" variant="outline" disabled={running} onClick={() => void runNow(selectedProject)}>
        <Play className="size-4" aria-hidden="true" />
        {running ? "Running…" : "Run now"}
      </Button>
      <Button type="button" disabled={automationState(selectedProject) === "setup"} onClick={() => void handleStatus(selectedProject, isOn ? "on-hold" : "in-progress")}>
        {isOn ? <CirclePause className="size-4" aria-hidden="true" /> : <CirclePlay className="size-4" aria-hidden="true" />}
        {isOn ? "Pause" : "Turn on"}
      </Button>
    </>
  ) : null

  return (
    <div className={selectedProject ? "mt-0" : "mt-5"}>
      {selectedProject ? (
        <div className="md:px-4">
          <PageActions heading={<PageActionsHeading title={selectedProject.title || "Untitled task"} description="Task" />}>{openActions}</PageActions>
          <AutomationDetail
              firstMessage={firstMessage?.taskId === selectedProject.id ? firstMessage.text : undefined}
              onFirstMessageSent={() => setFirstMessage(null)}
            project={selectedProject}
            companyId={company.id}
            canEdit={canCreate}
            tab={searchParams.get("view")}
            onTab={(next) => updateParams({ view: next === "chat" ? null : next }, true)}
            onPatched={patchSelected}
            onApprove={() => void runNow(selectedProject)}
            running={running}
          />
        </div>
      ) : (
        <>
          {canCreate && (
            <PageActions>
              <Button type="button" disabled={busy} onClick={() => void createAutomation()}><Plus className="size-4" aria-hidden="true" /> New</Button>
            </PageActions>
          )}
          <h2 className="sr-only">Tasks</h2>
          {canCreate && OFFERED_TEMPLATES.filter((item) => item.key === searchParams.get("template")).map((template) => (
            <section key={template.key} className="mb-5 rounded-3xl border border-border bg-card p-5">
              <h3 className="font-semibold">{template.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{template.instruction}</p>
              <Button className="mt-4 rounded-full" disabled={busy} onClick={() => void createAutomation(template.key)}>{busy ? "Sending…" : "Send to Gaia"}</Button>
            </section>
          ))}
          <div className="space-y-5">
            <div role="tablist" aria-label="Tasks" className="flex flex-wrap gap-x-3 sm:gap-x-5 border-b border-border">
              {TABS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={cn("-mb-px inline-flex items-center gap-1 sm:gap-2 border-b-2 py-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
                >
                  {label}
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">{tabCounts[key]}</span>
                </button>
              ))}
            </div>
          </div>
          {tab === "templates" && <AutomationTemplates onUse={canCreate ? (template) => void createAutomation(template) : undefined} />}
          {tab === "automations" && (
            <CollectionView
              className="mt-5"
              items={shownProjects}
              getKey={(project) => project.id}
              searchFields={(project) => [project.title, automationSentence(project)]}
              searchPlaceholder="Search tasks"
              viewKey="company-automations"
              fixedView="list"
              filters={(
                <Select value={stateFilter} onValueChange={(value) => setStateFilter(value as AutomationState | "all")}>
                  <SelectTrigger className="h-11 data-[size=sm]:h-11 w-full rounded-full sm:w-40" aria-label="Status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    {Object.entries(AUTOMATION_STATES).map(([key, state]) => <SelectItem key={key} value={key}>{state.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              hidePhoneThumbnail
              empty={{ icon: Zap, title: !tasks ? "Loading tasks" : projects.length ? "No tasks with this status" : "No tasks yet" }}
              date={(project) => tsToMillis(project.updatedAt) || tsToMillis(project.createdAt)}
              itemActions={actionsFor}
              card={(project) => ({
                title: project.title || "Untitled task",
                icon: <Zap className="size-4" aria-hidden="true" />,
                preview: <AutomationIcon template={project.automation?.template} />,
                onClick: () => openCampaign(project),
                ariaLabel: `Open ${project.title || "Untitled task"}`,
                actions: { ...actionsFor(project) },
              })}
              columns={[
                {
                  header: "Task",
                  className: "whitespace-normal",
                  cell: (project) => (
                    <span className="flex items-center gap-3">
                      <AutomationIcon template={project.automation?.template} />
                      <span className="min-w-0">
                        <span className="block font-medium text-foreground">{project.title}</span>
                      </span>
                    </span>
                  ),
                },
                { header: "Status", cell: (project) => <AutomationStatus project={project} /> },
                { header: "Sharing", cell: (project) => <span className="text-muted-foreground">{project.shared ? "Team" : "Private"}</span> },
                { header: "Runs", align: "right", cell: (project) => <span className="tabular-nums">{project.automationStats?.runs ?? 0}</span> },
                { header: "Last run", cell: (project) => <span className="whitespace-nowrap text-muted-foreground">{lastRunLabel(project.automationStats?.lastRunAt)}</span> },
              ]}
              row={(project) => ({ subtitle: `${AUTOMATION_STATES[automationState(project)].label} · ${project.shared ? "Team" : "Private"} · ${project.automationStats?.runs ?? 0} runs` })}
            />
          )}
          {/* Suggestions only help before there is a list; after that they are in Templates. */}
          {tab === "automations" && tasks && !projects.length && canCreate && <AutomationAsk onUse={(template) => void createAutomation(template)} />}
        </>
      )}

    </div>
  )
}
