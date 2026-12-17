"use client"

import { doc, onSnapshot } from "firebase/firestore"
import { db } from "@/lib/firebase"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Archive, ArchiveRestore, CirclePause, CirclePlay, CircleStop, Copy, Ellipsis, Pencil, Play, Plus, Share, Trash2, Zap } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { worksAt } from "@/lib/company-membership"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ItemActionsMenu, useItemActionDialogs } from "@/components/dashboard/item-menu"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { TaskDetailSheet } from "@/components/company/task-detail-sheet"
import { campaignGridCardProps, useCampaignShare } from "@/components/dashboard/campaign-grid-card"
import { AutomationActivity, AutomationAsk, AutomationIcon, automationSentence, AutomationStats, AutomationStatus, AutomationTemplates } from "@/components/dashboard/automation-parts"
import { AutomationDetail } from "@/components/dashboard/automation-detail"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AUTOMATION_STATES, AUTOMATION_TEMPLATES, automationState, lastRunLabel, type AutomationState } from "@/lib/automations"
import { scheduleTime } from "@/lib/automation-schedule"
import { createProject, deleteProjectWithTasks, duplicateProject, getProject, isProjectArchived, renameProject, setProjectArchived, updateProject, type Project, type ProjectStatus } from "@/lib/projects"
import { tsToMillis } from "@/lib/tasks"
import { cn } from "@/lib/utils"

const TABS = [["automations", "My tasks"], ["templates", "Templates"], ["activity", "Activity"]] as const

