"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CirclePause, CirclePlay, Clock, Ellipsis, Zap } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { worksAt } from "@/lib/company-membership"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PageActions } from "@/components/company/page-actions"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ItemActionsMenu } from "@/components/dashboard/item-menu"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { TaskDetailSheet } from "@/components/company/task-detail-sheet"
import { campaignGridCardProps, useCampaignShare } from "@/components/dashboard/campaign-grid-card"
import { AutomationDialog, type AutomationDraft } from "@/components/dashboard/automation-dialog"
import { AutomationActivity, AutomationAsk, AutomationIcon, automationSentence, AutomationStats, AutomationStatus, AutomationTemplates } from "@/components/dashboard/automation-parts"
import { AutomationDetail } from "@/components/dashboard/automation-detail"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { scheduleLabel } from "@/lib/automation-schedule"
import { AUTOMATION_JOBS, AUTOMATION_STATES, automationJob, automationState, jobFromRequest, lastRunLabel, type AutomationState } from "@/lib/automations"
import { deleteProjectWithTasks, duplicateProject, getProject, isProjectArchived, renameProject, setProjectArchived, updateProject, type Project, type ProjectStatus } from "@/lib/projects"
import { tsToMillis } from "@/lib/tasks"
import { cn } from "@/lib/utils"

const TABS = [["automations", "My automations"], ["templates", "Templates"], ["activity", "Activity"]] as const