export default function AutopilotPage() {
  const { company, projects: loadedProjects, admin, tasks, updateParams, setRecordOpen, goToSection } = useCompanyPage()
  const share = useCampaignShare()
  const dialogs = useItemActionDialogs()
  const { user, appUser } = useAuth()
  // The public page has no admin handle, but VisualCNS's own admins can still create automations there.
  const canCreate = Boolean(admin)
    || appUser?.role === "superadmin"
  const canManageCampaigns = canCreate || worksAt(appUser, company.id)
  const canDeleteCampaigns = canCreate
  const [addedProjects, setAddedProjects] = useState<Project[]>([])
  const [removedProjectIds, setRemovedProjectIds] = useState<string[]>([])
  // Automations made or edited here show at once, before the company data reloads.
  const projects = [
    ...addedProjects.filter((added) => !loadedProjects.some((project) => project.id === added.id)),
    ...loadedProjects.map((project) => addedProjects.find((added) => added.id === project.id) ?? project),
  ]
    .filter((project) => !removedProjectIds.includes(project.id))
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
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  // The open automation reads as the last crumb in the page's breadcrumb bar.
  useRecordTitle(selectedProject?.title)
  const openCampaignId = selectedProject?.id
  useEffect(() => {
    if (!openCampaignId) return
    return onSnapshot(doc(db, "projects", openCampaignId), (snapshot) => {
      if (!snapshot.exists()) return
      const updated = { ...snapshot.data(), id: snapshot.id } as Project
      setSelectedProject(updated)
      setAddedProjects((current) => [updated, ...current.filter((item) => item.id !== updated.id)])
    }, (error) => console.error("Error watching automation:", error))
  }, [openCampaignId])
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

  // A task link opens the job the task belongs to, with the task on top.
  const linkedTaskId = searchParams.get("task")
  useEffect(() => {
    if (!linkedTaskId) return
    const projectId = tasks.find((task) => task.id === linkedTaskId)?.projectId
    const project = projectId ? projects.find((item) => item.id === projectId) : undefined
    if (project) setSelectedProject((current) => current?.id === project.id ? current : project)
  }, [linkedTaskId, projects, tasks])

  // The open automation follows the address, so links, refresh and the back button all work.
  const linkedCampaignId = searchParams.get("automation") ?? searchParams.get("campaign")
  useEffect(() => {
    if (!linkedCampaignId) {
      if (!linkedTaskId) setSelectedProject(null)
      return
    }
    const project = projects.find((item) => item.id === linkedCampaignId)
    if (project) setSelectedProject((current) => current?.id === project.id ? current : project)
  }, [linkedCampaignId, linkedTaskId, projects])

  // An open automation lives in the address (?automation=id), with its tab as ?view=.
  function openCampaign(project: Project) {
    updateParams({ new: null, request: null, automation: project.id, campaign: null, view: null, task: null })
  }

  /** Settings is where an automation gets its instruction, content and schedule. */
  function openSettings(project: Project) {
    updateParams({ automation: project.id, campaign: null, view: "details", task: null })
  }

  // Automation edits show at once, before the company data reloads.
  function patchSelected(patch: Partial<Project>) {
    if (!selectedProject) return
    const patched = { ...selectedProject, ...patch }
    setSelectedProject(patched)
    setAddedProjects((list) => [patched, ...list.filter((project) => project.id !== patched.id)])
    // A new name belongs to the shell's own automation list too, so refetch it now
    // rather than leaving the old name in the sidebar until the next page load.
    if (patch.title) void admin?.reload()
  }

  const [tab, setTab] = useState<(typeof TABS)[number][0]>("automations")
  const [stateFilter, setStateFilter] = useState<AutomationState | "all">("all")
  const shownProjects = stateFilter === "all" ? projects : projects.filter((project) => automationState(project) === stateFilter)
  const tabCounts: Record<(typeof TABS)[number][0], number> = {
    automations: projects.length,
    templates: AUTOMATION_TEMPLATES.length,
    activity: projects.reduce((total, project) => total + (project.automationStats?.runs ?? 0), 0),
  }
  const [busy, setBusy] = useState(false)

  async function handleDuplicate(project: Project) {
    if (!canManageCampaigns || busy) return
    setBusy(true)
    try {
      const copyId = await duplicateProject(project)
      if (admin) await admin.reload()
      else {
        const copy = await getProject(copyId)
        if (copy) setAddedProjects((current) => [copy, ...current.filter((item) => item.id !== copy.id)])
      }
      toast.success("Automation duplicated")
    } catch (error) {
      console.error("Error duplicating automation:", error)
      toast.error("The automation could not be duplicated.")
    } finally {
      setBusy(false)
    }
  }

  async function handleRename(project: Project, title: string) {
    if (!canManageCampaigns || title === project.title) return
    try {
      await renameProject(project.id, title)
      if (admin) await admin.reload()
      else {
        const renamed = { ...project, title }
        setAddedProjects((current) => [renamed, ...current.filter((item) => item.id !== renamed.id)])
      }
      toast.success("Automation renamed")
    } catch (error) {
      console.error("Error renaming automation:", error)
      toast.error("The automation could not be renamed.")
    }
  }

  /** Turn an automation on, pause it or stop it, from its menu. */
  async function handleStatus(project: Project, status: ProjectStatus) {
    if (!canManageCampaigns || project.status === status) return
    const previous = project.status
    const patch: Partial<Project> = {
      status,
      // Turning it on waits for the next start time instead of catching up on one that has passed.
      ...(status === "in-progress" && project.automation ? { automation: { ...project.automation, activeFrom: new Date().toISOString() } } : {}),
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
      if (admin) await admin.reload()
    } catch (error) {
      console.error("Error updating automation status:", error)
      setAddedProjects((current) => [{ ...project, status: previous }, ...current.filter((item) => item.id !== project.id)])
      setSelectedProject((current) => current?.id === project.id ? { ...current, status: previous } : current)
      toast.error("The automation status could not be changed.")
    }
  }

  /** Starts an automation from a template, filled in and ready to turn on, or blank for a custom one. */
  async function createAutomation(templateKey?: string) {
    if (!canCreate || busy) return
    setBusy(true)
    try {
      const template = AUTOMATION_TEMPLATES.find((item) => item.key === templateKey)
      const owner = user ? { notifyUid: user.uid } : {}
      const id = await createProject({
        title: template?.title ?? "New automation",
        companyId: company.id,
        client: company.name,
        service: "",
        description: template?.instruction ?? "",
        progress: 0,
        dueDate: "",
        status: "review",
        automation: template
          ? { template: template.key, content: { type: template.content }, days: template.days, hour: template.hour, timeZone: scheduleTime().timeZone, ...owner }
          : { content: { type: "everything" }, ...owner },
      })
      const project = await getProject(id)
      if (!project) throw new Error("Automation could not be loaded.")
      setAddedProjects((current) => [project, ...current.filter((item) => item.id !== id)])
      updateParams({ automation: id, campaign: null, view: null, task: null })
      if (admin) await admin.reload()
    } catch (error) {
      console.error("Error creating automation:", error)
      toast.error("The automation could not be created.")
    } finally {
      setBusy(false)
    }
  }

  /** What an automation's menu offers, on its row and on its own page. */
  function actionsFor(project: Project) {
    return {
      noun: "automation",
      name: project.title,
      onRename: canManageCampaigns ? (title: string) => handleRename(project, title) : undefined,
      onDuplicate: canManageCampaigns ? () => handleDuplicate(project) : undefined,
      onArchive: canManageCampaigns && !isProjectArchived(project) ? () => handleArchive(project, true) : undefined,
      onRestore: canManageCampaigns && isProjectArchived(project) ? () => handleArchive(project, false) : undefined,
      extra: canManageCampaigns ? (
        <>
          {canCreate && automationState(project) === "setup" && <DropdownMenuItem onSelect={() => openSettings(project)}>Settings</DropdownMenuItem>}
          {canCreate && automationState(project) !== "setup" && (
            <>
              {project.status === "in-progress"
                ? <DropdownMenuItem onSelect={() => void handleStatus(project, "on-hold")}>Pause</DropdownMenuItem>
                : <DropdownMenuItem onSelect={() => void handleStatus(project, "in-progress")}>Turn on</DropdownMenuItem>}
              {project.status !== "done" && <DropdownMenuItem onSelect={() => void handleStatus(project, "done")}>Stop</DropdownMenuItem>}
            </>
          )}
          {share.shareItem(project)}
        </>
      ) : undefined,
      onDelete: canDeleteCampaigns ? () => handleDelete(project) : undefined,
    }
  }

  async function handleDelete(project: Project) {
    if (!canDeleteCampaigns) return
    try {
      await deleteProjectWithTasks(project.id)
      if (admin) await admin.reload()
      else {
        setRemovedProjectIds((current) => [...current, project.id])
        setAddedProjects((current) => current.filter((item) => item.id !== project.id))
      }
      toast.success("Automation deleted")
    } catch (deleteError) {
      console.error("Error deleting automation:", deleteError)
      toast.error("The automation could not be deleted.")
    }
  }

  async function handleArchive(project: Project, isArchived: boolean) {
    if (!canManageCampaigns) return
    try {
      const updatedAt = await setProjectArchived(project.id, isArchived)
      if (admin) await admin.reload()
      else {
        const updated = { ...project, isArchived, updatedAt }
        setAddedProjects((current) => [updated, ...current.filter((item) => item.id !== updated.id)])
      }
      toast.success(isArchived ? "Automation archived" : "Automation restored")
    } catch (error) {
      console.error(`Error ${isArchived ? "archiving" : "restoring"} automation:`, error)
      toast.error(`The automation could not be ${isArchived ? "archived" : "restored"}.`)
    }
  }

  const [running, setRunning] = useState(false)

  /** Runs it once, straight away. Ngai does the work, which can take a minute or two. */
  async function runNow(project: Project) {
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
      if (!response.ok) throw new Error(result.error || "The automation couldn't run.")
      toast.success(result.status === "failed" ? "Run failed" : "Run finished", { id: pending })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The automation couldn't run.", { id: pending })
    } finally {
      setRunning(false)
    }
  }

  /** The open automation's menu, as one plain row each for the phone's ⋮ sheet. */
  function phoneOptions(project: Project) {
    const actions = actionsFor(project)
    const icons: Record<string, typeof Pencil> = { Rename: Pencil, Duplicate: Copy, Stop: CircleStop, Share: Share, Archive: Archive, Restore: ArchiveRestore, Delete: Trash2 }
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
      canManageCampaigns && canCreate && state !== "setup" && project.status !== "done" && row("Stop", () => void handleStatus(project, "done")),
      canManageCampaigns && row("Share", () => share.share(project)),
      actions.onArchive && row("Archive", () => void actions.onArchive?.()),
      actions.onRestore && row("Restore", () => void actions.onRestore?.()),
      actions.onDelete && dialogs && row("Delete", () => dialogs.remove(actions), true),
    ]
  }

  const isOn = selectedProject?.status === "in-progress"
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
          <PageActions heading={<PageActionsHeading title={selectedProject.title || "Untitled automation"} description="Automation" />}>{openActions}</PageActions>
          <AutomationDetail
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
          <h2 className="sr-only">Autopilot</h2>
          {canCreate && AUTOMATION_TEMPLATES.filter((item) => item.key === searchParams.get("template")).map((template) => (
            <section key={template.key} className="mb-5 rounded-3xl border border-border bg-card p-5">
              <h3 className="font-semibold">{template.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{template.instruction}</p>
              <Button className="mt-4 rounded-full" disabled={busy} onClick={() => void createAutomation(template.key)}>{busy ? "Creating…" : "Create task"}</Button>
            </section>
          ))}
          <div className="space-y-5">
            <div role="tablist" aria-label="Autopilot" className="flex flex-wrap gap-x-3 sm:gap-x-5 border-b border-border">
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
          {tab === "activity" && (
            <div className="mt-5 space-y-5">
              <AutomationStats projects={projects} />
              <AutomationActivity companyId={company.id} />
            </div>
          )}
          {tab === "automations" && (
            <CollectionView
              className="mt-5"
              items={shownProjects}
              getKey={(project) => project.id}
              searchFields={(project) => [project.title, automationSentence(project)]}
              searchPlaceholder="Search automations"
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
              empty={{ icon: Zap, title: projects.length ? "No automations with this status" : "No automations yet" }}
              date={(project) => tsToMillis(project.updatedAt) || tsToMillis(project.createdAt)}
              itemActions={actionsFor}
              card={(project) => campaignGridCardProps(project, { onOpen: () => openCampaign(project) })}
              columns={[
                {
                  header: "Automation",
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
                { header: "Runs", align: "right", cell: (project) => <span className="tabular-nums">{project.automationStats?.runs ?? 0}</span> },
                { header: "Last run", cell: (project) => <span className="whitespace-nowrap text-muted-foreground">{lastRunLabel(project.automationStats?.lastRunAt)}</span> },
              ]}
              row={(project) => ({ subtitle: `${AUTOMATION_STATES[automationState(project)].label} · ${project.automationStats?.runs ?? 0} runs` })}
            />
          )}
          {/* Suggestions only help before there is a list; after that they are in Templates. */}
          {tab === "automations" && !projects.length && canCreate && <AutomationAsk onUse={(template) => void createAutomation(template)} />}
        </>
      )}

      {!admin && <TaskDetailSheet />}
      {share.dialog}


    </div>
  )
}