export default function AutopilotPage() {
  const { company, projects: loadedProjects, admin, tasks, updateParams, setRecordOpen, goToSection } = useCompanyPage()
  const share = useCampaignShare()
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
    updateParams({ automation: project.id, campaign: null, view: null, task: null })
  }

  /** Settings is where an automation gets its job and schedule. */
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

  const [draft, setDraft] = useState<AutomationDraft | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("automations")
  const [stateFilter, setStateFilter] = useState<AutomationState | "all">("all")
  const shownProjects = stateFilter === "all" ? projects : projects.filter((project) => automationState(project) === stateFilter)
  const tabCounts: Record<(typeof TABS)[number][0], number> = {
    automations: projects.length,
    templates: AUTOMATION_JOBS.length,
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
    // Show the new state at once, then save it.
    setAddedProjects((current) => [{ ...project, status }, ...current.filter((item) => item.id !== project.id)])
    // The open automation's header shows the same state, so it lights up with the row.
    setSelectedProject((current) => current?.id === project.id ? { ...current, status } : current)
    try {
      await updateProject(project.id, { status })
      if (admin) await admin.reload()
    } catch (error) {
      console.error("Error updating automation status:", error)
      setAddedProjects((current) => [{ ...project, status: previous }, ...current.filter((item) => item.id !== project.id)])
      setSelectedProject((current) => current?.id === project.id ? { ...current, status: previous } : current)
      toast.error("The automation status could not be changed.")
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

  /** Runs the open automation straight away, then shows its new counts. */
  async function runNow(project: Project) {
    if (!user || running) return
    setRunning(true)
    try {
      const response = await fetch("/api/automations/run", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ projectId: project.id }),
      })
      const result = (await response.json().catch(() => ({}))) as { status?: string; summary?: string; error?: string }
      if (!response.ok) {
        toast.error(result.error || "The automation couldn't run. Try again.")
        return
      }
      if (result.status === "failed") toast.error(result.summary)
      else toast.success(result.summary)
      const updated = await getProject(project.id)
      if (updated) {
        setAddedProjects((current) => [updated, ...current.filter((item) => item.id !== updated.id)])
        setSelectedProject((current) => current?.id === updated.id ? updated : current)
      }
    } catch (error) {
      console.error("Error running automation:", error)
      toast.error("The automation couldn't run. Try again.")
    } finally {
      setRunning(false)
    }
  }

  /** Without a working job there is nothing to turn on or run, so go and choose one. */
  function withJob(project: Project, action: () => void) {
    if (automationState(project) !== "setup") return action()
    toast("Choose a job that's available first.")
    openSettings(project)
  }

  const openState = selectedProject ? automationState(selectedProject) : null
  const isOn = openState === "active" || openState === "attention"
  const openActions = selectedProject && canCreate ? (
    <div className="flex items-center justify-end gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label="More options" title="More options"><Ellipsis className="size-4" aria-hidden="true" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <ItemActionsMenu actions={actionsFor(selectedProject)} />
        </DropdownMenuContent>
      </DropdownMenu>
      <Button type="button" variant="outline" onClick={() => withJob(selectedProject, () => void handleStatus(selectedProject, isOn ? "on-hold" : "in-progress"))}>
        {isOn ? <CirclePause className="size-4" aria-hidden="true" /> : <CirclePlay className="size-4" aria-hidden="true" />}
        {isOn ? "Pause" : "Turn on"}
      </Button>
      <Button type="button" disabled={running} onClick={() => withJob(selectedProject, () => void runNow(selectedProject))}>
        <CirclePlay className="size-4" aria-hidden="true" />
        {running ? "Running…" : "Run now"}
      </Button>
    </div>
  ) : null

  return (
    <div className={selectedProject ? "mt-0" : "mt-5"}>
      {selectedProject ? (
        <div className="md:px-4">
          <PageActions>{openActions}</PageActions>
          <AutomationDetail
            project={selectedProject}
            companyId={company.id}
            canEdit={canCreate}
            tab={searchParams.get("view")}
            onTab={(next) => updateParams({ view: next === "details" ? null : next }, true)}
            onPatched={patchSelected}
            onApprove={() => void runNow(selectedProject)}
            running={running}
          />
        </div>
      ) : (
        <>
          <h2 className="sr-only">Autopilot</h2>
          <div className="space-y-5">
            <AutomationStats projects={projects} />
            <div role="tablist" aria-label="Autopilot" className="flex gap-5 border-b border-border">
              {TABS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={cn("-mb-px inline-flex items-center gap-2 border-b-2 py-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
                >
                  {label}
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">{tabCounts[key]}</span>
                </button>
              ))}
            </div>
          </div>
          {tab === "templates" && <AutomationTemplates onUse={canCreate ? (job) => setDraft({ job }) : undefined} />}
          {tab === "activity" && <AutomationActivity companyId={company.id} />}
          {tab === "automations" && (
            <CollectionView
              className="mt-5"
              items={shownProjects}
              getKey={(project) => project.id}
              searchFields={(project) => [project.title, automationSentence(project)]}
              searchPlaceholder="Search automations"
              viewKey="company-automations"
              fixedView="grid"
              gridClassName="grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-2"
              filters={(
                <Select value={stateFilter} onValueChange={(value) => setStateFilter(value as AutomationState | "all")}>
                  <SelectTrigger className="h-11 w-full rounded-full sm:w-40" aria-label="Status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    {Object.entries(AUTOMATION_STATES).map(([key, state]) => <SelectItem key={key} value={key}>{state.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              empty={{ icon: Zap, title: projects.length ? "No automations with this status" : "No automations yet" }}
              date={(project) => tsToMillis(project.updatedAt) || tsToMillis(project.createdAt)}
              card={(project) => campaignGridCardProps(project, { onOpen: () => openCampaign(project) })}
              gridItem={(project) => (
                <div className="group flex items-start gap-2 rounded-xl p-3 transition-colors hover:bg-muted/40">
                  <button
                    type="button"
                    onClick={() => openCampaign(project)}
                    className="flex min-w-0 flex-1 items-start gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <AutomationIcon job={project.automation?.job} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-foreground">{project.title}</span>
                      <span className="mt-1 line-clamp-2 block text-sm leading-6 text-muted-foreground">{automationSentence(project)}{automationSentence(project).endsWith(".") ? "" : "."}</span>
                      <span className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Clock className="size-4 shrink-0" aria-hidden="true" />
                        {project.automation?.manual ? "Only when run manually" : scheduleLabel(project.automation?.days)}
                      </span>
                    </span>
                  </button>
                  <div className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-sm:opacity-100">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${project.title}`} title="More options">
                          <Ellipsis className="size-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <ItemActionsMenu actions={actionsFor(project)} />
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              )}
            />
          )}
          {/* Suggestions only help before there is a list; after that they are in Templates. */}
          {tab === "automations" && !projects.length && canCreate && <AutomationAsk onAsk={(request) => setDraft({ request, job: jobFromRequest(request) })} />}
        </>
      )}

      {!admin && <TaskDetailSheet />}
      {share.dialog}

      {canCreate && draft && (
        <AutomationDialog
          draft={draft}
          company={company}
          onClose={() => setDraft(null)}
          onSaved={async (project) => {
            setAddedProjects((current) => [project, ...current.filter((item) => item.id !== project.id)])
            setSelectedProject((current) => current?.id === project.id ? project : current)
            if (admin) await admin.reload()
          }}
        />
      )}
    </div>
  )
}
